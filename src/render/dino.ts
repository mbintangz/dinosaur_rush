import * as THREE from 'three';
import type { DinoId } from '../logic/dinos';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { surface, type SurfaceMaterial, type SurfaceOpts } from './materials';
import type { GaitBones } from './free/gaitRig';

export type AttackAnim = 'none' | 'ba' | 'sa';

export interface AnimOpts {
  ducking: boolean;
  airborne: boolean;
  flash: boolean;
  blink: boolean;
  attack: AttackAnim;
  /** Waktu sejak serangan mulai (detik). */
  attackT: number;
  /** Mode bebas: kaki/bob/ekor diurus gait (applyGait sesudah animate), bukan langkah bawaan. */
  gait?: boolean;
}

export interface DinoView {
  readonly group: THREE.Group;
  animate(t: number, opts: AnimOpts): void;
  /** Material badan (luka dipasang lewat setWounds). */
  readonly body: SurfaceMaterial | null;
  /** Skala bone kepala (T-Rex Kepala Raksasa). 1 = normal. */
  setHeadScale(s: number): void;
  /** Bone buat gait prosedural (null = model lama tanpa nama bone). */
  readonly bones: GaitBones | null;
}

/** Nama bone kepala (model kode + GLB). */
export const HEAD = 'head';
/** Nama bone gait (model kode + GLB). Kaki: leg0..leg3 urut indeks gait. */
export const BONE = { rig: 'rig', tail: 'tail', leg: (i: number) => `leg${i}` } as const;

/** Kaki builder urut [kiri-depan, kanan-depan, kiri-belakang, kanan-belakang] (model ngadep −z, kanan = +x); gait mulai dari kanan. */
const gaitLegIndex = (k: number) => k ^ 1;

function nameGaitBones(r: { rig: THREE.Object3D; tail: THREE.Object3D; legs: THREE.Object3D[] }) {
  r.rig.name = BONE.rig;
  r.tail.name = BONE.tail;
  r.legs.forEach((l, k) => (l.name = BONE.leg(gaitLegIndex(k))));
}

function gaitBonesOf(root: THREE.Object3D): GaitBones | null {
  const rig = root.getObjectByName(BONE.rig);
  const head = root.getObjectByName(HEAD);
  const tail = root.getObjectByName(BONE.tail);
  const legs: THREE.Object3D[] = [];
  for (let i = 0; i < 4; i++) {
    const l = root.getObjectByName(BONE.leg(i));
    if (l) legs.push(l);
  }
  return rig && head && tail && legs.length >= 2 ? { rig, head, tail, legs } : null;
}

// ---------------------------------------------------------------------------
// Palet & material (art bible v0.2, Byakuya). Warna di-bake ke vertex color biar
// GLB hasil export kelihatan sama persis dengan model kode.
// ---------------------------------------------------------------------------

interface Palette {
  back: number;
  body: number;
  belly: number;
  accent: number;
  /** ujung aksen (gradasi lempeng Stego) */
  accentTip: number;
  /** belang gelap melintang di punggung (T-Rex) */
  stripes: boolean;
}

export const PALETTE: Record<DinoId, Palette> = {
  bronto: { back: 0x2e7d62, body: 0x3fa27a, belly: 0xdce8b0, accent: 0xf2d06b, accentTip: 0xf2d06b, stripes: false },
  trex: { back: 0x7a3020, body: 0xd9653b, belly: 0xf2c9a0, accent: 0xfff4e0, accentTip: 0xfff4e0, stripes: true },
  stego: { back: 0x2f5f80, body: 0x4e8fb8, belly: 0xcfe3e8, accent: 0xe8a33c, accentTip: 0xf6d36b, stripes: false },
};

const FIXED = { bandage: 0xe8dcc0, claw: 0xeadcc0, dark: 0x1e1814, mouth: 0x6e2a26, sclera: 0xf7f3ea, iris: 0x2b1c12, glint: 0xffffff } as const;

type Tint = 'skin' | 'limb' | 'belly' | 'accent' | 'bandage' | 'claw' | 'dark' | 'mouth' | 'sclera' | 'iris' | 'glint';
type Bucket = 'body' | 'eye' | 'glint';
const BUCKET: Record<Tint, Bucket> = {
  skin: 'body',
  bandage: 'body',
  limb: 'body',
  belly: 'body',
  accent: 'body',
  claw: 'body',
  dark: 'body',
  mouth: 'body',
  sclera: 'eye',
  iris: 'eye',
  glint: 'glint',
};

/** Nama material di GLB, biar loader bisa pasang material yang sama. */
export const DINO_MAT = { body: 'dino_body', eye: 'dino_eye', glint: 'dino_glint' } as const;

/** Pola kulit per dino (art bible bagian 4). Countershade shader = koreksi halus + rim light, di atas warna yang udah di-bake. */
export const DINO_SKIN: Record<DinoId, SurfaceOpts> = {
  bronto: { pattern: 'skin', countershade: true },
  trex: { pattern: 'skin', amp: 0.3, countershade: true },
  stego: { pattern: 'scales', countershade: true },
};

