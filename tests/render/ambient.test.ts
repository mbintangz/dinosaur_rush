import { describe, expect, it } from 'vitest';
import { ambientCounts, AMBIENT_KINDS } from '../../src/render/ambientKinds';

const total = (c: [string, number][]) => c.reduce((s, [, n]) => s + n, 0);
const get = (c: [string, number][], id: string) => c.find(([k]) => k === id)?.[1] ?? 0;

describe('ambientCounts', () => {
  it('tiap tema punya partikel khasnya sendiri', () => {
    expect(get(ambientCounts('land', 0, 0, 1), 'seed')).toBe(AMBIENT_KINDS.seed.max);
    expect(get(ambientCounts('dirt', 0, 0, 1), 'sand')).toBe(AMBIENT_KINDS.sand.max);
    expect(get(ambientCounts('forest', 0, 0, 1), 'firefly')).toBeGreaterThan(0);
  });

  it('bara + abu cuma muncul pas lava tinggi (wave 3)', () => {
    expect(get(ambientCounts('land', 1, 0.25, 1), 'ember')).toBe(0);
    expect(get(ambientCounts('land', 2, 1, 1), 'ember')).toBe(AMBIENT_KINDS.ember.max);
    expect(get(ambientCounts('land', 2, 1, 1), 'ash')).toBe(AMBIENT_KINDS.ash.max);
  });

  it('kunang-kunang makin banyak menjelang senja', () => {
    const a = get(ambientCounts('forest', 0, 0, 1), 'firefly');
    const c = get(ambientCounts('forest', 2, 1, 1), 'firefly');
    expect(c).toBeGreaterThan(a);
  });

  it('tier low motong kepadatan, total tetap di bawah kapasitas 2 pool (96 + 96)', () => {
    for (const th of ['land', 'dirt', 'forest'] as const) {
      const hi = total(ambientCounts(th, 2, 1, 1));
      const lo = total(ambientCounts(th, 2, 1, 0.35));
      expect(lo).toBeLessThan(hi * 0.4);
      expect(hi).toBeLessThanOrEqual(192);
    }
  });

  it('input di luar range di-clamp, nggak ada jumlah negatif', () => {
    for (const [, n] of ambientCounts('dirt', 9, 9, 9)) expect(n).toBeGreaterThanOrEqual(0);
    expect(ambientCounts('land', -1, -1, -1)).toEqual([]);
  });
});
