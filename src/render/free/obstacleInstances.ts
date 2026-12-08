import * as THREE from 'three';
import type { FreeObstacle } from '../../logic/free/collide';
import type { ObstacleKind } from '../../logic/kinds';
import { disposeObject } from '../dispose';
import type { Skins } from '../obstacles';
import { blobTexture } from '../scene';

/** Maks rintangan sejenis yang kelihatan sekaligus. */
const CAP = 48;
const KINDS: readonly ObstacleKind[] = ['block', 'low', 'high', 'rock'];
/** Blob kontak rintangan: off (low), all (mid), outside = cuma di luar frustum bayangan (high). */
export type ObstacleBlob = 'off' | 'all' | 'outside';

interface Part {
  mesh: THREE.InstancedMesh;
  local: THREE.Matrix4;
}

/**
 * Rintangan mode bebas: satu InstancedMesh per bagian skin per jenis (draw call tetap, berapa pun isinya).
 * Baris isi 3–5 rintangan bikin pool mesh biasa tembus budget 80 draw call.
 */
export function createObstacleInstances(scene: THREE.Scene, skins: Skins, behind: number, ahead: number) {
  const root = new THREE.Group();
  scene.add(root);
  const sources: THREE.Object3D[] = [];
  const parts = {} as Record<ObstacleKind, Part[]>;
  const baseHw = {} as Record<ObstacleKind, number>;

  for (const kind of KINDS) {
    const src = skins[kind]();
    sources.push(src);
    src.updateMatrixWorld(true);
    baseHw[kind] = Math.max(0.1, new THREE.Box3().setFromObject(src).getSize(new THREE.Vector3()).x / 2);
    parts[kind] = [];
    src.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.visible) return;
      const mesh = new THREE.InstancedMesh(m.geometry, m.material, CAP);
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.castShadow = false;
      root.add(mesh);
      parts[kind].push({ mesh, local: m.matrixWorld.clone() });
    });
  }

  // blob kontak: 1 InstancedMesh (+1 draw call), fade lewat skala (material basic nggak punya alpha per instance)
  const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const blobMat = new THREE.MeshBasicMaterial({ color: 0x000000, map: blobTexture(), transparent: true, depthWrite: false, opacity: 0.35 });
  const blobs = new THREE.InstancedMesh(blobGeo, blobMat, CAP * KINDS.length);
  blobs.count = 0;
  blobs.frustumCulled = false;
  blobs.renderOrder = 1;
  blobs.visible = false;
  root.add(blobs);
  let blobMode: ObstacleBlob = 'off';
  /** Pusat + jari-jari frustum bayangan (koordinat scene) buat mode 'outside'. */
  const shade = { x: 0, z: 0, r: 0 };

  const tr = new THREE.Matrix4();
  const out = new THREE.Matrix4();
  const used = { block: 0, low: 0, high: 0, rock: 0 } as Record<ObstacleKind, number>;

  return {
    sync(obstacles: readonly FreeObstacle[], ref: number, broken: ReadonlySet<number>) {
      for (const k of KINDS) used[k] = 0;
      let nb = 0;
      for (const o of obstacles) {
        const rel = o.z - ref;
        if (rel < -behind) continue;
        if (rel > ahead) break;
        if (broken.has(o.id) || used[o.kind] >= CAP) continue;
        const i = used[o.kind]++;
        tr.makeScale(o.hw / baseHw[o.kind], 1, 1).setPosition(o.x, 0, -rel);
        for (const p of parts[o.kind]) {
          out.multiplyMatrices(tr, p.local);
          p.mesh.setMatrixAt(i, out);
        }
        if (blobMode === 'off') continue;
        // 'outside': penuh di luar frustum, mengecil ke 0 pas masuk (bayangan asli ambil alih)
        const d = Math.hypot(o.x - shade.x, -rel - shade.z);
        const k = blobMode === 'all' ? 1 : Math.min(1, Math.max(0, (d - (shade.r - 4)) / 3));
        if (k <= 0) continue;
        tr.makeScale(o.hw * 2.4 * k, 1, 1.4 * k).setPosition(o.x, 0.03, -rel);
        blobs.setMatrixAt(nb++, tr);
      }
      blobs.count = nb;
      blobs.instanceMatrix.needsUpdate = true;
      for (const k of KINDS)
        for (const p of parts[k]) {
          p.mesh.count = used[k];
          p.mesh.instanceMatrix.needsUpdate = true;
        }
    },
    /** Bayangan asli (tier high): semua part rintangan ikut cast. */
    setCast(on: boolean) {
      for (const k of KINDS) for (const p of parts[k]) p.mesh.castShadow = on;
    },
    setBlob(mode: ObstacleBlob) {
      blobMode = mode;
      blobs.visible = mode !== 'off';
    },
    /** Frustum bayangan sekarang (pusat scene x/z, jari-jari kira-kira). */
    setShade(x: number, z: number, r: number) {
      shade.x = x;
      shade.z = z;
      shade.r = r;
    },
    dispose() {
      scene.remove(root);
      blobs.dispose();
      blobGeo.dispose();
      blobMat.map?.dispose();
      blobMat.dispose();
      for (const k of KINDS) for (const p of parts[k]) p.mesh.dispose();
      for (const s of sources) disposeObject(s);
    },
  };
}