function makeMaterials(skin: SurfaceOpts): Record<Bucket, THREE.Material> {
  const body = surface(0xffffff, { rough: 0.78, ...skin, wounds: true });
  const eye = surface(0xffffff, { rough: 0.15 });
  for (const m of [body, eye]) m.vertexColors = true;
  // catchlight: unlit, selalu terang di cahaya apa pun
  const glint = new THREE.MeshBasicMaterial({ color: FIXED.glint });
  body.name = DINO_MAT.body;
  eye.name = DINO_MAT.eye;
  glint.name = DINO_MAT.glint;
  return { body, eye, glint };
}

// ---------------------------------------------------------------------------
// Kit geometri: bagian ditempel ke Bone, terus di-bake jadi SkinnedMesh rigid
// (1 tulang per vertex) => 3 draw call per dino (badan, mata, catchlight).
// ---------------------------------------------------------------------------

const PLACEHOLDER = new THREE.MeshBasicMaterial();
type V3 = [number, number, number];

function bone(parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Bone {
  const b = new THREE.Bone();
  b.position.set(x, y, z);
  parent.add(b);
  return b;
}

function part(parent: THREE.Object3D, geo: THREE.BufferGeometry, tint: Tint, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], scale: V3 = [1, 1, 1], ao = 1): THREE.Mesh {
  const m = new THREE.Mesh(geo, PLACEHOLDER);
  m.position.set(...pos);
  m.rotation.set(...rot);
  m.scale.set(...scale);
  m.userData.tint = tint;
  m.userData.ao = ao;
  parent.add(m);
  return m;
}

/** Tabung meruncing sepanjang kurva halus (leher S Bronto, ekor). */
function taperTube(points: V3[], r0: number, r1: number, seg = 12, rad = 10): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, seg, 1, rad, false);
  const pos = g.attributes.position;
  const v = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    curve.getPointAt(i / seg, c);
    const r = r0 + (r1 - r0) * (i / seg);
    for (let j = 0; j <= rad; j++) {
      const k = i * (rad + 1) + j;
      v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  return g;
}

/** Kotak bevel yang menyempit ke depan (-z): bentuk "wedge" kepala T-Rex. */
function wedge(w: number, h: number, d: number, front: number, drop: number): THREE.BufferGeometry {
  const g = new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * 0.48);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const f = 0.5 - p.getZ(i) / d; // 0 belakang, 1 depan
    const s = 1 + (front - 1) * f;
    p.setX(i, p.getX(i) * s);
    p.setY(i, p.getY(i) * (1 + (front - 1) * f * 0.7) - drop * f);
  }
  // RoundedBox nggak ter-index: gabung vertex dulu biar normalnya halus (bukan faceted) + file lebih kecil
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  const merged = mergeVertices(g, 1e-4);
  g.dispose();
  merged.computeVertexNormals();
  return merged;
}

/** Lempeng punggung Stego: daun tebal yang ujungnya runcing. */
function plateGeo(): THREE.BufferGeometry {
  // layang-layang pipih: titik terlebar di bawah tengah, ujung atas runcing
  const g = new THREE.SphereGeometry(1, 4, 4);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    p.setY(i, y > 0 ? y * 1.25 : y * 0.55);
  }
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  const merged = mergeVertices(g, 1e-4);
  g.dispose();
  merged.computeVertexNormals();
  return merged;
}

const sphere = (r: number, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);

/** Mata besar: sklera + iris + catchlight + kelopak atas (warna kulit). */
function addEyes(head: THREE.Object3D, x: number, y: number, z: number, r: number) {
  for (const side of [-1, 1]) {
    const e = new THREE.Group();
    e.position.set(x * side, y, z);
    head.add(e);
    const dir = new THREE.Vector3(side * 0.38, 0.06, -0.92).normalize();
    part(e, sphere(r, 12, 10), 'sclera');
    const iris = dir.clone().multiplyScalar(r * 0.5);
    part(e, sphere(r * 0.62, 10, 8), 'iris', [iris.x, iris.y, iris.z]);
    const gl = dir.clone().multiplyScalar(r * 1.02);
    part(e, sphere(r * 0.2, 6, 4), 'glint', [gl.x + side * r * 0.08, gl.y + r * 0.32, gl.z]);
    // kelopak: tudung setengah bola sedikit lebih besar, condong ke depan
    part(e, new THREE.SphereGeometry(r * 1.12, 12, 4, 0, Math.PI * 2, 0, Math.PI * 0.3), 'skin', [0, 0, 0], [-0.2, side * 0.3, 0]);
  }
}

function addNostrils(head: THREE.Object3D, x: number, y: number, z: number, r = 0.028) {
  for (const side of [-1, 1]) part(head, sphere(r, 6, 4), 'dark', [x * side, y, z], [0, 0, 0], [1, 0.6, 1]);
}

/** Senyum tipis (busur gelap) di depan moncong. */
function addSmile(head: THREE.Object3D, y: number, z: number, r: number) {
  const arc = Math.PI * 0.55;
  part(head, new THREE.TorusGeometry(r, r * 0.09, 4, 10, arc), 'mouth', [0, y + r, z], [0, 0, Math.PI + (Math.PI - arc) / 2]);
}

