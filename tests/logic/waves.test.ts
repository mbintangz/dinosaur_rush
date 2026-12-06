import { expect, test } from 'vitest';
import { generateTrack, type Obstacle } from '../../src/logic/track';
import { waveAt, waveBounds, type WaveIndex } from '../../src/logic/waves';

const per100 = (obs: Obstacle[], i: WaveIndex, L: number) => {
  const { start, end } = waveBounds(L, i);
  return obs.filter((o) => o.wave === i).length / ((end - start) / 100);
};

test('density ≈ 6 / 12 / 18 per 100 units (avg of 200 seeds, ±20%)', () => {
  const avg = (i: WaveIndex) => Array.from({ length: 200 }, (_, s) => per100(generateTrack(s + 1, 900), i, 900)).reduce((a, b) => a + b) / 200;
  expect(avg(0)).toBeGreaterThan(4.8);
  expect(avg(0)).toBeLessThan(7.2);
  expect(avg(1)).toBeGreaterThan(9.6);
  expect(avg(1)).toBeLessThan(14.4);
  expect(avg(2)).toBeGreaterThan(14.4);
  expect(avg(2)).toBeLessThan(21.6);
});

test('row gap ≥ 8 and every row has a lane free of block/rock (500 seeds)', () => {
  for (let s = 1; s <= 500; s++) {
    const rows = [...Map.groupBy(generateTrack(s, 900), (o) => o.z).entries()].sort((a, b) => a[0] - b[0]);
    rows.forEach(([z, row], k) => {
      expect(row.filter((o) => o.kind === 'block' || o.kind === 'rock').length).toBeLessThan(3);
      if (k) expect(z - rows[k - 1][0]).toBeGreaterThanOrEqual(8);
    });
  }
});

test('breather: no obstacles in first 20 units of waves 2 and 3', () => {
  for (let s = 1; s <= 50; s++) {
    const o = generateTrack(s, 900);
    expect(o.some((x) => (x.z >= 300 && x.z < 320) || (x.z >= 600 && x.z < 620))).toBe(false);
  }
});

test('obstacle wave tag matches its position', () => {
  for (const o of generateTrack(4, 900)) expect(o.wave).toBe(waveAt(900, o.z));
});

test('waveAt splits in thirds', () => {
  expect(waveAt(900, 299)).toBe(0);
  expect(waveAt(900, 300)).toBe(1);
  expect(waveAt(900, 899)).toBe(2);
  expect(waveAt(900, 900)).toBe(2);
});

test('tiny stage does not crash and stays in bounds', () => {
  for (let s = 1; s <= 20; s++) {
    for (const x of generateTrack(s, 100)) {
      expect(x.z).toBeGreaterThanOrEqual(30);
      expect(x.z).toBeLessThanOrEqual(70);
    }
  }
});
