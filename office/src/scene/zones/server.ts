import * as THREE from 'three';
import { createDots, type Dots } from '../dots';
import type { ZoneCtx } from './common';

/** Pojok server: 2 rak server + talang kabel, LED kedip. */
export function buildServer({ kit, parent }: ZoneCtx): { leds: Dots } {
  const leds = createDots(parent, new THREE.BoxGeometry(0.05, 0.03, 0.01), 12);
  for (const z of [-2.2, -0.9]) {
    kit.box(0.9, 2.0, 0.9, 0x1f232b, -10.4, 1.0, z);
    for (let i = 0; i < 7; i++) kit.box(0.02, 0.02, 0.8, 0x3a404c, -9.94, 0.3 + i * 0.25, z);
    for (let i = 0; i < 6; i++) leds.add(-9.94, 0.42 + i * 0.25, z + 0.25 - (i % 2) * 0.12, 0x3ddc84, 0, Math.PI / 2);
  }
  // talang kabel ke area kerja
  kit.box(4.6, 0.08, 0.2, 0x3a404c, -8.3, 2.6, -1.5);
  kit.box(0.2, 0.06, 0.12, 0x2b8a3e, -7.2, 2.66, -1.5);
  return { leds };
}