function addClaws(parent: THREE.Object3D, n: number, spread: number, y: number, z: number, size: number) {
  for (let k = 0; k < n; k++) {
    const x = (k - (n - 1) / 2) * spread;
    part(parent, new THREE.ConeGeometry(size * 0.45, size, 5), 'claw', [x, y, z], [-Math.PI / 2 + 0.35, 0, 0]);
  }
}

function addLegs(root: THREE.Object3D, spots: [number, number][], h: number, r: number, thigh = 0): THREE.Bone[] {
  return spots.map(([x, z]) => {
    const hip = bone(root, x, h + 0.05, z);
    part(hip, sphere(r * (thigh || 1.3), 10, 7), 'limb', [0, -0.02, 0.02], [0, 0, 0], [0.85, 1.15, 1.1]);
    part(hip, new THREE.CylinderGeometry(r, r * 1.12, h, 9, 1, true), 'limb', [0, -h / 2, 0], [0, 0, 0], [1, 1, 1], 0.9);
    part(hip, sphere(r * 1.25, 10, 6), 'limb', [0, -h + 0.03, -0.05], [0, 0, 0], [1, 0.55, 1.3], 0.85);
    addClaws(hip, 3, r * 0.62, -h + 0.0, -0.05 - r * 1.45, r * 0.55);
    return hip;
  });
}

/** Titik di permukaan elipsoid + orientasi normalnya (buat totol / tempelan). */
function onEllipsoid(c: V3, radii: V3, d: V3): { pos: V3; rot: V3 } {
  const u = new THREE.Vector3(...d).normalize();
  const pos: V3 = [c[0] + u.x * radii[0], c[1] + u.y * radii[1], c[2] + u.z * radii[2]];
  const n = new THREE.Vector3(u.x / radii[0], u.y / radii[1], u.z / radii[2]).normalize();
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n));
  return { pos, rot: [e.x, e.y, e.z] };
}

// ---------------------------------------------------------------------------
// Perban (art book v0.3 §9): lilitan di kaki sakit + pangkal ekor, plester di dahi & punggung.
// Dipasang di bone 'bandage*' (anak dari bone yang dibalut) lalu di-bake ke body yang sama: 0 draw call baru.
// ---------------------------------------------------------------------------

/** Prefix nama bone perban; semua di-skala bareng (0 = sembunyi). */
export const BANDAGE = 'bandage';
const RING_TUBE = 0.07;
/** Pita ~0.18u: tabung 0.07 dipipihin melebar di sumbu lilitan. */
const RING_WIDE = 1.3;

/** Vertex mesh anak langsung sebuah bone (koordinat lokal bone), opsional cuma tint tertentu. */
function boneVerts(b: THREE.Object3D, tints?: readonly Tint[]): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (const c of b.children) {
    const m = c as THREE.Mesh;
    if (!m.isMesh || !m.userData.tint || (tints && !tints.includes(m.userData.tint))) continue;
    m.updateMatrix();
    const pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m.matrix));
  }
  return out;
}

/** Lilitan pas di irisan badan sepanjang sumbu (y kaki, z ekor) di koordinat `at`. */
function wrap(owner: THREE.Object3D, axis: 'y' | 'z', ats: readonly number[], name: string): THREE.Bone {
  const verts = boneVerts(owner);
  const other = axis === 'y' ? (['x', 'z'] as const) : (['x', 'y'] as const);
  const slices = ats.map((at) => {
    const sl = verts.filter((v) => Math.abs(v[axis] - at) < 0.06);
    const c = new THREE.Vector3();
    sl.forEach((v) => c.add(v));
    c.divideScalar(Math.max(1, sl.length));
    c[axis] = at;
    const r = sl.reduce((m, v) => Math.max(m, Math.hypot(v[other[0]] - c[other[0]], v[other[1]] - c[other[1]])), 0.1);
    return { c, r: r * 1.02 + RING_TUBE * 0.5 };
  });
  const b = bone(owner, slices[0].c.x, slices[0].c.y, slices[0].c.z);
  b.name = name;
  for (const { c, r } of slices) {
    const rot: V3 = axis === 'y' ? [Math.PI / 2, 0, 0] : [0, 0, 0];
    part(b, new THREE.TorusGeometry(r, RING_TUBE, 3, 8), 'bandage', [c.x - slices[0].c.x, c.y - slices[0].c.y, c.z - slices[0].c.z], rot, [1, 1, RING_WIDE], 0.95);
  }
  return b;
}

/** Plester silang di titik tertinggi permukaan (opsional digeser ke samping). */
function plaster(owner: THREE.Object3D, name: string, side = 0, size = 1): THREE.Bone {
  const verts = boneVerts(owner, ['skin']);
  const zc = verts.reduce((a, v) => a + v.z, 0) / Math.max(1, verts.length);
  const near = side ? verts.filter((v) => Math.abs(v.x - side) < 0.08 && Math.abs(v.z - zc) < 0.25) : verts;
  const top = (near.length ? near : verts).reduce((t, v) => (v.y > t.y ? v : t), new THREE.Vector3(0, -Infinity, 0));
  const b = bone(owner, top.x, top.y + 0.01, top.z);
  b.name = name;
  for (const a of [0.6, -0.6]) part(b, new THREE.BoxGeometry(0.24 * size, 0.025, 0.07 * size), 'bandage', [0, 0, 0], [0, a, 0]);
  return b;
}

