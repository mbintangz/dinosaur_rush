// Pecahan rintangan dari kode: bentuk induk cembung dipotong jadi sel Voronoi (bidang bagi dua antar titik acak).
// Sisi patahan (aFace = 1) dibikin 25% lebih terang lewat vertex color.
import * as THREE from 'three';
import type { ObstacleKind } from '../../logic/kinds';
import { createRng } from '../../logic/rng';

type V = THREE.Vector3;
interface Face {
  verts: V[];
  cut: boolean;
}

/** Ukuran bentuk induk per jenis (koordinat rintangan, y = 0 di tanah). */
export const CHUNK_PARENT = {
  rock: { r: 0.9, y: 0.6 },
  block: { hw: 1, h: 1.4, hd: 1 },
  low: { len: 5, r: 0.35, y: 0.4 },
  high: { len: 5, r: 0.25, y: 1.5 },
} as const;
export const isWood = (k: ObstacleKind): boolean => k === 'low' || k === 'high';

const EPS = 1e-7;

function facesOf(geo: THREE.BufferGeometry): Face[] {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position;
  const out: Face[] = [];
  for (let i = 0; i < p.count; i += 3)
    out.push({ verts: [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, i + k)), cut: false });
  return out;
}

/** Bentuk induk (cembung) per jenis. */
export function parentFaces(kind: ObstacleKind): Face[] {
  if (kind === 'rock') {
    const { r, y } = CHUNK_PARENT.rock;
    return facesOf(new THREE.IcosahedronGeometry(r, 0).translate(0, y, 0));
  }
  if (kind === 'block') {
    const { hw, h, hd } = CHUNK_PARENT.block;
    return facesOf(new THREE.BoxGeometry(hw * 2, h, hd * 2).translate(0, h / 2, 0));
  }
  const { len, r, y } = CHUNK_PARENT[kind];
  return facesOf(new THREE.CylinderGeometry(r, r, len, 8, 1).rotateZ(Math.PI / 2).translate(0, y, 0));
}

/** Potong polihedron cembung, simpan sisi n·p ≤ d, tutup lubangnya (cut = true). */
function clip(faces: Face[], n: V, d: number): Face[] {
  const out: Face[] = [];
  const cap: V[] = [];
  for (const f of faces) {
    const vs: V[] = [];
    for (let i = 0; i < f.verts.length; i++) {
      const a = f.verts[i];
      const b = f.verts[(i + 1) % f.verts.length];
      const da = n.dot(a) - d;
      const db = n.dot(b) - d;
      if (da <= EPS) vs.push(a);
      if ((da < -EPS && db > EPS) || (da > EPS && db < -EPS)) {
        const p = a.clone().lerp(b, da / (da - db));
        vs.push(p);
        cap.push(p);
      } else if (Math.abs(da) <= EPS) cap.push(a);
    }
    if (vs.length >= 3) out.push({ verts: vs, cut: f.cut });
  }
  if (cap.length >= 3) {
    const c = cap.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(cap.length);
    const u = new THREE.Vector3().subVectors(cap[0], c);
    if (u.lengthSq() < EPS) u.set(1, 0, 0).cross(n);
    u.normalize();
    const w = new THREE.Vector3().crossVectors(n, u);
    const uniq: V[] = [];
    for (const p of cap) if (!uniq.some((q) => q.distanceToSquared(p) < 1e-10)) uniq.push(p);
    uniq.sort((a, b) => {
      const pa = a.clone().sub(c);
      const pb = b.clone().sub(c);
      return Math.atan2(pa.dot(w), pa.dot(u)) - Math.atan2(pb.dot(w), pb.dot(u));
    });
    if (uniq.length >= 3) out.push({ verts: uniq, cut: true });
  }
  return out;
}

/** Volume polihedron tertutup (teorema divergensi, fan per muka). */
export function volumeOf(faces: readonly Face[]): number {
  let v = 0;
  for (const f of faces) for (let i = 1; i + 1 < f.verts.length; i++) v += f.verts[0].dot(new THREE.Vector3().crossVectors(f.verts[i], f.verts[i + 1])) / 6;
  return Math.abs(v);
}

/** Titik sel Voronoi di dalam induk. Kayu: nyebar di penampang, sempit sepanjang serat (x) → serpih memanjang. */
function seeds(kind: ObstacleKind, count: number, rnd: () => number): V[] {
  const r = () => rnd() * 2 - 1;
  return Array.from({ length: count }, () => {
    if (kind === 'rock') {
      const { r: R, y } = CHUNK_PARENT.rock;
      const v = new THREE.Vector3(r(), r(), r()).normalize().multiplyScalar(R * 0.55 * Math.cbrt(rnd()));
      return v.setY(v.y + y);
    }
    if (kind === 'block') {
      const { hw, h, hd } = CHUNK_PARENT.block;
      return new THREE.Vector3(r() * hw * 0.7, h / 2 + r() * h * 0.35, r() * hd * 0.7);
    }
    const { r: R, y } = CHUNK_PARENT[kind];
    const a = rnd() * Math.PI * 2;
    const rr = R * 0.6 * Math.sqrt(rnd());
    return new THREE.Vector3(0, y + Math.sin(a) * rr, Math.cos(a) * rr);
  });
}

/** Sel Voronoi (polihedron) per titik. */
export function chunkFaces(kind: ObstacleKind, count: number, seed: number): Face[][] {
  const rnd = createRng(seed >>> 0);
  const parent = parentFaces(kind);
  const pts = seeds(kind, count, rnd);
  return pts.map((si, i) => {
    let f = parent;
    pts.forEach((sj, j) => {
      if (i === j) return;
      const n = new THREE.Vector3().subVectors(sj, si);
      if (n.lengthSq() < 1e-12) return;
      n.normalize();
      f = clip(f, n, n.dot(new THREE.Vector3().addVectors(si, sj).multiplyScalar(0.5)));
    });
    return f;
  });
}

function toGeometry(faces: readonly Face[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nrm: number[] = [];
  const face: number[] = [];
  const col: number[] = [];
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  for (const f of faces) {
    const v = f.verts;
    const n = new THREE.Vector3();
    for (let i = 1; i + 1 < v.length; i++) n.add(e1.subVectors(v[i], v[0]).cross(e2.subVectors(v[i + 1], v[0])));
    n.normalize();
    const k = f.cut ? 1.25 : 1;
    for (let i = 1; i + 1 < v.length; i++)
      for (const p of [v[0], v[i], v[i + 1]]) {
        pos.push(p.x, p.y, p.z);
        nrm.push(n.x, n.y, n.z);
        face.push(f.cut ? 1 : 0);
        col.push(k, k, k);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('aFace', new THREE.Float32BufferAttribute(face, 1));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** Potongan per jenis rintangan, koordinat rintangan (y = 0 tanah). Dibikin sekali per sesi per (kind, tier). */
export function buildChunks(kind: ObstacleKind, count: number, seed: number): THREE.BufferGeometry[] {
  return chunkFaces(kind, count, seed).map(toGeometry);
}
