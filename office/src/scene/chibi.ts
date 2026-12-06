import * as THREE from 'three';
import type { Activity } from '../data/idle';
import type { AgentState, RoleId } from '../data/types';
import { ROLE_INFO } from '../data/types';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createKit, type Kit } from './kit';

/**
 * Chibi original (spec v2 "Avatar"): kepala besar, mata besar 2 highlight, toon 2 tingkat + outline.
 * Seragam: jaket hitam lis aksen + logo dino di dada. Sengaja nggak meniru ciri karakter mana pun
 * (lihat "Batasan IP" di spec v2). Tiap bagian badan = 1 mesh warna per-vertex + 1 outline.
 */
type HairStyle = 'slick' | 'ponytail' | 'messy' | 'beanie' | 'undercut' | 'braid';
interface Look {
  hair: number;
  eyes: number;
  skin: number;
  style: HairStyle;
}

const LOOKS: Record<RoleId, Look> = {
  aizen: { hair: 0x4a2f23, eyes: 0xd99a2b, skin: 0xf3d2b5, style: 'slick' },
  rukia: { hair: 0x1f2a4d, eyes: 0x7cc0e8, skin: 0xf6dcc4, style: 'ponytail' },
  ichigo: { hair: 0x7a1f2b, eyes: 0x6b4a2b, skin: 0xe9c19c, style: 'messy' },
  urahara: { hair: 0xd9c08a, eyes: 0x7b8794, skin: 0xeccaa8, style: 'beanie' },
  ulqiorra: { hair: 0x14161c, eyes: 0x2c4a7a, skin: 0xf0d6c0, style: 'undercut' },
  inoue: { hair: 0x7a4a2a, eyes: 0xa06a3a, skin: 0xf5d0b0, style: 'braid' },
};

const JACKET = 0x1d1f24;
const PANTS = 0x5f6672;
const HEAD_Y = 1.2;
const HEAD_R = 0.44;
const hex = (c: string) => parseInt(c.slice(1), 16);

let grad2: THREE.DataTexture | null = null;
function toon2(): THREE.MeshToonMaterial {
  if (!grad2) {
    grad2 = new THREE.DataTexture(new Uint8Array([150, 255]), 2, 1, THREE.RedFormat);
    grad2.minFilter = grad2.magFilter = THREE.NearestFilter;
    grad2.needsUpdate = true;
  }
  return new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: grad2 });
}

let outlineMat: THREE.MeshBasicMaterial | null = null;
/** Outline inverted hull: vertex didorong sepanjang normal, sisi belakang hitam. */
function outline(): THREE.MeshBasicMaterial {
  if (!outlineMat) {
    outlineMat = new THREE.MeshBasicMaterial({ color: 0x15161a, side: THREE.BackSide });
    outlineMat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * 0.022;');
    };
  }
  return outlineMat;
}

/**
 * Perakit chibi skinned: tiap bagian badan nempel ke 1 bone (bobot 1), semua digabung jadi
 * 1 SkinnedMesh + 1 outline SkinnedMesh → 2 draw call per agent (bukan ±13).
 * Prop yang disembunyiin = bone-nya di-scale ~0.
 */
interface Rig {
  part(bone: THREE.Bone, build: (k: Kit) => void, withOutline?: boolean): void;
  finish(body: THREE.Object3D, bones: THREE.Bone[]): THREE.SkinnedMesh;
}