/** Muncul / hilang perban dalam 0.2 dtk (bone scale 0 ↔ 1). Return skala sekarang. */
export const BANDAGE_SECS = 0.2;
const bandageState = new WeakMap<THREE.Object3D, { bones: THREE.Object3D[]; k: number }>();
export function setBandaged(view: Pick<DinoView, 'group'>, on: boolean, dt: number): number {
  let st = bandageState.get(view.group);
  if (!st) {
    const bones: THREE.Object3D[] = [];
    view.group.traverse((o) => {
      if (o.name.startsWith(BANDAGE)) bones.push(o);
    });
    bandageState.set(view.group, (st = { bones, k: 0 }));
  }
  st.k = Math.min(1, Math.max(0, st.k + ((on ? 1 : -1) * dt) / BANDAGE_SECS));
  for (const b of st.bones) b.scale.setScalar(st.k);
  return st.k;
}

function addBandages(r: Rig): THREE.Bone[] {
  // kaki sakit = indeks gait HURT_LEG (0 = kanan / kanan-depan) → builder k = 0 ^ 1
  const leg = r.legs[gaitLegIndex(0)];
  const h = leg.position.y - 0.05;
  // paha/bahu atas (kebaca dari kamera atas) + bawah; tiap pita 2 lilitan (garis tengah lebih gelap waktu bake)
  const legB = wrap(leg, 'y', [-0.15 * h, -0.55 * h], `${BANDAGE}Leg`);
  const tail = wrap(r.tail, 'z', [0.3], `${BANDAGE}Tail`);
  const head = plaster(r.head, `${BANDAGE}Head`);
  const back = plaster(r.rig, BANDAGE, 0.25, 1.5);
  return [legB, tail, head, back];
}

// ---------------------------------------------------------------------------
// Bake: semua bagian -> 3 SkinnedMesh (vertex color: countershade + AO).
// ---------------------------------------------------------------------------

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 0..1 acak deterministik dari posisi. */
const hash3 = (x: number, y: number, z: number): number => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

function bake(group: THREE.Group, id: DinoId): { meshes: THREE.SkinnedMesh[]; mats: THREE.Material[] } {
  const pal = PALETTE[id];
  const col = {
    back: new THREE.Color(pal.back),
    body: new THREE.Color(pal.body),
    belly: new THREE.Color(pal.belly),
    accent: new THREE.Color(pal.accent),
    accentTip: new THREE.Color(pal.accentTip),
  };
  const fixed = Object.fromEntries(Object.entries(FIXED).map(([k, v]) => [k, new THREE.Color(v)])) as Record<keyof typeof FIXED, THREE.Color>;
  group.updateMatrixWorld(true);
  const bones: THREE.Bone[] = [];
  const parts: THREE.Mesh[] = [];
  group.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones.push(o as THREE.Bone);
    else if ((o as THREE.Mesh).isMesh && o.userData.tint) parts.push(o as THREE.Mesh);
  });
  const buckets: Record<Bucket, THREE.BufferGeometry[]> = { body: [], eye: [], glint: [] };
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const c = new THREE.Color();
  const stripeDark = col.back.clone().multiplyScalar(0.7);
  for (const m of parts) {
    let owner: THREE.Object3D | null = m.parent;
    while (owner && !(owner as THREE.Bone).isBone) owner = owner.parent;
    const bi = Math.max(0, bones.indexOf(owner as THREE.Bone));
    const tint = m.userData.tint as Tint;
    const ao = m.userData.ao as number;
    const g = m.geometry.clone();
    g.computeBoundingBox();
    const y0 = g.boundingBox!.min.y;
    const y1 = g.boundingBox!.max.y;
    const localY = g.attributes.position.clone();
    g.applyMatrix4(m.matrixWorld);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    const count = g.attributes.position.count;
    const colors = new Float32Array(count * 3);
    const skinIndex = new Uint8Array(count * 4);
    const skinWeight = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      p.fromBufferAttribute(g.attributes.position, i);
      n.fromBufferAttribute(g.attributes.normal, i);
      if (tint === 'skin') {
        c.copy(col.belly).lerp(col.body, smooth(-0.6, 0.0, n.y)).lerp(col.back, smooth(0.35, 0.95, n.y));
        if (pal.stripes && n.y + n.z > 0.2 && Math.sin((p.z * 0.8 - p.y * 0.6) * 9) > 0.35) c.lerp(stripeDark, 0.7 * smooth(0.2, 0.7, n.y + n.z));
      } else if (tint === 'limb') c.copy(col.body).lerp(col.back, smooth(0.2, 0.95, n.y));
      else if (tint === 'belly') c.copy(col.belly);
      else if (tint === 'bandage') {
        // kain krem kusam: kotor acak per vertex + garis antar-lilitan (tengah pita, z lokal ≈ 0) lebih gelap
        const dirt = 0.82 + 0.18 * hash3(p.x, p.y, p.z);
        const seam = Math.abs(localY.getZ(i)) < 0.01 && m.geometry.type === 'TorusGeometry' ? 0.8 : 1;
        c.copy(fixed.bandage).multiplyScalar(dirt * seam);
      } else if (tint === 'accent') c.copy(col.accent).lerp(col.accentTip, smooth(0.55, 1, (localY.getY(i) - y0) / Math.max(1e-6, y1 - y0)));
      else c.copy(fixed[tint]);
      if (tint !== 'glint' && tint !== 'sclera' && tint !== 'iris') {
        // AO murah: makin dekat tanah makin gelap, permukaan yang menghadap bawah agak gelap
        let a = (0.6 + 0.4 * smooth(0.0, 0.8, p.y)) * ao;
        if (n.y < -0.4) a *= 0.86;
        c.multiplyScalar(a);
      }
      colors.set([c.r, c.g, c.b], i * 3);
      skinIndex[i * 4] = bi;
      skinWeight[i * 4] = 1;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(skinIndex, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
    buckets[BUCKET[tint]].push(g);
    m.removeFromParent();
    m.geometry.dispose();
  }
  const mats = makeMaterials(DINO_SKIN[id]);
  const skeleton = new THREE.Skeleton(bones);
  const meshes: THREE.SkinnedMesh[] = [];
  for (const b of ['body', 'eye', 'glint'] as const) {
    if (!buckets[b].length) continue;
    const geo = mergeGeometries(buckets[b])!;
    for (const g of buckets[b]) g.dispose();
    const mesh = new THREE.SkinnedMesh(geo, mats[b]);
    mesh.name = b;
    group.add(mesh);
    mesh.bind(skeleton);
    meshes.push(mesh);
  }
  return { meshes, mats: [mats.body, mats.eye] };
}

