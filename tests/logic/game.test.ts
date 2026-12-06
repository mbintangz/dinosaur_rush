import { expect, test } from 'vitest';
import { countdownValue, createGame, progress, setPaused, startCountdown, stepGame, type GameEvent, type GameState } from '../../src/logic/game';
import { CONFIG } from '../../src/logic/config';
import { createPlayer, type Command, type Lane } from '../../src/logic/player';
import type { ObstacleKind } from '../../src/logic/track';

const withObs = (kind: ObstacleKind, lane: Lane = 1, z = 5): GameState => ({
  ...createGame(1),
  obstacles: [{ id: 1, lane, z, kind, wave: 0 }],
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
      { id: 1, lane: 1, z: 2, kind: 'block', wave: 0 },
      { id: 2, lane: 1, z: 4, kind: 'block', wave: 0 },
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

test('third hit -> waveFailed (no gameover any more), further steps do nothing', () => {
  const s: GameState = {
    ...createGame(1),
    player: { ...createPlayer(), hearts: 1 },
    obstacles: [{ id: 1, lane: 1, z: 2, kind: 'block', wave: 0 }],
  };
  const r = run(s, 1);
  expect(r.state.status).toBe('waveFailed');
  expect(r.events.some((e) => e.type === 'waveFailed' && e.wave === 0)).toBe(true);
  expect(r.events.some((e) => e.type === 'gameover')).toBe(false);
  expect(stepGame(r.state, 0.016, []).state.distance).toBe(r.state.distance);
});

test('reaching stageLength finishes', () => {
  const s: GameState = { ...createGame(1), obstacles: [], distance: 899.95 };
  const r = stepGame(s, 0.016, []);
  expect(r.state.status).toBe('finished');
  expect(r.events.filter((e) => e.type === 'finished')).toHaveLength(1);
  expect(progress(r.state)).toBe(1);
});

test('custom stageLength (debug ?len=)', () => {
  const s = createGame(1, 100);
  expect(s.stageLength).toBe(100);
  expect(Math.max(...s.obstacles.map((o) => o.z))).toBeLessThanOrEqual(70);
});

test('paused game ignores steps and commands; resume goes through countdown', () => {
  const p = setPaused(createGame(1), true);
  expect(p.status).toBe('paused');
  const r = stepGame(p, 0.016, ['left']);
  expect(r.state).toBe(p);
  expect(setPaused(p, false).status).toBe('countdown');
});

test('countdown 3-2-1 freezes the game, ignores input, then runs', () => {
  let s = startCountdown(createGame(1));
  expect(countdownValue(s)).toBe(3);
  const step = (secs: number, cmds: Command[] = []) => {
    for (let t = 0; t < secs - 1e-9; t += 0.01) s = stepGame(s, 0.01, cmds).state;
  };
  step(0.79, ['left', 'jump']);
  expect(countdownValue(s)).toBe(3);
  step(0.02);
  expect(countdownValue(s)).toBe(2);
  step(0.8);
  expect(countdownValue(s)).toBe(1);
  expect(s.distance).toBe(0);
  expect(s.player.lane).toBe(1);
  expect(s.player.jumpT).toBeNull();
  step(0.8);
  expect(s.status).toBe('running');
  expect(countdownValue(s)).toBeNull();
  expect(CONFIG.countdownStep * CONFIG.countdownSteps).toBeCloseTo(2.4);
});

test('pausing during countdown, then resuming restarts the countdown', () => {
  let s = stepGame(startCountdown(createGame(1)), 0.05, []).state;
  s = setPaused(s, true);
  expect(s.status).toBe('paused');
  s = setPaused(s, false);
  expect(countdownValue(s)).toBe(3);
});

/** Sapu waktu tekan: berapa detik lebar jendela di mana tekan sekali = aman. */
function safeWindowSecs(kind: ObstacleKind, cmd: Command): number {
  const z = 20;
  const leadStep = 0.05; // unit
  let safe = 0;
  for (let lead = 0; lead <= 12; lead += leadStep) {
    let s: GameState = { ...createGame(1), obstacles: [{ id: 1, lane: 1, z, kind, wave: 0 }], distance: z - lead };
    s = stepGame(s, 0.005, [cmd]).state;
    for (let t = 0; t < 1.5; t += 0.005) s = stepGame(s, 0.005, []).state;
    if (s.player.hearts === 3) safe++;
  }
  return (safe * leadStep) / CONFIG.runSpeed;
}

test('jump window over a log is at least 0.45 s', () => {
  expect(safeWindowSecs('low', 'jump')).toBeGreaterThanOrEqual(0.45);
});

test('duck window under a vine is at least 0.45 s', () => {
  expect(safeWindowSecs('high', 'duck')).toBeGreaterThanOrEqual(0.45);
});

test('startCountdown does not revive a finished/gameover game', () => {
  expect(startCountdown({ ...createGame(1), status: 'finished' }).status).toBe('finished');
});

test('setPaused does not revive a finished/gameover game', () => {
  const s: GameState = { ...createGame(1), status: 'gameover' };
  expect(setPaused(s, true).status).toBe('gameover');
  expect(setPaused(s, false).status).toBe('gameover');
});
