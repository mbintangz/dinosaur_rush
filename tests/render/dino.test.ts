import { describe, expect, test } from 'vitest';
import * as THREE from 'three';
import { createDino, PALETTE } from '../../src/render/dino';
import { TRIANGLE_BUDGET } from '../../src/render/assetContract';
import type { DinoId } from '../../src/logic/dinos';

const IDS: DinoId[] = ['bronto', 'trex', 'stego'];

function stats(id: DinoId) {
  const v = createDino(id);
  const meshes: THREE.SkinnedMesh[] = [];
  v.group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.SkinnedMesh);
  });
  const tris = meshes.reduce((n, m) => n + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0);
  return { v, meshes, tris };
}

describe('dino PR B (art bible v0.2)', () => {
  test.each(IDS)('%s: ≤4 draw call, ≤ budget segitiga, semua skinned + vertex color', (id) => {
    const { meshes, tris } = stats(id);
    expect(meshes.length).toBeLessThanOrEqual(4);
    expect(tris).toBeLessThanOrEqual(TRIANGLE_BUDGET.dino);
    for (const m of meshes) {
      expect(m.isSkinnedMesh).toBe(true);
      expect(m.geometry.attributes.color).toBeDefined();
    }
  });

  test.each(IDS)('%s: animate semua state nggak bikin NaN', (id) => {
    const { v } = stats(id);
    const base = { ducking: false, airborne: false, flash: false, blink: false, attack: 'none' as const, attackT: 0 };
    for (const o of [base, { ...base, ducking: true }, { ...base, airborne: true }, { ...base, attack: 'ba' as const, attackT: 0.2 }, { ...base, attack: 'sa' as const, attackT: 0.5, flash: true }])
      v.animate(0.37, o);
    v.group.updateMatrixWorld(true);
    v.group.traverse((o) => expect(Number.isFinite(o.matrixWorld.elements[12])).toBe(true));
  });

  test('palet final punggung lebih gelap dari badan, perut paling terang', () => {
    const lum = (hex: number) => {
      const c = new THREE.Color(hex);
      return c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
    };
    for (const id of IDS) {
      const p = PALETTE[id];
      expect(lum(p.back)).toBeLessThan(lum(p.body));
      expect(lum(p.body)).toBeLessThan(lum(p.belly));
    }
  });
});