// ---------------------------------------------------------------------------
// Tiga dino (semua desain original). Menghadap -z.
// ---------------------------------------------------------------------------

interface Rig {
  group: THREE.Group;
  rig: THREE.Bone; // badan yang ikut merunduk / condong
  head: THREE.Bone;
  legs: THREE.Bone[];
  tail: THREE.Bone;
  neckPivot?: THREE.Bone;
  /** Rahang (T-Rex) */
  jaw?: THREE.Bone;
  /** Bola pengganti badan saat Bronto guling */
  ball?: THREE.Bone;
}

/** Bronto: bahasa bentuk lingkaran, leher S, totol kuning di punggung. */
function buildBronto(): Rig {
  const group = new THREE.Group();
  const root = bone(group);
  const rig = bone(root);
  const torsoC: V3 = [0, 1.0, 0.05];
  const torsoR: V3 = [0.57, 0.5, 0.92];
  part(rig, sphere(0.62, 18, 12), 'skin', torsoC, [0, 0, 0], [torsoR[0] / 0.62, torsoR[1] / 0.62, torsoR[2] / 0.62]);
  const spots: [V3, number][] = [
    [[0.3, 0.9, -0.35], 0.1], [[-0.35, 0.85, 0.05], 0.12], [[0.12, 0.95, 0.35], 0.09], [[-0.12, 0.92, -0.6], 0.08],
    [[0.48, 0.72, 0.2], 0.08], [[-0.5, 0.7, -0.3], 0.07], [[0.22, 0.85, 0.75], 0.08], [[-0.3, 0.82, 0.62], 0.1],
  ];
  for (const [d, r] of spots) {
    const s = onEllipsoid(torsoC, torsoR, d);
    part(rig, sphere(r, 8, 5), 'accent', s.pos, s.rot, [1, 0.28, 1]);
  }

  const neckPivot = bone(rig, 0, 1.2, -0.6);
  part(neckPivot, sphere(0.3, 10, 6), 'skin', [0, -0.22, 0.24]);
  part(neckPivot, taperTube([[0, -0.3, 0.32], [0, 0.25, -0.05], [0, 0.6, -0.05], [0, 0.85, -0.28], [0, 0.97, -0.45]], 0.3, 0.17, 12, 10), 'skin');
  const head = bone(neckPivot, 0, 0.98, -0.5);
  head.name = HEAD;
  part(head, sphere(0.3, 16, 12), 'skin', [0, 0.02, 0.02], [0, 0, 0], [0.95, 0.85, 1.15]);
  part(head, sphere(0.24, 14, 10), 'skin', [0, -0.05, -0.24], [0, 0, 0], [1, 0.78, 1.1]);
  addEyes(head, 0.19, 0.1, -0.1, 0.1);
  addNostrils(head, 0.07, 0.03, -0.49);
  addSmile(head, -0.12, -0.44, 0.09);

  const tail = bone(rig, 0, 0.95, 0.9);
  part(tail, taperTube([[0, 0.02, -0.2], [0, -0.05, 0.45], [0, -0.25, 1.0], [0, -0.36, 1.6], [0, -0.32, 2.0]], 0.36, 0.05, 14, 10), 'skin');
  part(tail, sphere(0.05, 6, 4), 'skin', [0, -0.32, 2.0]);

  const legs = addLegs(root, [[-0.33, -0.45], [0.33, -0.45], [-0.33, 0.5], [0.33, 0.5]], 0.6, 0.17);

  // bola guling: badan + sabuk perut + mata, muncul saat SA
  const ball = bone(root, 0, 0.85, 0);
  part(ball, sphere(0.85, 12, 9), 'skin');
  part(ball, new THREE.TorusGeometry(0.86, 0.11, 6, 24), 'belly', [0, 0, 0], [0, Math.PI / 2, 0]);
  addEyes(ball, 0.26, 0.25, -0.72, 0.12);
  return { group, rig, head, legs, tail, neckPivot, ball };
}

