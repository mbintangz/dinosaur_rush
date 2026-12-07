import * as THREE from 'three';
import { CONFIG } from '../logic/config';
import type { FreeEgg } from '../logic/free/field';
import type { Egg } from '../logic/track';
import { surface } from './materials';

const MAX = 150;
const AHEAD = 70;
const BEHIND = 4;

/** Telur emas: satu InstancedMesh, muter + naik turun; cuma yang kelihatan yang di-update. */
export function createEggView(scene: THREE.Scene, behind = BEHIND) {
  const geo: THREE.BufferGeometry = new THREE.SphereGeometry(0.28, 12, 8);
  geo.scale(1, 1.3, 1);
  const mat = surface(0xffc93c, { rough: 0.3 });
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
    /** Pakai geometry + warna dari egg.glb (mesh pertama). */
    setModel(root: THREE.Object3D) {
      let found: THREE.Mesh | null = null;
      root.traverse((o) => {
        if (!found && (o as THREE.Mesh).isMesh) found = o as THREE.Mesh;
      });
      const m0 = found as THREE.Mesh | null;
      if (!m0) return;
      m0.updateWorldMatrix(true, false);
      const g = m0.geometry.clone().applyMatrix4(m0.matrixWorld);
      mesh.geometry.dispose();
      mesh.geometry = g;
      const c = (m0.material as THREE.MeshStandardMaterial).color;
      if (c) mat.color.copy(c);
      mat.vertexColors = !!g.attributes.color;
      mat.needsUpdate = true;
    },
    sync(eggs: readonly (Egg | FreeEgg)[], collected: ReadonlySet<number>, distance: number, t: number) {
      let n = 0;
      for (const e of eggs) {
        const rel = e.z - distance;
        if (rel < -behind) continue;
        if (rel > AHEAD || n >= MAX) break;
        if (collected.has(e.id)) continue;
        q.setFromAxisAngle(up, t * 3 + e.id);
        pos.set('lane' in e ? CONFIG.laneX[e.lane] : e.x, 0.55 + Math.sin(t * 4 + e.id) * 0.1, -rel);
        m.compose(pos, q, one);
        mesh.setMatrixAt(n++, m);
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
