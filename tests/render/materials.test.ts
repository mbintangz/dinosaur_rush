import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  addWound,
  clearWounds,
  isSoftwareRenderer,
  setLook,
  setWounds,
  surface,
  woundGrow,
  WOUND_SLOTS,
} from '../../src/render/materials';

describe('isSoftwareRenderer', () => {
  it('kenal renderer software CI/emulator', () => {
    expect(isSoftwareRenderer('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)')).toBe(true);
    expect(isSoftwareRenderer('llvmpipe (LLVM 15.0.7, 256 bits)')).toBe(true);
  });
  it('GPU HP beneran bukan software', () => {
    expect(isSoftwareRenderer('Adreno (TM) 740')).toBe(false);
    expect(isSoftwareRenderer('Apple GPU')).toBe(false);
    expect(isSoftwareRenderer(null)).toBe(false);
  });
});


describe('luka (art book §9)', () => {
  it('addWound isi slot kosong dulu, lalu timpa yang paling tua', () => {
    let s = clearWounds();
    expect(s).toHaveLength(WOUND_SLOTS);
    for (let i = 0; i < WOUND_SLOTS; i++) s = addWound(s, { x: i, y: 0, z: 0 }, 0.5, i);
    expect(s.map((w) => w.x)).toEqual([0, 1, 2, 3]);
    s = addWound(s, { x: 9, y: 0, z: 0 }, 0.5, 10);
    expect(s[0].x).toBe(9);
    expect(s.filter((w) => w.r > 0)).toHaveLength(WOUND_SLOTS);
  });
  it('woundGrow mekar 0 -> 1 dalam 0.3 dtk, monoton', () => {
    expect(woundGrow(0)).toBe(0);
    expect(woundGrow(0.15)).toBeGreaterThan(0.5);
    expect(woundGrow(0.3)).toBe(1);
    expect(woundGrow(5)).toBe(1);
  });
  it('surface wounds:true pasang define + uniform, setWounds ngisi radius sesuai umur', () => {
    setLook('real');
    const m = surface(0x3fa27a, { pattern: 'skin', countershade: true, wounds: true });
    expect(m.defines?.SURF_WOUND).toBe('');
    let s = addWound(clearWounds(), { x: 0.1, y: 0.5, z: 0 }, 0.4, 0);
    setWounds(m, s, 0.15);
    const u = (m.userData.surf as { uWounds: { value: THREE.Vector4[] } }).uWounds.value;
    expect(u[0].w).toBeGreaterThan(0.2);
    expect(u[0].w).toBeLessThan(0.4);
    expect(u[1].w).toBe(0);
    s = clearWounds();
    setWounds(m, s, 1);
    expect(u[0].w).toBe(0);
  });
  it('tanpa wounds nggak ada define luka (material rintangan tetap murah)', () => {
    setLook('real');
    expect(surface(0x888888, { pattern: 'stone' }).defines?.SURF_WOUND).toBeUndefined();
  });
});

describe('partikel lit (S15 Task 6)', () => {
  it('setParticleLight: arah ternormalisasi, sore lebih hangat, wave gelap lebih redup', async () => {
    const { mood, setParticleLight } = await import('../../src/render/materials');
    setParticleLight(new THREE.Vector3(4, 10, 3), 0xffffff, 1, 0xcfefff, 1);
    expect(mood.sunDir.value.length()).toBeCloseTo(1, 5);
    const day = mood.sunLit.value.clone();
    setParticleLight(new THREE.Vector3(4, 2, 3), 0xffb47a, 0.8, 0xe0a080, 0.7);
    expect(mood.sunLit.value.b).toBeLessThan(day.b);
    expect(mood.sunLit.value.r).toBeLessThan(day.r + 1e-6);
    expect(mood.ambLit.value.g).toBeLessThan(0.6);
  });
});
