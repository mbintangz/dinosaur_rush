import { expect, test } from 'vitest';
import { createFpsSampler, nextRung, rungOf, rungSpec, TIERS } from '../../src/render/quality';

test('ladder drops one rung under 55', () => {
  expect(nextRung('full', 54)).toBe('shadow512');
  expect(nextRung('flatTrack', 50)).toBe('mid');
  expect(nextRung('full', 60)).toBe('full');
});
test('ladder drops to low under 35, never climbs', () => {
  expect(nextRung('dpr175', 30)).toBe('low');
  expect(nextRung('low', 20)).toBe('low');
  expect(nextRung('mid', 60)).toBe('mid');
});
test('rung specs trim high step by step', () => {
  expect(rungSpec('full')).toEqual({ tier: 'high', shadow: 1024, pixelRatioCap: 2, flatTrack: false });
  expect(rungSpec('shadow512')).toEqual({ tier: 'high', shadow: 512, pixelRatioCap: 2, flatTrack: false });
  expect(rungSpec('dpr175')).toEqual({ tier: 'high', shadow: 512, pixelRatioCap: 1.75, flatTrack: false });
  expect(rungSpec('flatTrack')).toEqual({ tier: 'high', shadow: 512, pixelRatioCap: 1.75, flatTrack: true });
  expect(rungSpec('mid')).toEqual({ tier: 'mid', shadow: 512, pixelRatioCap: 1.5, flatTrack: false });
  expect(rungSpec('low').shadow).toBe(0);
  expect([rungOf('high'), rungOf('mid'), rungOf('low')]).toEqual(['full', 'mid', 'low']);
});
test('sampler averages after 3s only', () => {
  const s = createFpsSampler();
  for (let i = 0; i < 100; i++) s.add(1 / 50);
  expect(s.avg()).toBeNull();
  for (let i = 0; i < 60; i++) s.add(1 / 50);
  expect(s.avg()).toBeCloseTo(50, 0);
});
test('tier values per decision', () => {
  expect(TIERS.low).toEqual({ pixelRatioCap: 1, decor: 0.5, meteors: 4, puffs: 12, vfx: 32, trail: false, shadow: 0 });
  expect([TIERS.high.shadow, TIERS.mid.shadow]).toEqual([1024, 512]);
  expect([TIERS.high.trail, TIERS.mid.trail]).toEqual([true, true]);
  expect(TIERS.mid.pixelRatioCap).toBe(1.5);
});
test('sampler starts fresh after reset (new rung)', () => {
  const s = createFpsSampler();
  for (let i = 0; i < 200; i++) s.add(1 / 30);
  expect(s.avg()).not.toBeNull();
  s.reset();
  expect(s.avg()).toBeNull();
});
