import { describe, expect, it } from 'vitest';
import { clearTrail, createTrail, decay, follow, stamp, strength, wetSteps } from '../../src/render/free/trailSim';

const mid = (t: ReturnType<typeof createTrail>) => (t.size / 2) * t.size + t.size / 2;

describe('trailSim', () => {
  it('stamp di tengah → piksel tengah > 0', () => {
    const t = createTrail(64, 16, 32);
    stamp(t, 0, 0, 'sand', 0);
    expect(strength(t, mid(t), 0)).toBeGreaterThan(0.5);
  });
  it('sand pudar 2 dtk, mud masih ada sampai 6 dtk', () => {
    const t = createTrail(64, 16, 32);
    stamp(t, -3, 0, 'sand', 0);
    stamp(t, 3, 0, 'mud', 0);
    decay(t, 2.01);
    const row = (t.size / 2) * t.size;
    const at = (x: number) => row + Math.floor(((x - t.ox) * t.size) / t.w);
    expect(strength(t, at(-3), 2.01)).toBe(0);
    expect(strength(t, at(3), 2.01)).toBeGreaterThan(0);
    expect(strength(t, at(3), 5.9)).toBeGreaterThan(0);
    decay(t, 6.01);
    expect(t.kind.some((k) => k > 0)).toBe(false);
  });
  it('stamp di luar area nggak throw dan nggak nulis', () => {
    const t = createTrail(32, 16, 32);
    expect(() => stamp(t, 100, -100, 'wet', 0)).not.toThrow();
    expect(t.kind.some((k) => k > 0)).toBe(false);
  });
  it('follow: geser per 1 u, jejak ikut koordinat peta', () => {
    const t = createTrail(64, 16, 32);
    stamp(t, 0, 0, 'mud', 0);
    expect(follow(t, 0.3, 0, 16)).toBe(false);
    expect(follow(t, 0, 4, 16)).toBe(true);
    const j = Math.floor(((0 - t.oz) * t.size) / t.d);
    const i = Math.floor(((0 - t.ox) * t.size) / t.w);
    expect(strength(t, j * t.size + i, 0)).toBeGreaterThan(0.5);
    clearTrail(t);
    expect(t.kind.some((k) => k > 0)).toBe(false);
  });
  it('wetSteps: keluar air 4, turun 1 per kontak kering sampai 0', () => {
    let w = wetSteps(0, 'swamp');
    expect(w).toBe(4);
    for (const want of [3, 2, 1, 0, 0]) expect((w = wetSteps(w, 'ground'))).toBe(want);
  });
});

describe('cap kaki', () => {
  it('elips memanjang searah heading, tepi lembut', () => {
    const t = createTrail(256, 16, 16);
    stamp(t, 0, 0, 'mud', 0, 0);
    const at = (x: number, z: number) => Math.floor(((z - t.oz) * t.size) / t.d) * t.size + Math.floor(((x - t.ox) * t.size) / t.w);
    expect(strength(t, at(0, 0.25), 0)).toBeGreaterThan(0); // searah heading (z) masih kena
    expect(strength(t, at(0.25, 0), 0)).toBe(0); // samping 0.25 > 0.22 → nggak
    expect(strength(t, at(0, 0.3), 0)).toBeLessThan(strength(t, at(0, 0), 0)); // falloff
  });
  it('T-Rex: 3 jari di depan cap', () => {
    const a = createTrail(256, 16, 16);
    const b = createTrail(256, 16, 16);
    stamp(a, 0, 0, 'mud', 0, 0, false);
    stamp(b, 0, 0, 'mud', 0, 0, true);
    const n = (t: ReturnType<typeof createTrail>) => t.kind.reduce((s, k) => s + (k ? 1 : 0), 0);
    expect(n(b)).toBeGreaterThan(n(a));
  });
});