function createRig(): Rig {
  const main: { bone: THREE.Bone; geo: THREE.BufferGeometry }[] = [];
  const lines: { bone: THREE.Bone; geo: THREE.BufferGeometry }[] = [];
  const merge = (list: typeof main, body: THREE.Object3D, bones: THREE.Bone[]) => {
    const inv = new THREE.Matrix4().copy(body.matrixWorld).invert();
    const m = new THREE.Matrix4();
    const geos = list.map(({ bone, geo }) => {
      const g = geo.clone();
      g.applyMatrix4(m.multiplyMatrices(inv, bone.matrixWorld));
      const n = g.getAttribute('position').count;
      const idx = new Uint16Array(n * 4);
      const w = new Float32Array(n * 4);
      const b = bones.indexOf(bone);
      for (let i = 0; i < n; i++) {
        idx[i * 4] = b;
        w[i * 4] = 1;
      }
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(w, 4));
      return g;
    });
    const merged = mergeGeometries(geos, false)!;
    for (const g of geos) g.dispose();
    return merged;
  };
  return {
    part(bone, build, withOutline = true) {
      const k = createKit();
      build(k);
      const geo = k.take();
      if (!geo) return;
      main.push({ bone, geo });
      if (withOutline) lines.push({ bone, geo });
    },
    finish(body, bones) {
      body.updateMatrixWorld(true);
      const skeleton = new THREE.Skeleton(bones);
      const mesh = new THREE.SkinnedMesh(merge(main, body, bones), toon2());
      mesh.userData.cast = true;
      mesh.frustumCulled = false;
      body.add(mesh);
      mesh.bind(skeleton, mesh.matrixWorld);
      const line = new THREE.SkinnedMesh(merge(lines, body, bones), outline());
      line.userData.cast = false;
      line.frustumCulled = false;
      body.add(line);
      line.bind(skeleton, line.matrixWorld);
      for (const { geo } of main) geo.dispose();
      return mesh;
    },
  };
}

