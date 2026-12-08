import { expect, test } from 'vitest';
import { createFpsSampler, nextTier, TIERS } from '../../src/render/quality';

test('drops one step under 45', () => {
  expect(nextTier('high', 40)).toBe('mid');
  expect(nextTier('mid', 40)).toBe('low');
});
test('drops to low under 35', () => {
  expect(nextTier('high', 30)).toBe('low');
  expect(nextTier('mid', 30)).toBe('low');
});
test('never climbs', () => {
  expect(nextTier('low', 60)).toBe('low');
  expect(nextTier('mid', 60)).toBe('mid');
});
test('sampler averages after 3s only', () => {
  const s = createFpsSampler();
  for (let i = 0; i < 100; i++) s.add(1 / 50);
  expect(s.avg()).toBeNull();
  for (let i = 0; i < 60; i++) s.add(1 / 50);
  expect(s.avg()).toBeCloseTo(50, 0);
});
test('tier values per decision', () => {
  expect(TIERS.low).toEqual({ pixelRatioCap: 1, decor: 0.5, meteors: 4, puffs: 12, vfx: 32, trail: false });
  expect([TIERS.high.trail, TIERS.mid.trail]).toEqual([true, true]);
  expect(TIERS.mid.pixelRatioCap).toBe(1.5);
});
