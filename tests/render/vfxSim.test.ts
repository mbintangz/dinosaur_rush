import { describe, expect, test } from 'vitest';
import { groundAt, ParticlePool, SHAPE, STRIP_HALF, stepCrossed } from '../../src/render/vfxSim';

describe('groundAt', () => {
  test('strip ke-k di 0.6·every + k·every, lebar ±STRIP_HALF', () => {
    expect(groundAt(0, 120, 'mud')).toBe('ground');
    expect(groundAt(72, 120, 'mud')).toBe('mud');
    expect(groundAt(72 + STRIP_HALF - 0.01, 120, 'swamp')).toBe('swamp');
    expect(groundAt(72 + STRIP_HALF + 0.01, 120, 'mud')).toBe('ground');
    expect(groundAt(72 + 120 * 3, 120, 'river')).toBe('bridge');
    expect(groundAt(72 + 60, 120, 'river')).toBe('ground');
  });
});

describe('ParticlePool', () => {
  test('limit dihormati: partikel paling tua ditimpa, sisanya mati', () => {
    const p = new ParticlePool(16);
    p.limit = 4;
    for (let i = 0; i < 10; i++) p.spawn({ x: i, y: 1, z: 0, life: 1, size: 1, color: 0xffffff });
    p.step(0.01, 0);
    expect(p.active()).toBe(4);
  });

  test('gerak ikut worldSpeed, gravitasi, mendarat di lantai lalu cepat hilang', () => {
    const p = new ParticlePool(4);
    p.spawn({ x: 0, y: 0.1, z: 0, vy: 0, life: 1, size: 1, color: 0, gravity: 14, floor: true, shape: SHAPE.drop });
    p.step(0.1, 10);
    expect(p.z[0]).toBeCloseTo(1);
    expect(p.y[0]).toBe(0);
    p.step(0.1, 10);
    expect(p.active()).toBe(0);
  });

  test('alpha naik cepat lalu turun ke 0, ukuran lerp s0 -> s1', () => {
    const p = new ParticlePool(2);
    p.spawn({ x: 0, y: 0, z: 0, life: 1, size: 0.2, size1: 1, color: 0, alpha: 0.5 });
    p.step(0.5, 0);
    expect(p.size(0)).toBeCloseTo(0.6);
    expect(p.alpha(0)).toBeGreaterThan(0);
    expect(p.alpha(0)).toBeLessThanOrEqual(0.5);
    p.step(0.499, 0);
    expect(p.alpha(0)).toBeLessThan(0.01);
  });
});

describe('stepCrossed', () => {
  test('~2 langkah per siklus lari (14 rad/dtk)', () => {
    let n = 0;
    const dt = 1 / 60;
    for (let t = dt; t <= (2 * Math.PI) / 14 + 1e-9; t += dt) if (stepCrossed(t - dt, t)) n++;
    expect(n).toBe(2);
  });
});
