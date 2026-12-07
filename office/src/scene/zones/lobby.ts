import * as THREE from 'three';
import { nameSign } from '../textures';
import { texPlane, plant, type ZoneCtx } from './common';

/** Lobby depan: meja resepsionis + papan "Tangbin Gamehouse", alas maskot, keset, rak piala. */
export function buildLobby({ kit, parent }: ZoneCtx): { mascotSpot: THREE.Vector3 } {
  // meja resepsionis kayu
  kit.box(2.8, 1.0, 0.8, 0x9a6a3a, -1.2, 0.5, 5.4);
  kit.box(3.0, 0.08, 1.0, 0xc89a62, -1.2, 1.04, 5.4);
  kit.box(0.5, 0.3, 0.35, 0x23262d, -0.6, 1.23, 5.3); // monitor resepsionis
  texPlane(parent, nameSign(), 2.6, 0.49, -1.2, 0.58, 5.81);
  // alas maskot
  kit.cyl(0.95, 1.05, 0.35, 0xd8cbb4, 2.3, 0.18, 5.6, 20);
  // keset
  kit.box(1.6, 0.02, 0.8, 0x6b7a3a, -1.2, 0.01, 7.0);
  // rak piala
  kit.box(1.2, 1.1, 0.4, 0x7a5232, -4.9, 0.55, 6.9);
  for (let i = 0; i < 3; i++) {
    kit.cyl(0.05, 0.08, 0.16, 0xe0b23a, -5.3 + i * 0.4, 1.19, 6.9, 8);
    kit.cyl(0.1, 0.05, 0.12, 0xf1c84b, -5.3 + i * 0.4, 1.33, 6.9, 10);
  }
  plant(kit, 1, -5.5, 4.6);
  plant(kit, 0, 3.5, 7.0, 0.9);
  return { mascotSpot: new THREE.Vector3(2.3, 0.35, 5.6) };
}
