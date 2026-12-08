import * as THREE from 'three';
import { createTrail, decay, follow, stamp, strength, clearTrail, TRAIL_KINDS, type TrailKind } from './trailSim';

/** Warna + alpha maks per jenis jejak (digambar di atas jalur, alpha = gelapin). */
const TINT: Record<TrailKind, { c: number; a: number }> = {
  sand: { c: 0x7a5a38, a: 0.45 },
  mud: { c: 0x3a2615, a: 0.6 },
  wet: { c: 0x2b2418, a: 0.35 },
};
const UPLOAD_HZ = 20;
const SIZE = 256;

/** Trail map 256² + 1 plane decal di atas jalur (1 draw call). Area 18×36 u: lebih banyak di belakang dino. */
export function createTrailMap(scene: THREE.Scene, worldW = 18, worldD = 36, ahead = 8) {
  const t = createTrail(SIZE, worldW, worldD);
  const data = new Uint8Array(SIZE * SIZE * 4);
  const tex = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(worldW, worldD), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 1;
  scene.add(mesh);
  const tint = TRAIL_KINDS.map((k) => ({ col: new THREE.Color(TINT[k].c).convertLinearToSRGB(), a: TINT[k].a }));
  let since = 0;
  let dirty = false;
  let live = false;

  return {
    stamp(x: number, z: number, kind: TrailKind, now: number, heading = 0, toes = false): void {
      stamp(t, x, z, kind, now, heading, toes);
      dirty = true;
    },
    /** Tiap frame: geser area ikut dino, upload maks 20×/dtk. */
    update(dt: number, px: number, pz: number, now: number): void {
      if (follow(t, px, pz, ahead)) dirty = true;
      since += dt;
      if (dirty && since >= 1 / UPLOAD_HZ) {
        since = 0;
        decay(t, now);
        let any = false;
        for (let i = 0; i < t.kind.length; i++) {
          const k = t.kind[i];
          const o = i * 4;
          if (!k) {
            data[o + 3] = 0;
            continue;
          }
          any = true;
          const c = tint[k - 1];
          data[o] = c.col.r * 255;
          data[o + 1] = c.col.g * 255;
          data[o + 2] = c.col.b * 255;
          data[o + 3] = c.a * strength(t, i, now) * 255;
        }
        tex.needsUpdate = true;
        live = any;
        dirty = any;
      }
      mesh.visible = live || dirty;
      // pusat plane (koordinat scene: x sama, z = −(z − pz)); 0.08 = di atas strip lumpur 0.06
      mesh.position.set(t.ox + worldW / 2, 0.08, -(t.oz + worldD / 2 - pz));
    },
    clear(): void {
      clearTrail(t);
      data.fill(0);
      tex.needsUpdate = true;
      dirty = live = false;
    },
    dispose(): void {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mat.dispose();
      tex.dispose();
    },
  };
}

export type TrailMap = ReturnType<typeof createTrailMap>;
