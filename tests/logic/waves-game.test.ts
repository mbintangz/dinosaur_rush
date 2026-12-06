import { expect, test } from 'vitest';
import { CHASER, stepChaser } from '../../src/logic/chaser';
import { createGame, retryWave, setPaused, stepGame, type GameEvent, type GameState } from '../../src/logic/game';
import type { Obstacle } from '../../src/logic/track';

const runTo = (s: GameState, until: (s: GameState) => boolean, maxSteps = 20000) => {
  const ev: GameEvent[] = [];
  for (let i = 0; i < maxSteps && !until(s); i++) {
    const r = stepGame(s, 0.05, []);
    ev.push(...r.events);
    s = r.state;
  }
  return { state: s, events: ev };
};

test('emits waveStart 0,1,2 once each over a full clean run', () => {
  const r = runTo({ ...createGame(1), obstacles: [] }, (s) => s.status === 'finished');
  expect(r.events.filter((e) => e.type === 'waveStart').map((e) => e.wave)).toEqual([0, 1, 2]);
});

test('hearts 0 in wave 2 -> waveFailed; retry restores wave-2 start', () => {
  const before: Obstacle = { id: 1, lane: 0, z: 200, kind: 'rock', wave: 0 };
  const after: Obstacle = { id: 2, lane: 0, z: 305, kind: 'rock', wave: 1 };
  const block: Obstacle = { id: 3, lane: 1, z: 311, kind: 'block', wave: 1 };
  let s: GameState = { ...createGame(1), obstacles: [before, after, block], brokenIds: new Set([1]), passedCount: 1 };
  s = { ...s, player: { ...s.player, meter: 40 } };
  // jalan sampai lewat batas wave 2 (snapshot diambil), lalu "pecahin" rintangan setelahnya
  s = runTo({ ...s, distance: 295 }, (x) => x.distance >= 302).state;
  expect(s.wave).toBe(1);
  expect(s.waveSnapshot.distance).toBe(300);
  s = { ...s, brokenIds: new Set([1, 2]), player: { ...s.player, hearts: 1 } };
  const r = runTo(s, (x) => x.status !== 'running');
  expect(r.state.status).toBe('waveFailed');
  expect(r.events.some((e) => e.type === 'waveFailed' && e.wave === 1)).toBe(true);
  const t = retryWave(r.state);
  expect(t.distance).toBe(300);
  expect(t.player.hearts).toBe(3);
  expect(t.player.meter).toBe(40);
  expect(t.brokenIds.has(2)).toBe(false);
  expect(t.brokenIds.has(1)).toBe(true);
  expect(t.hitIds.has(3)).toBe(false);
  expect(t.status).toBe('countdown');
});

test('retryWave is a no-op when not waveFailed', () => {
  const s = createGame(1);
  expect(retryWave(s)).toBe(s);
});

test('retry shows the same obstacles (deterministic track)', () => {
  expect(createGame(5).obstacles).toEqual(createGame(5).obstacles);
});

// --- chaser ---
test('cloud creeps 0.06 per unit travelled (0.6 u/s at speed 10)', () => {
  expect(stepChaser(12, 10, 1).gap).toBeCloseTo(11.4);
});
test('stumble speed closes 5 + creep per second', () => {
  expect(stepChaser(12, 5, 1).gap).toBeCloseTo(12 - 5 - 0.3);
});
test('bonus recovers gap, capped at max', () => {
  expect(stepChaser(10, 10, 0.05, CHASER.rockBonus).gap).toBeCloseTo(11.97);
  expect(stepChaser(11.9, 16, 1, 2).gap).toBe(12);
});
test('caught resets to 8', () => {
  expect(stepChaser(1, 5, 1)).toEqual({ gap: 8, caught: true });
});

test('chaser inactive before wave 3, starts at 12 in wave 3', () => {
  const a = runTo({ ...createGame(1), obstacles: [] }, (s) => s.distance >= 590);
  expect(a.state.chaserGap).toBeNull();
  const b = runTo(a.state, (s) => s.distance >= 610);
  // mulai di 12 lalu langsung maju pelan (tanpa rintangan = nggak ada pemulihan)
  expect(b.state.chaserGap).toBeGreaterThan(CHASER.startGap - 1);
  expect(b.state.chaserGap).toBeLessThan(CHASER.startGap);
});

test('hit + caught in same step costs one heart', () => {
  const block: Obstacle = { id: 1, lane: 1, z: 700.5, kind: 'block', wave: 2 };
  const base = createGame(1);
  const s: GameState = { ...base, obstacles: [block], distance: 700, wave: 2, announcedWave: 2, chaserGap: 0.01, player: { ...base.player, stumbleT: null } };
  // gap 0 -> awan nyusul di step yang sama dengan tabrakan
  const r = stepGame({ ...s, chaserGap: 0 }, 0.05, []);
  expect(r.events.some((e) => e.type === 'caught')).toBe(true);
  const hits = r.events.filter((e) => e.type === 'hit').length;
  expect(hits).toBe(1);
  expect(r.state.player.hearts).toBe(2);
});

test('caught alone costs a heart and resets the gap', () => {
  const base = createGame(1);
  const s: GameState = { ...base, obstacles: [], distance: 700, wave: 2, announcedWave: 2, chaserGap: 0.1, player: { ...base.player, stumbleT: 0 } };
  // kesandung = kebal rintangan, tapi awan tetap ngurangin nyawa (QA S2–5 M1)
  const r = stepGame(s, 0.05, []);
  expect(r.events.some((e) => e.type === 'caught')).toBe(true);
  expect(r.state.player.hearts).toBe(2);
  expect(r.state.chaserGap).toBe(CHASER.resetGap);
  const s2: GameState = { ...s, player: { ...base.player }, chaserGap: 0 };
  const r2 = stepGame(s2, 0.0001, []);
  expect(r2.state.player.hearts).toBe(2);
});

test('gap frozen while paused/countdown', () => {
  const base = createGame(1);
  const s: GameState = { ...base, distance: 700, wave: 2, announcedWave: 2, chaserGap: 6 };
  expect(stepGame(setPaused(s, true), 0.05, []).state.chaserGap).toBe(6);
  expect(stepGame({ ...s, status: 'countdown', countdownT: 2 }, 0.05, []).state.chaserGap).toBe(6);
});
