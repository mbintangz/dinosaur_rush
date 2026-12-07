import { expect, test } from 'vitest';
import { evaluateRun, MISSIONS, missionProgress, type RunResult } from '../../src/logic/missions';

const run = (o: Partial<RunResult>): RunResult => ({ finished: true, dino: 'bronto', eggs: 0, rocks: 0, hits: 0, timeLeft: 0, ...o });

test('perfect land run gets all 5', () => {
  expect(evaluateRun('land', run({ eggs: 70, rocks: 10, timeLeft: 20 }))).toEqual([true, true, true, true, true]);
});
test('not finished → nothing, even with eggs', () => {
  expect(evaluateRun('land', run({ finished: false, eggs: 99, rocks: 99 }))).toEqual([false, false, false, false, false]);
});
test('one hit kills only noHit', () => {
  expect(evaluateRun('dirt', run({ dino: 'trex', eggs: 100, rocks: 15, hits: 1, timeLeft: 30 }))).toEqual([true, true, true, false, true]);
});
test('fast: sisa waktu ≥ target dan harus tamat', () => {
  expect(evaluateRun('forest', run({ eggs: 130, rocks: 12, timeLeft: 29.9 }))).toEqual([true, true, true, true, false]);
  expect(evaluateRun('forest', run({ eggs: 130, rocks: 12, timeLeft: 30 }))[4]).toBe(true);
  expect(evaluateRun('forest', run({ finished: false, timeLeft: 99 }))[4]).toBe(false);
});
test('labels and specials per table', () => {
  expect(MISSIONS.land.map((m) => m.label)).toEqual([
    'Tamatkan stage',
    'Kumpulkan 70 telur emas',
    'Pecahkan 10 batu',
    'Tamat tanpa tertabrak',
    'Tamat dengan sisa waktu ≥ 20 dtk',
  ]);
  expect(MISSIONS.dirt[2].label).toBe('Pecahkan 15 batu');
  expect(MISSIONS.forest[1].label).toBe('Kumpulkan 130 telur emas');
  expect(MISSIONS.forest.map((m) => m.special)).toEqual([false, false, false, true, true]);
});
test('progress strings', () => {
  expect(missionProgress(MISSIONS.land[1], run({ eggs: 23 }))).toBe('🥚 23/70');
  expect(missionProgress(MISSIONS.land[2], run({ rocks: 4 }))).toBe('🪨 4/10');
  expect(missionProgress(MISSIONS.land[3], run({ hits: 2 }))).toBe('🛡️ ✗');
});