/** T-Rex: bahasa bentuk wedge, kepala besar (1.4x), belang punggung, gigi rapi (bukan seram). */
function buildTrex(): Rig {
  const group = new THREE.Group();
  const root = bone(group);
  const rig = bone(root);
  part(rig, new THREE.CapsuleGeometry(0.5, 0.7, 6, 14), 'skin', [0, 1.15, 0.05], [Math.PI / 2 - 0.5, 0, 0]);
  part(rig, sphere(0.42, 12, 10), 'belly', [0, 1.02, -0.28], [0.35, 0, 0], [0.82, 1.05, 0.62]);

  const head = bone(rig, 0, 1.9, -0.5);
  head.name = HEAD;
  part(head, wedge(0.95, 0.66, 1.15, 0.66, 0.06), 'skin', [0, 0.05, -0.25]);
  for (const side of [-1, 1]) part(head, sphere(0.1, 8, 6), 'skin', [side * 0.3, 0.3, -0.3], [0, 0, side * 0.25], [1.2, 0.45, 1.5]);
  addEyes(head, 0.36, 0.2, -0.3, 0.12);
  addNostrils(head, 0.11, 0.16, -0.83, 0.03);
  part(head, new THREE.BoxGeometry(0.52, 0.05, 0.75), 'mouth', [0, -0.25, -0.36]);
  for (const side of [-1, 1])
    for (let k = 0; k < 5; k++) {
      const z = -0.76 + k * 0.11;
      const x = side * (0.17 + k * 0.025);
      part(head, new THREE.ConeGeometry(0.032, 0.1, 4), 'accent', [x, -0.27, z], [Math.PI, 0, 0]);
    }
  const jaw = bone(head, 0, -0.24, -0.05);
  part(jaw, wedge(0.7, 0.2, 0.92, 0.72, 0), 'skin', [0, -0.04, -0.34]);
  for (const side of [-1, 1])
    for (let k = 0; k < 3; k++) part(jaw, new THREE.ConeGeometry(0.028, 0.08, 4), 'accent', [side * (0.15 + k * 0.03), 0.06, -0.62 + k * 0.14]);

  // tangan mungil + 2 cakar
  for (const side of [-1, 1]) {
    part(rig, new THREE.CapsuleGeometry(0.07, 0.22, 4, 8), 'skin', [0.32 * side, 1.25, -0.5], [1.0, 0, 0]);
    addClaws(rig, 2, 0.06, 1.12, -0.66, 0.08);
  }
  const tail = bone(rig, 0, 1.0, 0.75);
  part(tail, taperTube([[0, 0.02, -0.25], [0, 0.02, 0.5], [0, -0.12, 1.2], [0, -0.26, 1.9]], 0.42, 0.05, 14, 10), 'skin');
  part(tail, sphere(0.05, 6, 4), 'skin', [0, -0.26, 1.9]);
  const legs = addLegs(root, [[-0.32, 0.1], [0.32, 0.1]], 0.75, 0.2, 1.9);
  return { group, rig, head, legs, tail, jaw };
}

