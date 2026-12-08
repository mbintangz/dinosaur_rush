import { describe, expect, test } from 'vitest';
import * as THREE from 'three';
import { BANDAGE, createDino, PALETTE, setBandaged } from '../../src/render/dino';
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

describe('perban S14', () => {
  test.each(IDS)('%s: bone bandage ada, skala awal 0, ≤ 6000 tris', (id) => {
    const { v, tris } = stats(id);
    const b = v.group.getObjectByName(BANDAGE);
    expect(b).toBeDefined();
    expect(b!.scale.x).toBe(0);
    expect(tris).toBeLessThanOrEqual(6000);
  });

  test('setBandaged: 0.2 dtk → 1, lalu false → 0', () => {
    const v = createDino('trex');
    let k = 0;
    for (let i = 0; i < 12; i++) k = setBandaged(v, true, 1 / 60);
    expect(k).toBeCloseTo(1, 5);
    expect(v.group.getObjectByName(BANDAGE)!.scale.x).toBeCloseTo(1, 5);
    for (let i = 0; i < 12; i++) k = setBandaged(v, false, 1 / 60);
    expect(k).toBe(0);
  });

  test.each(IDS)('%s: bone gait lengkap (rig, head, tail, kaki)', (id) => {
    const b = createDino(id).bones!;
    expect(b).not.toBeNull();
    expect(b.legs.length).toBe(id === 'trex' ? 2 : 4);
  });
});
