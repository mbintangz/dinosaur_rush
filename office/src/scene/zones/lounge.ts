import * as THREE from 'three';
import { poster, liveCanvas } from '../textures';
import { createDots, type Dots } from '../dots';
import { texPlane, plant, type ZoneCtx } from './common';

export interface LoungeHandles {
  readonly arcade: ReturnType<typeof liveCanvas>;
  readonly tv: THREE.Mesh;
  readonly lights: Dots;
}

/** Lounge + pojok game: sofa L, 3 bean bag, karpet bulat, TV + konsol generik, arcade, rak koleksi figur, poster, string lights. */
export function buildLounge({ kit, parent }: ZoneCtx): LoungeHandles {
  // karpet bulat
  const rug = new THREE.Mesh(new THREE.CircleGeometry(2.4, 32), new THREE.MeshToonMaterial({ color: 0xc8744a }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(7.4, 0.012, 1.8);
  parent.add(rug);
  // TV + meja + konsol generik (kotak polos)
  kit.box(0.5, 0.5, 1.8, 0x5a3d25, 7.9, 0.25, 0.7);
  kit.box(0.08, 1.0, 1.7, 0x1d1f24, 7.95, 1.05, 0.7);
  const tv = texPlane(parent, liveCanvas(4, 4).tex, 1.6, 0.9, 7.9, 1.05, 0.7, -Math.PI / 2);
  (tv.material as THREE.MeshBasicMaterial).map = null;
  (tv.material as THREE.MeshBasicMaterial).color.setHex(0x2a3140);
  kit.box(0.35, 0.08, 0.25, 0xeeeeee, 7.85, 0.54, 0.2);
  // bean bag
  for (const [x, z] of [[5.8, 0.2], [5.8, 1.2], [6.1, -0.8]]) kit.ball(0.5, 0xff9f5a, x, 0.26, z, 1, 0.55, 1);
  // sofa L
  kit.box(2.4, 0.42, 0.9, 0x5d7fd6, 8.6, 0.3, 2.45);
  kit.box(2.4, 0.75, 0.28, 0x4d6cc0, 8.6, 0.68, 2.0);
  kit.box(0.9, 0.42, 1.8, 0x5d7fd6, 10.25, 0.3, 2.9);
  kit.box(0.28, 0.75, 2.2, 0x4d6cc0, 10.6, 0.68, 2.7);
  kit.box(0.28, 0.6, 0.9, 0x4d6cc0, 7.4, 0.45, 2.45);
  kit.box(1.1, 0.38, 0.6, 0xd8b98d, 8.6, 0.19, 3.6); // meja kopi
  // arcade generik
  kit.box(0.8, 1.7, 0.7, 0x2c2f6b, 9.9, 0.85, -1.6);
  kit.box(0.82, 0.12, 0.45, 0x1d1f24, 9.9, 1.0, -1.15);
  kit.ball(0.05, 0xe8453c, 9.75, 1.08, -1.05);
  kit.ball(0.04, 0xf2c230, 10.0, 1.08, -1.05);
  kit.ball(0.04, 0x3ddc84, 10.1, 1.08, -1.1);
  const arcade = liveCanvas(128, 96);
  texPlane(parent, arcade.tex, 0.62, 0.46, 9.9, 1.4, -1.24, 0);
  // rak koleksi figur dino (instanced nanti), papan rak
  kit.box(0.4, 1.8, 2.2, 0x8a5a36, 4.35, 0.9, 5.8);
  for (let i = 0; i < 4; i++) kit.box(0.42, 0.04, 2.1, 0x6b4428, 4.4, 0.35 + i * 0.45, 5.8);
  const figs = [0x6cc25a, 0xe07a3a, 0x3fb3a0];
  for (let i = 0; i < 4; i++)
    for (let k = 0; k < 4; k++) {
      const c = figs[(i + k) % 3];
      kit.ball(0.09, c, 4.5, 0.48 + i * 0.45, 4.95 + k * 0.55, 1.3, 0.8, 0.9);
      kit.ball(0.05, c, 4.5, 0.6 + i * 0.45, 5.05 + k * 0.55);
    }
  // poster stage di setengah dinding (menghadap lounge)
  kit.box(7, 1.2, 0.14, 0xe9dcc6, 7.5, 0.6, -2.5);
  (['land', 'dirt', 'forest'] as const).forEach((k, i) => texPlane(parent, poster(k), 0.6, 0.8, 5.6 + i * 1.6, 0.66, -2.42));
  // string lights di atas setengah dinding
  const lights = createDots(parent, new THREE.SphereGeometry(0.05, 6, 4), 14);
  for (let i = 0; i < 14; i++) {
    const t = i / 13;
    lights.add(4.3 + t * 6.4, 2.2 - Math.sin(t * Math.PI * 3) ** 2 * 0.25, -2.45, [0xffd27a, 0xff9fb0, 0x9fe0ff][i % 3]);
  }
  kit.cyl(0.03, 0.03, 2.3, 0x444444, 4.3, 1.15, -2.45, 6);
  kit.cyl(0.03, 0.03, 2.3, 0x444444, 10.7, 1.15, -2.45, 6);
  plant(kit, 0, 10.6, 6.9);
  plant(kit, 1, 10.6, -0.4, 0.9);
  return { arcade, tv, lights };
}
