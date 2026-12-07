import { describe, expect, it } from 'vitest';
import { FREE, FREE_WAVES } from '../../../src/logic/free/config';
import { generateField, generateFreeEggs, widestGap } from '../../../src/logic/free/field';
import { createMap } from '../../../src/logic/free/map';
import { STAGES } from '../../../src/logic/stages';
import { waveBounds } from '../../../src/logic/waves';

const LEN = 900;
const rows = (seed: number) => {
  const map = createMap(seed, LEN);
  const obs = generateField(seed, map);
  const byZ = new Map<number, typeof obs>();
  for (const o of obs) byZ.set(o.z, [...(byZ.get(o.z) ?? []), o]);
  return { map, obs, byZ };
};

describe('generateField', () => {
  it('deterministik', () => {
    const m = createMap(5, LEN);
    expect(generateField(5, m)).toEqual(generateField(5, m));
  });

  // Lebar jalur 14 u membatasi isi baris (low/high 5 u), jadi per 100 u W3 ≈ W2.
  // Yang dirasa pemain = rintangan per detik; W3 jalan 1.5x, jadi W1 < W2 < W3 per detik.
  it('kepadatan per detik naik W1 < W2 < W3 (rata-rata seed 1..30)', () => {
    const dens = [0, 0, 0];
    for (let seed = 1; seed <= 30; seed++) for (const o of rows(seed).obs) dens[o.wave]++;
    const perSec = dens.map((n, w) => (n / 30 / (LEN / 3)) * FREE.runSpeed * FREE_WAVES[w].speedFactor);
    expect(perSec[0]).toBeLessThan(perSec[1]);
    expect(perSec[1] * 1.15).toBeLessThan(perSec[2]);
  });

  it('tiap baris ada celah ≥ minGap, low/high nggak nimpa, jarak baris aman', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const { map, byZ } = rows(seed);
      const zs = [...byZ.keys()].sort((a, b) => a - b);
      zs.forEach((z, i) => {
        const row = byZ.get(z)!;
        const g = widestGap(map.centerX(z), row);
        expect(g.hi - g.lo).toBeGreaterThanOrEqual(FREE.minGap);
        const wide = row.filter((o) => o.kind === 'low' || o.kind === 'high');
        for (let a = 0; a < wide.length; a++)
          for (let b = a + 1; b < wide.length; b++) expect(Math.abs(wide[a].x - wide[b].x)).toBeGreaterThanOrEqual(wide[a].hw + wide[b].hw);
        for (const o of row) expect(Math.abs(o.x - map.centerX(z))).toBeLessThanOrEqual(FREE.halfWidth - o.hw + 1e-9);
        if (i > 0) {
          const w = row[0].wave;
          expect(z - zs[i - 1]).toBeGreaterThanOrEqual(FREE.minRowTime * FREE.runSpeed * FREE_WAVES[w].speedFactor);
        }
      });
    }
  });

  it('zona kosong awal, akhir, dan napas wave', () => {
    for (let seed = 1; seed <= 30; seed++) {
      for (const o of rows(seed).obs) {
        expect(o.z).toBeGreaterThanOrEqual(FREE.startClear);
        expect(o.z).toBeLessThanOrEqual(LEN - FREE.endClear);
        if (o.wave > 0) expect(o.z).toBeGreaterThanOrEqual(waveBounds(LEN, o.wave).start + FREE.breather);
      }
    }
  });

  it('pakai bobot stage', () => {
    const m = createMap(2, LEN);
    const obs = generateField(2, m, { kindWeights: { rock: 1, block: 0, low: 0, high: 0 } });
    expect(obs.every((o) => o.kind === 'rock')).toBe(true);
  });
});

describe('generateFreeEggs', () => {
  it('set isi 5, jarak 2 u, aman dari rintangan', () => {
    const { map, obs } = rows(11);
    const eggs = generateFreeEggs(11, map, obs, STAGES.land.eggCount);
    expect(eggs).toHaveLength(STAGES.land.eggCount);
    const sets = new Map<number, typeof eggs>();
    for (const e of eggs) sets.set(e.set, [...(sets.get(e.set) ?? []), e]);
    const all = [...sets.values()];
    all.forEach((s, i) => {
      if (i < all.length - 1) expect(s).toHaveLength(5);
      for (let i = 1; i < s.length; i++) expect(s[i].z - s[i - 1].z).toBe(2);
    });
    for (const e of eggs) {
      expect(Math.abs(e.x - map.centerX(e.z))).toBeLessThan(FREE.halfWidth);
      for (const o of obs) {
        const dx = Math.max(Math.abs(e.x - o.x) - o.hw, 0);
        const dz = Math.max(Math.abs(e.z - o.z) - o.hd, 0);
        expect(Math.hypot(dx, dz)).toBeGreaterThanOrEqual(1.5);
      }
    }
  });
});
