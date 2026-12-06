import { expect, test } from 'vitest';
import { evaluateRun, MISSIONS, missionProgress, type RunResult } from '../../src/logic/missions';

const run = (o: Partial<RunResult>): RunResult => ({ finished: true, dino: 'bronto', eggs: 0, rocks: 0, hits: 0, ...o });

test('perfect land run gets all 5', () => {
  expect(evaluateRun('land', run({ eggs: 40, rocks: 10 }))).toEqual([true, true, true, true, true]);
});
test('not finished → nothing, even with eggs', () => {
  expect(evaluateRun('land', run({ finished: false, eggs: 99, rocks: 99 }))).toEqual([false, false, false, false, false]);
});
test('one hit kills only noHit', () => {
  expect(evaluateRun('dirt', run({ dino: 'trex', eggs: 60, rocks: 15, hits: 1 }))).toEqual([true, true, true, false, true]);
});
test('wrong dino kills only useDino', () => {
  const r = evaluateRun('forest', run({ dino: 'bronto', eggs: 80, rocks: 12 }));
  expect(r).toEqual([true, true, true, true, false]);
});
test('labels and specials per table', () => {
  expect(MISSIONS.land.map((m) => m.label)).toEqual([
    'Tamatkan stage',
    'Kumpulkan 40 telur emas',
    'Pecahkan 10 batu',
    'Tamat tanpa tertabrak',
    'Tamat pakai Bronto',
  ]);
  expect(MISSIONS.dirt[2].label).toBe('Pecahkan 15 batu');
  expect(MISSIONS.forest[1].label).toBe('Kumpulkan 80 telur emas');
  expect(MISSIONS.forest.map((m) => m.special)).toEqual([false, false, false, true, true]);
});
test('progress strings', () => {
  expect(missionProgress(MISSIONS.land[1], run({ eggs: 23 }))).toBe('🥚 23/40');
  expect(missionProgress(MISSIONS.land[2], run({ rocks: 4 }))).toBe('🪨 4/10');
  expect(missionProgress(MISSIONS.land[3], run({ hits: 2 }))).toBe('✗');
});