function hair(k: Kit, look: Look, accent: number) {
  const h = look.hair;
  const r = HEAD_R;
  const cap = new THREE.SphereGeometry(r * 1.08, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
  k.geo(cap, h, new THREE.Matrix4().makeRotationX(-0.28));
  switch (look.style) {
    case 'slick': // pendek rapi disisir ke belakang (tanpa poni)
      k.ball(0.43, h, 0, 0.02, -0.12, 1.05, 0.9, 1.0);
      k.ball(0.2, h, 0, 0.36, -0.05, 1.8, 0.5, 1.6);
      break;
    case 'ponytail': // kuncir kuda tinggi + poni samping (nggak di antara mata)
      k.ball(0.16, h, 0, 0.34, -0.36);
      k.ball(0.13, h, 0, 0.18, -0.55, 1, 1.6, 1);
      k.ball(0.1, h, 0, -0.05, -0.6, 1, 1.4, 1);
      k.ball(0.16, h, -0.24, 0.26, 0.28, 1.4, 0.6, 0.7);
      k.ball(0.04, accent, 0, 0.36, -0.46);
      break;
    case 'messy': // pendek acak, jumputan bulat
      for (const [x, y, z] of [[-0.22, 0.38, 0.2], [0.05, 0.45, 0.24], [0.26, 0.36, 0.18], [-0.32, 0.24, 0.0], [0.3, 0.28, -0.1], [0.0, 0.42, -0.2]])
        k.ball(0.13, h, x, y, z, 1.1, 0.8, 1.1);
      break;
    case 'beanie': // kupluk rajut mustard + rambut pasir di samping
      k.ball(0.12, h, -0.36, -0.02, 0.12, 0.8, 1.2, 1);
      k.ball(0.12, h, 0.36, -0.02, 0.12, 0.8, 1.2, 1);
      k.geo(new THREE.SphereGeometry(r * 1.13, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), 0xd4a62a, new THREE.Matrix4().makeRotationX(-0.25).setPosition(0, 0.04, 0));
      k.geo(new THREE.TorusGeometry(r * 1.06, 0.05, 6, 24), 0xb88c1c, new THREE.Matrix4().makeRotationX(Math.PI / 2 - 0.25).setPosition(0, 0.08, 0.02));
      k.ball(0.09, 0xe8c04a, 0, 0.52, -0.1);
      break;
    case 'undercut': // atas tebal disapu ke satu sisi, samping tipis
      k.ball(0.27, h, 0.08, 0.34, 0.06, 1.35, 0.6, 1.3);
      k.ball(0.12, h, 0.3, 0.26, 0.3, 1.2, 0.6, 0.8);
      break;
    case 'braid': // satu kepang panjang di belakang + pensil di telinga
      k.ball(0.42, h, 0, 0.0, -0.1, 1.05, 0.95, 1.0);
      for (let i = 0; i < 6; i++) k.ball(0.09 - i * 0.006, h, 0.05 * Math.sin(i), -0.25 - i * 0.15, -0.42 + i * 0.02);
      k.ball(0.05, accent, 0.0, -1.1, -0.32);
      k.geo(new THREE.CylinderGeometry(0.018, 0.018, 0.32, 6), 0xf2c230, new THREE.Matrix4().makeRotationZ(1.2).setPosition(0.42, 0.06, 0.02));
      k.geo(new THREE.ConeGeometry(0.018, 0.05, 6), 0x3b2a1e, new THREE.Matrix4().makeRotationZ(1.2 - Math.PI).setPosition(0.27, -0.0, 0.02));
      break;
  }
}

function face(k: Kit, look: Look) {
  const z = HEAD_R - 0.05;
  for (const side of [-1, 1]) {
    k.ball(0.1, 0xffffff, 0.16 * side, -0.02, z - 0.01, 0.78, 1.15, 0.45); // putih mata
    k.ball(0.085, look.eyes, 0.16 * side, -0.035, z + 0.01, 0.72, 1.05, 0.45); // iris
    k.ball(0.05, 0x15161a, 0.16 * side, -0.04, z + 0.03, 0.7, 1.0, 0.4); // pupil
    k.ball(0.025, 0xffffff, 0.16 * side + 0.03, 0.03, z + 0.06); // highlight besar
    k.ball(0.013, 0xffffff, 0.16 * side - 0.03, -0.08, z + 0.06); // highlight kecil
    k.box(0.12, 0.022, 0.02, look.hair, 0.16 * side, 0.13, z + 0.02, 0); // alis
    k.ball(0.05, 0xff9aa2, 0.27 * side, -0.14, z - 0.04, 1, 0.6, 0.3); // blush
  }
  k.geo(new THREE.TorusGeometry(0.035, 0.011, 6, 10, Math.PI), 0x6b2a2a, new THREE.Matrix4().makeRotationZ(Math.PI).setPosition(0, -0.15, z + 0.03));
}

function accessory(k: Kit, role: RoleId, accent: number) {
  switch (role) {
    case 'aizen': // dasi ungu
      k.box(0.08, 0.06, 0.02, accent, 0, 0.8, 0.27);
      k.geo(new THREE.ConeGeometry(0.06, 0.26, 4), accent, new THREE.Matrix4().makeRotationX(Math.PI).setPosition(0, 0.64, 0.27));
      break;
    case 'rukia': // syal tipis
      k.geo(new THREE.TorusGeometry(0.21, 0.04, 6, 18), accent, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0.84, 0));
      k.box(0.07, 0.22, 0.03, accent, 0.1, 0.7, 0.24);
      break;
    case 'ichigo': // headphone di leher
      k.geo(new THREE.TorusGeometry(0.22, 0.025, 6, 18, Math.PI), 0x2b2e36, new THREE.Matrix4().makeRotationX(Math.PI / 2 + 0.3).setPosition(0, 0.86, 0.02));
      k.ball(0.08, accent, -0.22, 0.84, 0.04, 0.6, 1, 1);
      k.ball(0.08, accent, 0.22, 0.84, 0.04, 0.6, 1, 1);
      break;
    case 'ulqiorra': // earbud putih (dipasang di kepala)
      break;
    default:
      break;
  }
}

/** Properti peran (dipegang tangan kanan saat review). */
function roleProp(k: Kit, role: RoleId, accent: number) {
  switch (role) {
    case 'aizen':
      k.box(0.3, 0.38, 0.03, 0x9a6b3f, 0, 0, 0);
      k.box(0.25, 0.3, 0.01, 0xffffff, 0, -0.01, 0.02);
      k.box(0.12, 0.05, 0.04, accent, 0, 0.18, 0.02);
      break;
    case 'rukia':
      k.geo(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 10), 0x4f8fd6, new THREE.Matrix4().makeRotationZ(Math.PI / 2));
      break;
    case 'ichigo':
      k.box(0.38, 0.26, 0.03, 0x444b55, 0, 0, 0);
      k.ball(0.05, 0x3c9a3c, 0.06, 0.03, 0.02, 1.2, 0.8, 0.3);
      k.ball(0.035, 0xffd23f, -0.08, -0.04, 0.02, 1, 1, 0.3);
      break;
    case 'urahara':
      k.geo(new THREE.TorusGeometry(0.1, 0.022, 8, 16), 0xd4a017, new THREE.Matrix4());
      k.box(0.04, 0.2, 0.04, 0x5b3a1e, 0, -0.2, 0);
      k.ball(0.09, 0xbfe9ff, 0, 0, 0, 1, 1, 0.2);
      break;
    case 'ulqiorra':
      k.box(0.26, 0.34, 0.03, 0xeeeeee, 0, 0, 0);
      k.box(0.22, 0.28, 0.01, 0x18323a, 0, 0, 0.02);
      k.ball(0.035, 0x3ddc84, 0, 0.06, 0.03);
      break;
    case 'inoue':
      k.box(0.26, 0.32, 0.06, accent, 0, 0, 0);
      k.box(0.22, 0.29, 0.065, 0xffffff, 0.02, 0, 0);
      break;
  }
}

