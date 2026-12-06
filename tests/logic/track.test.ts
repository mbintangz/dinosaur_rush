import { expect, test } from 'vitest';
import { createRng } from '../../src/logic/rng';
import { generateTrack } from '../../src/logic/track';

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

test('rows are 14-22 units apart, sorted, unique ids', () => {
  const track = generateTrack(3, 900);
  const zs = [...new Set(track.map((o) => o.z))];
  for (let i = 1; i < zs.length; i++) {
    expect(zs[i] - zs[i - 1]).toBeGreaterThanOrEqual(14);
    expect(zs[i] - zs[i - 1]).toBeLessThanOrEqual(22);
  }
  expect(new Set(track.map((o) => o.id)).size).toBe(track.length);
});

test('all three kinds appear', () => {
  const kinds = new Set(generateTrack(5, 900).map((o) => o.kind));
  expect(kinds).toEqual(new Set(['block', 'low', 'high']));
});
