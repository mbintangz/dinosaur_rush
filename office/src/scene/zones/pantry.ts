import * as THREE from 'three';
import { plant, type ZoneCtx } from './common';

/** Pantry: meja dapur, mesin kopi, kulkas bersticker, rak snack tanpa merek, dispenser, meja tinggi + 2 kursi bar, lampu gantung. */
export function buildPantry({ kit }: ZoneCtx): { steamAt: THREE.Vector3; pendantAt: THREE.Vector3 } {
  kit.box(0.75, 0.92, 3.4, 0xe8e2d4, -10.55, 0.46, 3.0);
  kit.box(0.8, 0.06, 3.5, 0x6b4a2e, -10.55, 0.95, 3.0);
  // mesin kopi
  kit.box(0.42, 0.5, 0.4, 0x2b2e36, -10.6, 1.23, 2.6);
  kit.box(0.3, 0.06, 0.2, 0x888888, -10.48, 1.04, 2.6);
  kit.cyl(0.05, 0.04, 0.09, 0xffffff, -10.42, 1.03, 2.6, 8);
  // teko + mangkok
  kit.cyl(0.1, 0.12, 0.22, 0xd9d9d9, -10.55, 1.09, 3.6, 10);
  kit.cyl(0.12, 0.07, 0.08, 0xf5f0e6, -10.5, 1.02, 4.1, 10);
  // kulkas + stiker
  kit.box(0.8, 1.9, 0.75, 0xdfe6ee, -10.55, 0.95, 5.4);
  kit.box(0.02, 0.15, 0.15, 0xffd23f, -10.14, 1.4, 5.3);
  kit.box(0.02, 0.12, 0.12, 0x6cc25a, -10.14, 1.1, 5.55);
  // rak snack generik
  kit.box(1.4, 1.2, 0.35, 0x8a6a4a, -9.2, 0.6, 7.25);
  const snack = [0xf2c230, 0xe8453c, 0x4f8fd6, 0x8ce99a];
  for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) kit.cyl(0.07, 0.06, 0.14, snack[(r + i) % 4], -9.75 + i * 0.27, 0.27 + r * 0.38, 7.2, 8);
  // dispenser air
  kit.box(0.35, 1.0, 0.35, 0xe8e2d4, -7.9, 0.5, 7.2);
  kit.cyl(0.15, 0.15, 0.4, 0x9fd8ff, -7.9, 1.2, 7.2, 10);
  // meja tinggi + 2 kursi bar
  kit.cyl(0.55, 0.55, 0.06, 0xc89a62, -8.3, 1.05, 5.2, 16);
  kit.cyl(0.06, 0.06, 1.0, 0x555555, -8.3, 0.52, 5.2, 8);
  for (const x of [-8.9, -7.7]) {
    kit.cyl(0.2, 0.2, 0.06, 0x2b2e36, x, 0.72, 5.2, 10);
    kit.cyl(0.03, 0.03, 0.7, 0x777777, x, 0.36, 5.2, 6);
  }
  kit.cyl(0.01, 0.01, 1.2, 0x333333, -8.3, 3.2, 5.2, 4);
  plant(kit, 2, -6.4, 1.4, 0.9);
  return { steamAt: new THREE.Vector3(-10.42, 1.15, 2.6), pendantAt: new THREE.Vector3(-8.3, 2.5, 5.2) };
}