/** Properti aktivitas (dipool per agent, cuma satu yang kelihatan). */
function activityProps(rig: Rig, hand: THREE.Bone): Record<'cup' | 'bowl' | 'console' | 'book', THREE.Bone> {
  const make = (fn: (k: Kit) => void) => {
    const b = new THREE.Bone();
    hand.add(b);
    rig.part(b, fn, false);
    return b;
  };
  return {
    cup: make((k) => {
      k.cyl(0.07, 0.06, 0.14, 0xffffff, 0, 0, 0, 10);
      k.cyl(0.062, 0.062, 0.01, 0x6b3e1e, 0, 0.065, 0, 10);
    }),
    bowl: make((k) => {
      k.cyl(0.13, 0.08, 0.1, 0xf5f0e6, 0, 0, 0, 12);
      k.cyl(0.115, 0.115, 0.01, 0xf2c94c, 0, 0.045, 0, 12);
    }),
    console: make((k) => {
      k.box(0.34, 0.15, 0.05, 0x3a3f4a, 0, 0, 0);
      k.box(0.14, 0.1, 0.01, 0x7ce0ff, 0, 0, 0.03);
      k.ball(0.03, 0xe8453c, 0.12, 0, 0.03);
      k.ball(0.03, 0xf2c230, -0.12, 0, 0.03);
    }),
    book: make((k) => {
      k.box(0.3, 0.22, 0.04, 0x4f8fd6, 0, 0, 0);
      k.box(0.28, 0.2, 0.042, 0xfaf6ea, 0.01, 0, 0);
    }),
  };
}

export interface Pose {
  readonly state: AgentState;
  /** aktivitas idle (null = di meja / jalan) */
  readonly activity: Activity | null;
  readonly seated: boolean;
  /** 0 = diam, > 0 = jalan (u/dtk) */
  readonly walking: number;
  /** detik sejak mulai melambai, null kalau nggak */
  readonly wave: number | null;
  /** detik sejak aktivitas mulai */
  readonly actT: number;
}

export interface Chibi {
  readonly group: THREE.Group;
  readonly role: RoleId;
  readonly labelAnchor: THREE.Object3D;
  /** Kapsul tap tak terlihat (1.6× tinggi). */
  readonly hit: THREE.Mesh;
  readonly body: THREE.Object3D;
  animate(t: number, p: Pose): void;
}