/** Stego: bahasa bentuk gergaji, 2 baris lempeng selang-seling + 4 duri ekor. */
function buildStego(): Rig {
  const group = new THREE.Group();
  const root = bone(group);
  const rig = bone(root);
  const torsoC: V3 = [0, 0.92, 0];
  const torsoR: V3 = [0.63, 0.56, 1.0];
  part(rig, sphere(0.72, 20, 14), 'skin', torsoC, [0, 0, 0], [torsoR[0] / 0.72, torsoR[1] / 0.72, torsoR[2] / 0.72]);
  part(rig, new THREE.CapsuleGeometry(0.2, 0.35, 4, 10), 'skin', [0, 0.8, -0.78], [Math.PI / 2 - 0.35, 0, 0]);

  const plate = plateGeo();
  // Menyebar dari bahu sampai pangkal ekor (Byakuya S15: dulu numpuk di tengah punggung dari kamera atas).
  const sizes = [0.5, 0.78, 1.0, 0.95, 0.75, 0.55];
  for (let i = 0; i < sizes.length; i++)
    for (const side of [-1, 1]) {
      const size = sizes[i];
      const z = -0.72 + i * 0.32 + side * 0.08;
      const top = torsoC[1] + torsoR[1] * Math.sqrt(Math.max(0, 1 - (z / torsoR[2]) ** 2));
      const h = 0.3 * size;
      part(rig, plate.clone(), 'accent', [side * 0.1, top + h * 0.45, z], [0, 0, side * 0.3], [0.045, h, 0.26 * size], 0.9);
    }
  plate.dispose();

  const head = bone(rig, 0, 0.72, -1.05);
  head.name = HEAD;
  part(head, sphere(0.27, 14, 10), 'skin', [0, 0, -0.03], [0, 0, 0], [0.9, 0.8, 1.25]);
  part(head, sphere(0.17, 10, 8), 'skin', [0, -0.06, -0.3], [0, 0, 0], [1, 0.8, 1.1]);
  addEyes(head, 0.15, 0.08, -0.12, 0.09);
  addNostrils(head, 0.05, -0.01, -0.47, 0.022);
  addSmile(head, -0.13, -0.43, 0.06);

  const tail = bone(rig, 0, 0.88, 0.95);
  part(tail, taperTube([[0, 0.02, -0.2], [0, 0.05, 0.4], [0, -0.05, 0.9], [0, -0.15, 1.3]], 0.3, 0.07, 12, 10), 'skin');
  part(tail, sphere(0.07, 6, 4), 'skin', [0, -0.15, 1.3]);
  // 4 duri ekor: 2 pasang, mengarah ke luar-atas-belakang
  for (const [z, y] of [[1.05, -0.08], [1.27, -0.14]] as const)
    for (const side of [-1, 1]) part(tail, new THREE.ConeGeometry(0.055, 0.42, 6), 'accent', [side * 0.12, y + 0.08, z], [0.45, 0, -side * 1.05]);
  const legs = addLegs(root, [[-0.36, -0.5], [0.36, -0.5], [-0.36, 0.48], [0.36, 0.48]], 0.5, 0.19);
  return { group, rig, head, legs, tail };
}

const BUILD: Record<DinoId, () => Rig> = { bronto: buildBronto, trex: buildTrex, stego: buildStego };

const FLASH = new THREE.Color(0.75, 0.1, 0.06);

export function createDino(id: DinoId = 'bronto'): DinoView {
  const r = BUILD[id]();
  const { group, rig, head, legs, tail, jaw, ball, neckPivot } = r;
  nameGaitBones(r);
  const bandages = addBandages(r);
  const bones = gaitBonesOf(group);
  const { mats } = bake(group, id);
  // perban disembunyiin pakai bone scale 0 (sesudah bind), muncul di nyawa 1 lewat setBandaged
  for (const b of bandages) b.scale.setScalar(0);
  const emissive = mats as SurfaceMaterial[];
  const headBase = head.position.clone();
  if (ball) ball.scale.setScalar(0);
  let duck = 1;

  return {
    group,
    body: mats[0] as SurfaceMaterial,
    bones,
    setHeadScale: (k) => head.scale.setScalar(k),
    animate(t, o) {
      const stride = o.airborne ? 0.6 : Math.sin(t * 14) * 0.7;
      const quad = legs.length === 4;
      if (!o.gait)
        legs.forEach((leg, i) => {
          leg.rotation.x = o.airborne ? (i < 2 ? -0.6 : 0.6) : quad ? (i === 0 || i === 3 ? stride : -stride) : i === 0 ? stride : -stride;
        });

      // nunduk
      if (neckPivot) neckPivot.rotation.x += ((o.ducking ? 1.15 : 0) - neckPivot.rotation.x) * 0.3;
      duck += ((o.ducking ? 0.72 : 1) - duck) * 0.3;
      rig.scale.set(1, duck, 1);
      rig.position.y = o.gait || o.airborne || o.ducking ? 0 : Math.abs(Math.sin(t * 14)) * 0.06;

      // reset pose serangan (sembunyi = skala 0, karena mesh-nya skinned)
      rig.rotation.set(0, 0, 0);
      group.rotation.y = 0;
      head.position.copy(headBase);
      if (jaw) jaw.rotation.x = 0;
      if (ball) {
        ball.scale.setScalar(0);
        legs.forEach((l) => l.scale.setScalar(1));
      }
      tail.rotation.y = Math.sin(t * 7) * 0.25;
      tail.rotation.x = 0;

      const a = o.attackT;
      if (o.attack === 'ba') {
        if (id === 'trex') {
          // sundul: kepala maju lalu balik (0.35 dtk)
          head.position.z = headBase.z - Math.sin(Math.min(1, a / 0.35) * Math.PI) * 0.45;
          rig.rotation.x = -Math.sin(Math.min(1, a / 0.35) * Math.PI) * 0.25;
        } else {
          rig.rotation.x = -0.28; // condong maju saat dash
        }
      } else if (o.attack === 'sa') {
        if (id === 'bronto' && ball) {
          rig.scale.setScalar(0);
          legs.forEach((l) => l.scale.setScalar(0));
          ball.scale.setScalar(1);
          ball.rotation.x = -(a / 1.6) * Math.PI * 4; // guling 2x
        } else if (id === 'trex' && jaw) {
          // gigit 2x: buka-tutup di t=0 dan 0.4
          const phase = (a % 0.4) / 0.4;
          jaw.rotation.x = Math.sin(phase * Math.PI) * 0.7;
          head.position.z = headBase.z - Math.sin(phase * Math.PI) * 0.3;
        } else if (id === 'stego') {
          group.rotation.y = (a / 0.8) * Math.PI * 2; // putar 360°
        }
      }

      const glow = o.attack === 'sa' ? 0.35 + Math.sin(t * 20) * 0.15 : 0;
      for (const m of emissive) {
        if (o.flash) m.emissive.copy(FLASH);
        else m.emissive.setScalar(glow);
      }
      group.visible = !o.blink;
    },
  };
}

