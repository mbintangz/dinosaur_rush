import { expect, test } from 'vitest';
import { midiToHz, notesInWindow, stepTime } from '../../src/audio/schedule';
import { DANGER, SONGS } from '../../src/audio/songs';

test('step time at 120bpm, 16ths', () => {
  expect(stepTime(120, 4)).toBeCloseTo(0.5);
});
test('window wraps the loop', () => {
  const p = [{ step: 0, len: 1, midi: 60, vel: 1 }];
  const r = notesInWindow(p, 16, 120, 1.9, 2.1);
  expect(r.map((x) => x.at)).toEqual([2]);
});
test('no double scheduling across adjacent windows', () => {
  const p = [{ step: 0, len: 1, midi: 60, vel: 1 }, { step: 8, len: 1, midi: 62, vel: 1 }];
  const a = notesInWindow(p, 16, 120, 0, 1);
  const b = notesInWindow(p, 16, 120, 1, 2);
  expect([...a, ...b].map((x) => x.at)).toEqual([0, 1]);
});
test('A4 = 440', () => {
  expect(midiToHz(69)).toBe(440);
});
test('songs: tempo per decision, 8-16 bar loops, notes inside loop', () => {
  expect(Object.fromEntries(Object.entries(SONGS).map(([k, s]) => [k, s.bpm]))).toEqual({ menu: 96, land: 120, dirt: 112, forest: 116 });
  expect(DANGER.loopSteps).toBe(16);
  for (const s of Object.values(SONGS)) {
    expect(s.loopSteps % 16).toBe(0);
    expect(s.loopSteps / 16).toBeGreaterThanOrEqual(1);
    for (const v of Object.values(s.voices)) for (const n of v) expect(n.step).toBeLessThan(s.loopSteps);
  }
  expect(SONGS.land.loopSteps / 16).toBeGreaterThanOrEqual(8);
});