export function createChibi(role: RoleId): Chibi {
  const look = LOOKS[role];
  const accent = hex(ROLE_INFO[role].accent);
  const group = new THREE.Group();
  group.name = role;
  const body = new THREE.Group();
  body.scale.setScalar(1.3);
  group.add(body);
  const r = createRig();
  const rig = new THREE.Bone();
  body.add(rig);

  // badan: jaket hitam + lis aksen + logo dino
  r.part(rig, (k) => {
    k.geo(new THREE.CapsuleGeometry(0.27, 0.28, 6, 14), JACKET, new THREE.Matrix4().makeTranslation(0, 0.55, 0));
    k.box(0.03, 0.42, 0.02, accent, 0, 0.55, 0.27); // resleting
    k.geo(new THREE.TorusGeometry(0.27, 0.03, 6, 20), accent, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0.33, 0)); // lis bawah
    k.geo(new THREE.TorusGeometry(0.17, 0.035, 6, 16), accent, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0.84, 0)); // kerah
    k.ball(0.17, 0xf2f2f2, 0, 0.78, 0.1, 1, 0.5, 0.8); // kaos dalam
    // logo dino di dada kiri
    k.geo(new THREE.CircleGeometry(0.08, 14), 0xffd23f, new THREE.Matrix4().makeTranslation(-0.13, 0.64, 0.268));
    k.ball(0.035, 0x3c9a3c, -0.135, 0.63, 0.272, 1.3, 0.8, 0.3);
    k.ball(0.018, 0x3c9a3c, -0.1, 0.665, 0.272);
    accessory(k, role, accent);
  });

  const head = new THREE.Bone();
  head.position.y = HEAD_Y;
  rig.add(head);
  r.part(head, (k) => {
    k.geo(new THREE.SphereGeometry(HEAD_R, 22, 16), look.skin, new THREE.Matrix4());
    k.ball(0.07, look.skin, -HEAD_R + 0.02, -0.04, 0, 0.6, 1, 0.8); // telinga
    k.ball(0.07, look.skin, HEAD_R - 0.02, -0.04, 0, 0.6, 1, 0.8);
    if (role === 'ulqiorra') {
      k.ball(0.035, 0xffffff, -HEAD_R + 0.0, -0.06, 0.04);
      k.ball(0.035, 0xffffff, HEAD_R - 0.0, -0.06, 0.04);
    }
    hair(k, look, accent);
  });
  r.part(head, (k) => face(k, look), false);

  const arms: THREE.Bone[] = [];
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Bone();
    shoulder.position.set(0.31 * side, 0.74, 0);
    rig.add(shoulder);
    r.part(shoulder, (k) => {
      k.geo(new THREE.CapsuleGeometry(0.075, 0.22, 4, 8), JACKET, new THREE.Matrix4().makeTranslation(0, -0.16, 0));
      k.geo(new THREE.TorusGeometry(0.075, 0.02, 4, 10), accent, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, -0.28, 0));
      k.ball(0.075, look.skin, 0, -0.34, 0);
    });
    arms.push(shoulder);
  }
  const hand = new THREE.Bone();
  hand.position.set(0, -0.4, 0.08);
  arms[1].add(hand);
  const prop = new THREE.Bone();
  hand.add(prop);
  r.part(prop, (k) => roleProp(k, role, accent), false);
  const props = activityProps(r, hand);

  const legs: THREE.Bone[] = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Bone();
    hip.position.set(0.12 * side, 0.3, 0);
    rig.add(hip);
    r.part(hip, (k) => {
      k.geo(new THREE.CapsuleGeometry(0.085, 0.14, 4, 8), PANTS, new THREE.Matrix4().makeTranslation(0, -0.12, 0));
      k.ball(0.095, 0xfafafa, 0, -0.26, 0.04, 1, 0.6, 1.4);
      k.box(0.12, 0.03, 0.16, accent, 0, -0.3, 0.04);
    });
    legs.push(hip);
  }
  r.finish(body, [rig, head, ...arms, hand, prop, ...Object.values(props), ...legs]);
  for (const [i, a] of arms.entries()) a.rotation.z = (i ? 1 : -1) * 0.15;

  const labelAnchor = new THREE.Object3D();
  labelAnchor.position.y = 2.55;
  group.add(labelAnchor);
  const hit = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 1.6, 4, 8), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 1.2;
  hit.userData.role = role;
  group.add(hit);

  const phase = ROLE_INFO[role].name.length * 0.7;
  const HIDE = 1e-4;
  const vis = (b: THREE.Bone, on: boolean) => b.scale.setScalar(on ? 1 : HIDE);
  const show = (k: keyof typeof props | null) => {
    for (const [name, b] of Object.entries(props)) vis(b, name === k);
  };

  return {
    group,
    role,
    labelAnchor,
    hit,
    body,
    animate(t, p) {
      const tt = t + phase;
      const [left, right] = arms;
      // reset
      rig.position.set(0, 0, 0);
      rig.rotation.set(0, 0, 0);
      rig.scale.set(1, 1, 1);
      head.rotation.set(0, 0, 0);
      left.rotation.set(0, 0, -0.15);
      right.rotation.set(0, 0, 0.15);
      for (const l of legs) l.rotation.set(p.seated ? -1.45 : 0, 0, 0);
      if (p.seated) rig.position.y = -0.22;
      vis(prop, false);
      show(null);

      if (p.walking > 0) {
        const f = tt * p.walking * 6;
        legs[0].rotation.x = Math.sin(f) * 0.6;
        legs[1].rotation.x = -Math.sin(f) * 0.6;
        left.rotation.x = -Math.sin(f) * 0.5;
        right.rotation.x = Math.sin(f) * 0.5;
        rig.position.y = Math.abs(Math.sin(f)) * 0.05;
      } else if (p.activity) {
        const a = p.actT;
        switch (p.activity) {
          case 'main_game':
            show('console');
            left.rotation.x = right.rotation.x = -1.2;
            left.rotation.z = -0.5;
            right.rotation.z = 0.5;
            rig.rotation.z = Math.sin(tt * 2.2) * 0.08;
            head.rotation.x = 0.25;
            break;
          case 'kopi': {
            show('cup');
            const sip = Math.sin(a * 0.9) > 0.85;
            right.rotation.x = sip ? -2.3 : -1.0;
            head.rotation.x = sip ? -0.15 : 0.05;
            break;
          }
          case 'mi_instan':
            show('bowl');
            right.rotation.x = -1.3 + (a > 3 ? Math.sin(tt * 5) * 0.35 : 0);
            left.rotation.x = -1.1;
            head.rotation.x = 0.3;
            break;
          case 'ngobrol':
            left.rotation.x = -0.6 + Math.sin(tt * 3) * 0.4;
            right.rotation.x = -0.5 + Math.cos(tt * 2.6) * 0.5;
            head.rotation.z = Math.sin(tt * 1.5) * 0.1;
            rig.position.y += Math.abs(Math.sin(tt * 3)) * 0.02;
            break;
          case 'baca':
            show('book');
            left.rotation.x = right.rotation.x = -1.25;
            left.rotation.z = -0.45;
            right.rotation.z = 0.45;
            head.rotation.x = 0.35 + Math.sin(tt * 0.5) * 0.05;
            break;
          case 'peregangan':
            left.rotation.z = -2.8 + Math.sin(tt * 2) * 0.15;
            right.rotation.z = 2.8 - Math.sin(tt * 2) * 0.15;
            rig.rotation.y = Math.sin(tt * 1.6) * 0.45;
            break;
          case 'tidur':
            head.rotation.z = 0.45;
            head.rotation.x = 0.2;
            left.rotation.x = right.rotation.x = -0.4;
            rig.scale.y = 1 + Math.sin(tt * 1.2) * 0.025;
            break;
        }
      } else {
        switch (p.state) {
          case 'kerja':
            left.rotation.x = -1.1 + Math.sin(tt * 18) * 0.12;
            right.rotation.x = -1.1 + Math.cos(tt * 18) * 0.12;
            head.rotation.x = 0.12 + Math.sin(tt * 3) * 0.03;
            rig.position.y += Math.abs(Math.sin(tt * 9)) * 0.015;
            break;
          case 'review':
            left.rotation.x = -0.4;
            right.rotation.x = -1.5;
            right.rotation.z = 0.35;
            head.rotation.y = Math.sin(tt * 1.5) * 0.25;
            head.rotation.x = 0.1;
            vis(prop, true);
            break;
          case 'nunggu':
            right.rotation.z = 2.7 + Math.sin(tt * 6) * 0.25;
            rig.position.y += Math.abs(Math.sin(tt * 4)) * 0.05;
            break;
          case 'idle':
            head.rotation.z = Math.sin(tt * 1.2) * 0.06;
            break;
        }
      }
      // melambai (menimpa lengan kanan + kepala menghadap kamera)
      if (p.wave !== null) {
        right.rotation.set(0, 0, 2.5 + Math.sin(p.wave * Math.PI * 2.4) * 0.35);
        head.rotation.set(0, 0, Math.sin(p.wave * 3) * 0.08);
        show(null);
        vis(prop, false);
      }
    },
  };
}
