import * as THREE from 'three';
import type { Kit } from '../kit';

export interface ZoneCtx {
  readonly kit: Kit;
  readonly parent: THREE.Object3D;
  readonly rnd: () => number;
}

/** Bidang bertekstur (poster, layar, papan). */
export function texPlane(parent: THREE.Object3D, tex: THREE.Texture, w: number, h: number, x: number, y: number, z: number, ry = 0, transparent = false): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent }));
  m.position.set(x, y, z);
  m.rotation.y = ry;
  parent.add(m);
  return m;
}

/** Tanaman pot (3 jenis). */
export function plant(kit: Kit, kind: number, x: number, z: number, s = 1) {
  kit.cyl(0.26 * s, 0.2 * s, 0.42 * s, [0xc0643c, 0xe8e2d4, 0x5c6b8a][kind % 3], x, 0.21 * s, z, 10);
  if (kind % 3 === 0) kit.ball(0.5 * s, 0x3fa34d, x, 0.85 * s, z, 1, 1.1, 1);
  else if (kind % 3 === 1) {
    kit.cyl(0.05 * s, 0.06 * s, 1.1 * s, 0x7a5a3a, x, 0.95 * s, z, 6);
    kit.ball(0.42 * s, 0x2f8a3e, x, 1.6 * s, z, 1.2, 0.8, 1.2);
  } else for (let i = 0; i < 5; i++) kit.box(0.08 * s, 0.7 * s, 0.25 * s, 0x4caf50, x + Math.cos(i * 1.26) * 0.12 * s, 0.7 * s, z + Math.sin(i * 1.26) * 0.12 * s, i * 1.26);
}