/** Lumayan putih / hitam = mata, gigi, kuku: licin tanpa pola. Sisanya kulit. */
function partOpts(c: THREE.Color, skin: SurfaceOpts): SurfaceOpts {
  const l = c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
  const sat = Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b);
  if (l > 0.85 && sat < 0.12) return { rough: 0.3 };
  if (l < 0.04) return { rough: 0.12 };
  return skin;
}

/** Material glTF -> surface() (gaya sesuai look aktif), warna & vertex color dipertahankan. Dipakai rintangan. */
export function surfacify(root: THREE.Object3D, skin: SurfaceOpts = DINO_SKIN.bronto): SurfaceMaterial[] {
  const out: SurfaceMaterial[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const src = m.material as THREE.MeshStandardMaterial;
    const color = src.color ? src.color.clone() : new THREE.Color(0xffffff);
    const t = surface(color, partOpts(color, skin));
    t.vertexColors = !!m.geometry.attributes.color;
    m.material = t;
    out.push(t);
  });
  return out;
}

/** Pasang material dino yang sama dengan model kode ke GLB (dicocokkan lewat nama material). */
export function dinoMaterials(root: THREE.Object3D, skin: SurfaceOpts = DINO_SKIN.bronto): SurfaceMaterial[] {
  // GLB lama (sebelum PR B) belum punya nama material: fallback ke surfacify per warna
  let named = false;
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && Object.values(DINO_MAT).includes((o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>).material.name as never)) named = true;
  });
  if (!named) return surfacify(root, skin);
  const mats = makeMaterials(skin);
  const out = new Set<SurfaceMaterial>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const name = (m.material as THREE.Material).name;
    const mat = name === DINO_MAT.eye ? mats.eye : name === DINO_MAT.glint ? mats.glint : mats.body;
    m.material = mat;
    if (mat !== mats.glint) out.add(mat as SurfaceMaterial);
  });
  return [...out];
}

/** Dino dari glTF: klip run/jump/duck/ba/sa/hit/idle diputar lewat AnimationMixer. */
export function createGltfDino(source: THREE.Group & { animations: THREE.AnimationClip[] }, skin?: SurfaceOpts): DinoView {
  const group = new THREE.Group();
  const model = cloneSkinned(source);
  group.add(model);
  const mats = dinoMaterials(model, skin);
  const mixer = new THREE.AnimationMixer(model);
  const actions = new Map(source.animations.map((c) => [c.name, mixer.clipAction(c)]));
  for (const name of ['jump', 'ba', 'sa', 'hit']) {
    const a = actions.get(name);
    if (a) {
      a.setLoop(THREE.LoopOnce, 1);
      a.clampWhenFinished = true;
    }
  }
  let current = '';
  let lastT = 0;
  const head = model.getObjectByName(HEAD) ?? null;
  let headScale = 1;
  const bones = gaitBonesOf(model);
  // pose diam bone gait: dibalikin tiap frame sebelum mixer, biar gait (aditif) nggak numpuk
  const rest = bones ? [bones.rig, bones.head, bones.tail, ...bones.legs].map((b) => ({ b, p: b.position.clone(), q: b.quaternion.clone(), s: b.scale.clone() })) : [];
  const play = (name: string) => {
    if (name === current) return;
    const next = actions.get(name);
    if (!next) return;
    next.reset().play();
    const prev = actions.get(current);
    if (prev) next.crossFadeFrom(prev, 0.08, false);
    current = name;
  };
  return {
    group,
    body: mats.find((m) => m.name === DINO_MAT.body) ?? mats[0] ?? null,
    bones,
    setHeadScale(k) {
      headScale = k;
      head?.scale.setScalar(k);
    },
    animate(t, o) {
      const dt = Math.max(0, Math.min(0.1, t - lastT));
      lastT = t;
      // mode bebas: langkah dari gait, klip lari nggak dipakai
      play(o.attack === 'sa' ? 'sa' : o.attack === 'ba' ? 'ba' : o.airborne ? 'jump' : o.ducking ? 'duck' : t === 0 || o.gait ? 'idle' : 'run');
      if (o.gait)
        for (const r of rest) {
          r.b.position.copy(r.p);
          r.b.quaternion.copy(r.q);
          if (r.b !== head) r.b.scale.copy(r.s);
        }
      mixer.update(dt);
      // klip bisa nimpa skala bone: pasang lagi sesudah mixer
      head?.scale.setScalar(headScale);
      const glow = o.attack === 'sa' ? 0.35 + Math.sin(t * 20) * 0.15 : 0;
      for (const m of mats) {
        if (o.flash) m.emissive.copy(FLASH);
        else m.emissive.setScalar(glow);
      }
      group.visible = !o.blink;
    },
  };
}
