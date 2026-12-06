import { expect, test } from 'vitest';
import type { DinoId } from '../../src/logic/dinos';
import { createGame, stepGame, type GameEvent, type GameState } from '../../src/logic/game';
import { createPlayer, type Command, type Lane } from '../../src/logic/player';
import type { Obstacle, ObstacleKind } from '../../src/logic/track';

type Obs = { id: number; lane: Lane; z: number; kind: ObstacleKind };
const game = (dino: DinoId, obstacles: Obs[], meter = 0): GameState => {
  const g = createGame(1, 900, dino);
  return { ...g, obstacles: obstacles as Obstacle[], player: { ...g.player, meter } };
};
const runFor = (s: GameState, secs: number, cmds: Command[] = []) => {
  const ev: GameEvent[] = [];
  let r = stepGame(s, 0.016, cmds);
  ev.push(...r.events);
  for (let t = 0.016; t < secs; t += 0.016) {
    r = stepGame(r.state, 0.016, []);
    ev.push(...r.events);
  }
  return { state: r.state, events: ev };
};

test('trex headbutt breaks rock 2 units ahead, +20 meter, no hit', () => {
  const r = stepGame(game('trex', [{ id: 1, lane: 1, z: 2, kind: 'rock' }]), 0.016, ['ba']);
  expect(r.events.some((e) => e.type === 'break' && e.obstacleId === 1)).toBe(true);
  expect(r.events.some((e) => e.type === 'baStart')).toBe(true);
  expect(r.state.player.meter).toBe(20);
  expect(runFor(r.state, 0.5).state.player.hearts).toBe(3);
});

test('headbutt stays active 0.35 s: rock entering 5 u reach later is broken', () => {
  const r = runFor(game('trex', [{ id: 1, lane: 1, z: 7.5, kind: 'rock' }]), 0.34, ['ba']);
  expect(r.state.brokenIds.has(1)).toBe(true);
});

test('headbutt ignores rocks closer than 0.5 u and past 5 u reach after it ends', () => {
  expect(runFor(game('trex', [{ id: 1, lane: 1, z: 0.3, kind: 'rock' }]), 0.05, ['ba']).state.brokenIds.has(1)).toBe(false);
  expect(runFor(game('trex', [{ id: 1, lane: 1, z: 9, kind: 'rock' }]), 0.5, ['ba']).state.brokenIds.has(1)).toBe(false);
});

test('headbutt effective tap window ≥ 0.7 s at speed 10 (QA S2–5 M2)', () => {
  // geser waktu tap tiap 0.01 dtk; hitung rentang tap yang mecahin batu di z=10
  let ok = 0;
  for (let t = 0; t < 1.2; t += 0.01) {
    let s = game('trex', [{ id: 1, lane: 1, z: 10, kind: 'rock' }]);
    s = { ...s, distance: t * 10 };
    const r = runFor(s, 0.4, ['ba']);
    if (r.state.brokenIds.has(1)) ok++;
  }
  expect(ok * 0.01).toBeGreaterThanOrEqual(0.7);
});

test('ba cannot break block', () => {
  const r = runFor(game('trex', [{ id: 1, lane: 1, z: 2, kind: 'block' }]), 0.5, ['ba']);
  expect(r.state.player.hearts).toBe(2);
});

test('bronto dash breaks rock on contact and moves 1.6x', () => {
  const r = runFor(game('bronto', [{ id: 1, lane: 1, z: 4, kind: 'rock' }]), 0.4, ['ba']);
  expect(r.state.brokenIds.has(1)).toBe(true);
  expect(r.state.distance).toBeCloseTo(0.4 * 16, 0);
  expect(r.state.player.hearts).toBe(3);
});

test('hit during dash cancels dash', () => {
  const r = runFor(game('bronto', [{ id: 1, lane: 1, z: 2, kind: 'block' }]), 0.3, ['ba']);
  expect(r.state.player.hearts).toBe(2);
  expect(r.state.player.baT).toBeNull();
});

test('bronto roll smashes block/low/high, invulnerable', () => {
  const obs: Obs[] = [
    { id: 1, lane: 1, z: 3, kind: 'block' },
    { id: 2, lane: 1, z: 8, kind: 'low' },
    { id: 3, lane: 1, z: 13, kind: 'high' },
  ];
  const r = runFor(game('bronto', obs, 100), 1.5, ['sa']);
  expect(r.state.player.hearts).toBe(3);
  expect([...r.state.brokenIds].sort()).toEqual([1, 2, 3]);
  expect(r.state.player.meter).toBe(0);
  expect(r.events.some((e) => e.type === 'saStart')).toBe(true);
});

test('trex bite x2 breaks two obstacles in reach at the two strikes', () => {
  const r = runFor(game('trex', [{ id: 1, lane: 1, z: 3, kind: 'block' }, { id: 2, lane: 1, z: 7.5, kind: 'high' }], 100), 0.5, ['sa']);
  expect(r.state.brokenIds.has(1)).toBe(true);
  expect(r.state.brokenIds.has(2)).toBe(true);
});

test('stego spin hits adjacent lanes; edge lane safe', () => {
  const mid = runFor(game('stego', ([0, 1, 2] as Lane[]).map((l) => ({ id: l + 1, lane: l, z: 2, kind: 'block' as const })), 100), 0.3, ['sa']);
  expect(mid.state.brokenIds.size).toBe(3);
  const edgeBase = game('stego', [{ id: 1, lane: 1, z: 2, kind: 'block' }, { id: 2, lane: 2, z: 2, kind: 'block' }], 100);
  const edge = runFor({ ...edgeBase, player: { ...createPlayer('stego'), lane: 0, meter: 100 } }, 0.3, ['sa']);
  expect(edge.state.brokenIds.has(1)).toBe(true);
  expect(edge.state.brokenIds.has(2)).toBe(false);
});

test('sa denied event when meter < 100', () => {
  const r = stepGame(game('trex', [], 50), 0.016, ['sa']);
  expect(r.events.some((e) => e.type === 'saDenied')).toBe(true);
  expect(r.state.player.meter).toBe(50);
});

test('passing cleanly gives +4 once; broken obstacle not counted as passed', () => {
  const r = runFor(game('bronto', [{ id: 1, lane: 0, z: 2, kind: 'block' }]), 0.5);
  expect(r.state.player.meter).toBe(4);
  const b = runFor(game('trex', [{ id: 1, lane: 1, z: 2, kind: 'rock' }]), 0.5, ['ba']);
  expect(b.state.player.meter).toBe(20);
});

test('obstacle that hit you gives no pass bonus', () => {
  const r = runFor(game('bronto', [{ id: 1, lane: 1, z: 2, kind: 'block' }]), 1);
  expect(r.state.player.meter).toBe(0);
});

test('broken obstacle never collides afterwards', () => {
  const s = game('trex', [{ id: 1, lane: 1, z: 2, kind: 'rock' }]);
  const r = runFor(s, 1, ['ba']);
  expect(r.events.filter((e) => e.type === 'break')).toHaveLength(1);
  expect(r.state.player.hearts).toBe(3);
});

test('meter caps at 100', () => {
  const r = stepGame(game('trex', [{ id: 1, lane: 1, z: 2, kind: 'rock' }], 95), 0.016, ['ba']);
  expect(r.state.player.meter).toBe(100);
});

test('commands during countdown are ignored (no attack starts)', () => {
  const s: GameState = { ...game('trex', [], 100), status: 'countdown', countdownT: 1 };
  const r = stepGame(s, 0.016, ['sa', 'ba']);
  expect(r.state.player.saT).toBeNull();
  expect(r.state.player.baT).toBeNull();
});
