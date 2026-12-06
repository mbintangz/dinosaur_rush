import { expect, test } from 'vitest';
import { createRng } from '../../src/logic/rng';
import { generateTrack, isBreakableByBa } from '../../src/logic/track';

test('rng is deterministic and in [0,1)', () => {
  const a = createRng(1), b = createRng(1);
  for (let i = 0; i < 1000; i++) {
    const x = a();
    expect(x).toBe(b());
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x).toBeLessThan(1);
  }
});

test('deterministic per seed', () => {
  expect(generateTrack(42, 900)).toEqual(generateTrack(42, 900));
  expect(generateTrack(42, 900)).not.toEqual(generateTrack(43, 900));
});

test('no obstacles in first 30 or last 30 units', () => {
  for (const o of generateTrack(7, 900)) {
    expect(o.z).toBeGreaterThanOrEqual(30);
    expect(o.z).toBeLessThanOrEqual(870);
  }
});

test('every row leaves at least one lane without a block, and no lane twice', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const rows = Map.groupBy(generateTrack(seed, 900), (o) => o.z);
    for (const row of rows.values()) {
      expect(row.length).toBeGreaterThanOrEqual(1);
      expect(row.length).toBeLessThanOrEqual(2);
      expect(row.filter((o) => o.kind === 'block').length).toBeLessThan(3);
      expect(new Set(row.map((o) => o.lane)).size).toBe(row.length);
    }
  }
});

test('wave-1 rows are 16-22 units apart, sorted, unique ids', () => {
  const track = generateTrack(3, 900);
  const zs = [...new Set(track.filter((o) => o.wave === 0).map((o) => o.z))];
  for (let i = 1; i < zs.length; i++) {
    expect(zs[i] - zs[i - 1]).toBeGreaterThanOrEqual(16);
    expect(zs[i] - zs[i - 1]).toBeLessThanOrEqual(22);
  }
  const all = track.map((o) => o.z);
  expect(all).toEqual([...all].sort((a, b) => a - b));
  expect(new Set(track.map((o) => o.id)).size).toBe(track.length);
});

test('all three kinds appear', () => {
  const kinds = new Set(generateTrack(5, 900).map((o) => o.kind));
  expect(kinds).toEqual(new Set(['block', 'low', 'high', 'rock']));
});

test('rock appears and is ~30% (+-8%) over 200 seeds', () => {
  const all = Array.from({ length: 200 }, (_, i) => generateTrack(i + 1, 900)).flat();
  const share = all.filter((o) => o.kind === 'rock').length / all.length;
  expect(share).toBeGreaterThan(0.22);
  expect(share).toBeLessThan(0.38);
});

test('every row still has a lane free of block AND rock', () => {
  for (let s = 1; s <= 200; s++)
    for (const row of Map.groupBy(generateTrack(s, 900), (o) => o.z).values())
      expect(row.filter((o) => o.kind === 'block' || o.kind === 'rock').length).toBeLessThan(3);
});

test('isBreakableByBa only for rock', () => {
  expect(isBreakableByBa('rock')).toBe(true);
  expect(isBreakableByBa('block')).toBe(false);
});
