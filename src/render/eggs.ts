import * as THREE from 'three';
import { CONFIG } from '../logic/config';
import type { Egg } from '../logic/track';
import { toon } from './materials';

const MAX = 150;
const AHEAD = 70;
const BEHIND = 4;

/** Telur emas: satu InstancedMesh, muter + naik turun; cuma yang kelihatan yang di-update. */
export function createEggView(scene: THREE.Scene) {
  const geo = new THREE.SphereGeometry(0.28, 12, 8);
  geo.scale(1, 1.3, 1);
  const mat = toon(0xffc93c);
  mat.emissive.setHex(0x7a4f00);
  const mesh = new THREE.InstancedMesh(geo, mat, MAX);
  mesh.count = 0;
  mesh.frustumCulled = false;
  scene.add(mesh);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0);

  return {
    sync(eggs: readonly Egg[], collected: ReadonlySet<number>, distance: number, t: number) {
      let n = 0;
      for (const e of eggs) {
        const rel = e.z - distance;
        if (rel < -BEHIND) continue;
        if (rel > AHEAD || n >= MAX) break;
        if (collected.has(e.id)) continue;
        q.setFromAxisAngle(up, t * 3 + e.id);
        pos.set(CONFIG.laneX[e.lane], 0.55 + Math.sin(t * 4 + e.id) * 0.1, -rel);
        m.compose(pos, q, one);
        mesh.setMatrixAt(n++, m);
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
