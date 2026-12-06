import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toon } from './textures';

/**
 * Pengumpul geometri statis: semua barang dengan warna sama digabung jadi 1 mesh (1 draw call per warna).
 * Transform bersarang lewat `at()`. Barang yang perlu gerak/tekstur dibikin terpisah.
 */
export interface Kit {
  box(w: number, h: number, d: number, color: number, x: number, y: number, z: number, ry?: number): void;
  cyl(rTop: number, rBot: number, h: number, color: number, x: number, y: number, z: number, seg?: number): void;
  ball(r: number, color: number, x: number, y: number, z: number, sx?: number, sy?: number, sz?: number): void;
  geo(g: THREE.BufferGeometry, color: number, m: THREE.Matrix4): void;
  /** Jalankan fn dengan transform lokal (posisi + rotasi Y). */
  at(x: number, y: number, z: number, ry: number, fn: () => void): void;
  /** Gabungkan & tambahkan ke parent. Balikin jumlah mesh yang dibuat. */
  flush(parent: THREE.Object3D): number;
}

export function createKit(): Kit {
  const buckets = new Map<number, THREE.BufferGeometry[]>();
  const stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  const top = () => stack[stack.length - 1];
  const tmp = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  const put = (g: THREE.BufferGeometry, color: number, local: THREE.Matrix4) => {
    const geo = g.index ? g.toNonIndexed() : g;
    if (geo !== g) g.dispose();
    geo.deleteAttribute('uv');
    geo.applyMatrix4(tmp.multiplyMatrices(top(), local));
    const list = buckets.get(color) ?? [];
    list.push(geo);
    buckets.set(color, list);
  };
  const local = (x: number, y: number, z: number, ry = 0, sx = 1, sy = 1, sz = 1) =>
    new THREE.Matrix4().compose(p.set(x, y, z), q.setFromAxisAngle(up, ry), s.set(sx, sy, sz));

  const kit: Kit = {
    box(w, h, d, color, x, y, z, ry = 0) {
      put(new THREE.BoxGeometry(w, h, d), color, local(x, y, z, ry));
    },
    cyl(rTop, rBot, h, color, x, y, z, seg = 12) {
      put(new THREE.CylinderGeometry(rTop, rBot, h, seg), color, local(x, y, z));
    },
    ball(r, color, x, y, z, sx = 1, sy = 1, sz = 1) {
      put(new THREE.SphereGeometry(r, 10, 8), color, local(x, y, z, 0, sx, sy, sz));
    },
    geo(g, color, m) {
      put(g, color, m);
    },
    at(x, y, z, ry, fn) {
      stack.push(new THREE.Matrix4().multiplyMatrices(top(), local(x, y, z, ry)));
      try {
        fn();
      } finally {
        stack.pop();
      }
    },
    flush(parent) {
      let n = 0;
      for (const [color, list] of buckets) {
        const merged = mergeGeometries(list, false);
        for (const g of list) g.dispose();
        if (!merged) continue;
        merged.computeBoundingSphere();
        const mesh = new THREE.Mesh(merged, toon(color));
        mesh.matrixAutoUpdate = false;
        mesh.updateMatrix();
        parent.add(mesh);
        n++;
      }
      buckets.clear();
      return n;
    },
  };
  return kit;
}

/** Pembangkit acak seeded (posisi dekor sama tiap load). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
