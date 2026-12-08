import { expect, test } from 'vitest';
import { DINOS } from '../../src/logic/dinos';
import { activeAttack, applyAttackCommand } from '../../src/logic/common';
import { createMap } from '../../src/logic/free/map';
import { createFreePlayer as createPlayer, steer, type FreePlayer } from '../../src/logic/free/mover';

const MAP = createMap(1, 900);
/** Maju waktu (pemain diam), dipecah per 1/60 dtk. */
const updatePlayer = (p: FreePlayer, dt: number): FreePlayer => {
  const n = Math.max(1, Math.round(dt * 60));
  for (let i = 0; i < n; i++) p = steer(p, { active: false, ax: 0 }, MAP, 1, dt / n);
  return p;
};

test('ba starts attack and cooldown; spam ignored until cooldown over', () => {
  let p = createPlayer('trex');
  p = applyAttackCommand(p, 'ba').player;
  expect(p.baT).toBe(0);
  expect(p.baCooldown).toBeCloseTo(1.0);
  p = applyAttackCommand(updatePlayer(p, 0.5), 'ba').player;
  expect(p.baT).toBeNull(); // sundul (0.35 s) selesai, cooldown sisa 0.5 s -> diabaikan
  p = updatePlayer(p, 0.51);
  p = applyAttackCommand(p, 'ba').player;
  expect(p.baT).toBe(0);
});

test('sa denied when meter not full, meter unchanged', () => {
  const p = { ...createPlayer('bronto'), meter: 99 };
  const r = applyAttackCommand(p, 'sa');
  expect(r.denied).toBe(true);
  expect(r.player.meter).toBe(99);
  expect(r.player.saT).toBeNull();
});

test('sa with full meter starts and resets meter', () => {
  const r = applyAttackCommand({ ...createPlayer('stego'), meter: 100 }, 'sa');
  expect(r.denied).toBe(false);
  expect(r.player.saT).toBe(0);
  expect(r.player.meter).toBe(0);
});

test('activeAttack prefers sa', () => {
  let p = { ...createPlayer('bronto'), meter: 100 };
  p = applyAttackCommand(applyAttackCommand(p, 'ba').player, 'sa').player;
  expect(activeAttack(p)?.kind).toBe('sa');
});

test('sa ends after its duration', () => {
  let p = applyAttackCommand({ ...createPlayer('bronto'), meter: 100 }, 'sa').player;
  p = updatePlayer(p, 1.59);
  expect(activeAttack(p)?.kind).toBe('sa');
  p = updatePlayer(p, 0.02);
  expect(activeAttack(p)).toBeNull();
});

test('bronto and stego share dash BA', () => {
  expect(DINOS.stego.ba).toEqual(DINOS.bronto.ba);
});
