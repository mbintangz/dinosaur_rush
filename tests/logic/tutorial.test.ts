import { expect, test } from 'vitest';
import { createGame, stepGame, type GameEvent, type GameState } from '../../src/logic/game';
import type { Command } from '../../src/logic/player';
import { TUTORIAL, TUTORIAL_STEPS, tutorialTrack } from '../../src/logic/tutorial';

const tut = () => createGame(1, undefined, 'bronto', 'tutorial');

function run(s: GameState, seconds: number, cmd: (s: GameState, ev: GameEvent[]) => Command[] = () => []) {
  const events: GameEvent[] = [];
  let last: GameEvent[] = [];
  for (let i = 0; i < seconds / 0.05; i++) {
    const r = stepGame(s, 0.05, cmd(s, last));
    last = r.events;
    events.push(...r.events);
    s = r.state;
  }
  return { state: s, events };
}

test('tutorial track: step k at z = 40 + 25k, length = last + 40, no waves', () => {
  const t = tutorialTrack();
  expect(t.stepZ).toEqual([40, 65, 90, 115, 140, 165]);
  expect(t.length).toBe(205);
  const g = tut();
  expect(g.stageId).toBe('tutorial');
  expect(g.stageLength).toBe(205);
  expect(g.obstacles.every((o) => o.wave === 0)).toBe(true);
  expect(TUTORIAL_STEPS.map((s) => s.id)).toEqual(['lane', 'jump', 'duck', 'ba', 'sa', 'chaser']);
});

test('slows to 0.25 near the first step and waits forever without input', () => {
  const r = run(tut(), 60);
  const s = r.state;
  expect(s.tutorial?.step).toBe(0);
  expect(s.tutorial?.timeScale).toBe(TUTORIAL.slowScale);
  expect(s.player.hearts).toBe(3);
  expect(s.status).toBe('running');
  expect(s.distance).toBeCloseTo(40 - TUTORIAL.holdAhead);
  expect(r.events.filter((e) => e.type === 'tutorialPrompt')).toHaveLength(1);
  expect(r.events.some((e) => e.type === 'hit')).toBe(false);
});

test('wrong input does not advance; right input does', () => {
  let s = run(tut(), 10).state; // sampai ditahan di step 0
  let r = stepGame(s, 0.05, ['jump']);
  expect(r.state.tutorial?.step).toBe(0);
  expect(r.state.tutorial?.satisfied).toBe(false);
  expect(r.events.some((e) => e.type === 'tutorialStepDone')).toBe(false);
  s = run(r.state, 1).state;
  r = stepGame(s, 0.05, ['left']);
  expect(r.events).toContainEqual({ type: 'tutorialStepDone', step: 0 });
  expect(r.state.tutorial?.timeScale).toBe(1);
  expect(run(r.state, 1).state.tutorial?.step).toBe(1);
});

test('hits never cost hearts in tutorial', () => {
  const g = tut();
  const s: GameState = { ...g, distance: 30, tutorial: { ...g.tutorial!, prompted: true, satisfied: true, timeScale: 1 } };
  const r = run(s, 2);
  expect(r.events.some((e) => e.type === 'hit')).toBe(true);
  expect(r.state.player.hearts).toBe(3);
});

/** Kirim input yang diharapkan begitu prompt muncul. */
const answer = (_s: GameState, ev: GameEvent[]): Command[] => {
  const p = ev.find((e) => e.type === 'tutorialPrompt');
  const exp = p ? TUTORIAL_STEPS[p.step!].expects : null;
  return exp ? [exp[0]] : [];
};

test('sa step sets meter to 100 so hold works', () => {
  let meterAtPrompt = -1;
  run(tut(), 60, (s, ev) => {
    if (ev.some((e) => e.type === 'tutorialPrompt' && e.step === 4)) meterAtPrompt = s.player.meter;
    return answer(s, ev);
  });
  expect(meterAtPrompt).toBe(100);
});

test('completing all steps finishes and emits tutorialDone, no hearts lost, no waves/chaser hits', () => {
  const r = run(tut(), 60, answer);
  expect(r.state.status).toBe('finished');
  expect(r.state.tutorial?.done).toBe(true);
  expect(r.events.some((e) => e.type === 'tutorialDone')).toBe(true);
  expect(r.events.filter((e) => e.type === 'tutorialStepDone').map((e) => e.step)).toEqual([0, 1, 2, 3, 4, 5]);
  expect(r.events.some((e) => e.type === 'waveStart' || e.type === 'caught')).toBe(false);
  expect(r.events.some((e) => e.type === 'hit')).toBe(false); // jawaban benar = lolos semua rintangan
  expect(r.state.player.hearts).toBe(3);
  expect(r.state.chaserGap).toBeNull();
});

test('chaser step shows the dust cloud then completes by itself after 3 s', () => {
  let shown = false;
  run(tut(), 60, (s, ev) => {
    if (s.tutorial?.step === 5 && s.chaserGap !== null) shown = true;
    return answer(s, ev);
  });
  expect(shown).toBe(true);
});

test('early right answer (jump right at the prompt) is held and fired at the hold point', () => {
  let s = run(tut(), 4.5, answer).state;
  expect(s.tutorial?.step).toBe(1);
  expect(s.tutorial?.prompted).toBe(false);
  expect(s.tutorial?.step).toBe(1);
  const r = run(s, 60, (_st, ev) => (ev.some((e) => e.type === 'tutorialPrompt' && e.step === 1) ? ['jump'] : []));
  s = r.state;
  expect(s.tutorial?.step).toBe(2);
  expect(r.events.some((e) => e.type === 'hit')).toBe(false);
});

test('L1: already in a side lane at the lane prompt → step passes at once; swipe back into the rock is ignored', () => {
  let s = stepGame(tut(), 0.05, ['right']).state; // geser duluan sebelum prompt
  expect(s.player.lane).toBe(2);
  let passed = false;
  for (let i = 0; i < 400 && !passed; i++) {
    const r = stepGame(s, 0.05, []);
    passed = r.events.some((e) => e.type === 'tutorialStepDone' && e.step === 0);
    s = r.state;
  }
  expect(passed).toBe(true);
  expect(s.distance).toBeLessThan(40);
  // geser kiri balik ke lajur tengah (ada batu) sebelum rintangan lewat → diabaikan
  const back = stepGame(s, 0.05, ['left']);
  expect(back.state.player.lane).toBe(2);
  const rest = run(back.state, 3);
  expect(rest.events.some((e) => e.type === 'hit')).toBe(false);
  expect(rest.state.tutorial?.step).toBeGreaterThanOrEqual(1);
});
