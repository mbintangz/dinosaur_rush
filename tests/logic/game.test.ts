import { expect, test } from 'vitest';
import { createGame, progress, setPaused, stepGame, type GameEvent, type GameState } from '../../src/logic/game';
import { createPlayer, type Command, type Lane } from '../../src/logic/player';
import type { ObstacleKind } from '../../src/logic/track';

const withObs = (kind: ObstacleKind, lane: Lane = 1, z = 5): GameState => ({
  ...createGame(1),
  obstacles: [{ id: 1, lane, z, kind }],
});

const run = (s: GameState, secs: number, cmds: Command[] = []) => {
  const ev: GameEvent[] = [];
  let r = stepGame(s, 0.016, cmds);
  ev.push(...r.events);
  for (let t = 0.016; t < secs; t += 0.016) {
    r = stepGame(r.state, 0.016, []);
    ev.push(...r.events);
  }
  return { state: r.state, events: ev };
};

test('createGame builds a track for the seed', () => {
  const s = createGame(9);
  expect(s.obstacles.length).toBeGreaterThan(10);
  expect(s.status).toBe('running');
  expect(s.distance).toBe(0);
});

test('running into a block costs exactly one heart', () => {
  const r = run(withObs('block'), 1);
  expect(r.state.player.hearts).toBe(2);
  expect(r.events.filter((e) => e.type === 'hit')).toHaveLength(1);
});

test('jump clears low, duck clears high', () => {
  let s = run(withObs('low'), 0.35).state;
  s = run(s, 0.6, ['jump']).state;
  expect(s.player.hearts).toBe(3);
  let h = run(withObs('high'), 0.35).state;
  h = run(h, 0.6, ['duck']).state;
  expect(h.player.hearts).toBe(3);
});

test('not jumping into low / not ducking under high costs a heart', () => {
  expect(run(withObs('low'), 1).state.player.hearts).toBe(2);
  expect(run(withObs('high'), 1).state.player.hearts).toBe(2);
});

test('jumping does not clear a block', () => {
  let s = run(withObs('block'), 0.35).state;
  s = run(s, 0.6, ['jump']).state;
  expect(s.player.hearts).toBe(2);
});

test('changing lane avoids block', () => {
  expect(run(withObs('block'), 1, ['left']).state.player.hearts).toBe(3);
});

test('obstacles in other lanes do not hit', () => {
  expect(run(withObs('block', 0), 1).state.player.hearts).toBe(3);
});

test('stumble slows the dino and grants invulnerability', () => {
  const s: GameState = {
    ...createGame(1),
    obstacles: [
      { id: 1, lane: 1, z: 2, kind: 'block' },
      { id: 2, lane: 1, z: 4, kind: 'block' },
    ],
  };
  const r = run(s, 0.8);
  expect(r.state.player.hearts).toBe(2);
  expect(r.state.distance).toBeLessThan(0.8 * 10);
});

test('huge dt is clamped (no tunnelling)', () => {
  const r = stepGame(withObs('block'), 10, []);
  expect(r.state.distance).toBeCloseTo(0.5);
});

test('third hit -> gameover, further steps do nothing', () => {
  const s: GameState = {
    ...createGame(1),
    player: { ...createPlayer(), hearts: 1 },
    obstacles: [{ id: 1, lane: 1, z: 2, kind: 'block' }],
  };
  const r = run(s, 1);
  expect(r.state.status).toBe('gameover');
  expect(r.events.some((e) => e.type === 'gameover')).toBe(true);
  expect(stepGame(r.state, 0.016, []).state.distance).toBe(r.state.distance);
});

test('reaching stageLength finishes', () => {
  const s: GameState = { ...createGame(1), obstacles: [], distance: 899.95 };
  const r = stepGame(s, 0.016, []);
  expect(r.state.status).toBe('finished');
  expect(r.events).toEqual([{ type: 'finished' }]);
  expect(progress(r.state)).toBe(1);
});

test('custom stageLength (debug ?len=)', () => {
  const s = createGame(1, 100);
  expect(s.stageLength).toBe(100);
  expect(Math.max(...s.obstacles.map((o) => o.z))).toBeLessThanOrEqual(70);
});

test('paused game ignores steps and commands; resume continues', () => {
  const p = setPaused(createGame(1), true);
  expect(p.status).toBe('paused');
  const r = stepGame(p, 0.016, ['left']);
  expect(r.state).toBe(p);
  expect(setPaused(p, false).status).toBe('running');
});

test('setPaused does not revive a finished/gameover game', () => {
  const s: GameState = { ...createGame(1), status: 'gameover' };
  expect(setPaused(s, true).status).toBe('gameover');
  expect(setPaused(s, false).status).toBe('gameover');
});
