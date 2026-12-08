import { describe, expect, it } from 'vitest';
import { clearTrail, createTrail, decay, follow, stamp, strength, wetSteps } from '../../src/render/free/trailSim';

const mid = (t: ReturnType<typeof createTrail>) => (t.size / 2) * t.size + t.size / 2;

describe('trailSim', () => {
  it('stamp di tengah → piksel tengah > 0', () => {
    const t = createTrail(64, 16, 32);
    stamp(t, 0, 0, 'sand', 0);
    expect(strength(t, mid(t), 0)).toBe(1);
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
    expect(strength(t, j * t.size + i, 0)).toBe(1);
    clearTrail(t);
    expect(t.kind.some((k) => k > 0)).toBe(false);
  });
  it('wetSteps: keluar air 4, turun 1 per kontak kering sampai 0', () => {
    let w = wetSteps(0, 'swamp');
    expect(w).toBe(4);
    for (const want of [3, 2, 1, 0, 0]) expect((w = wetSteps(w, 'ground'))).toBe(want);
  });
});
