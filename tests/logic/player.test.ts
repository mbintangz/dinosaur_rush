import { expect, test } from 'vitest';
import { applyCommand, createPlayer, isDucking, playerHeight, updatePlayer, type PlayerState } from '../../src/logic/player';

test('starts in middle lane with 3 hearts', () => {
  const p = createPlayer();
  expect(p.lane).toBe(1);
  expect(p.hearts).toBe(3);
});

test('left/right clamp at edges', () => {
  let p = createPlayer();
  p = applyCommand(applyCommand(applyCommand(p, 'left'), 'left'), 'left');
  expect(p.lane).toBe(0);
  p = applyCommand(applyCommand(applyCommand(p, 'right'), 'right'), 'right');
  expect(p.lane).toBe(2);
});

test('jump arcs and lands after jumpDuration', () => {
  let p = applyCommand(createPlayer(), 'jump');
  p = updatePlayer(p, 0.375);
  expect(playerHeight(p)).toBeCloseTo(1.6, 1);
  p = updatePlayer(p, 0.38);
  expect(playerHeight(p)).toBe(0);
  expect(p.jumpT).toBeNull();
});

test('no double jump while airborne', () => {
  let p = updatePlayer(applyCommand(createPlayer(), 'jump'), 0.2);
  const t = p.jumpT;
  p = applyCommand(p, 'jump');
  expect(p.jumpT).toBe(t);
});

test('lane change allowed mid-jump keeps arc', () => {
  let p = updatePlayer(applyCommand(createPlayer(), 'jump'), 0.2);
  p = applyCommand(p, 'left');
  expect(p.lane).toBe(0);
  expect(p.jumpT).toBeCloseTo(0.2);
});

test('duck lasts duckDuration; duck while airborne cancels jump (fast-fall)', () => {
  let p = applyCommand(createPlayer(), 'duck');
  expect(isDucking(p)).toBe(true);
  p = updatePlayer(p, 0.79);
  expect(isDucking(p)).toBe(true);
  p = updatePlayer(p, 0.02);
  expect(isDucking(p)).toBe(false);
  p = applyCommand(updatePlayer(applyCommand(createPlayer(), 'jump'), 0.2), 'duck');
  expect(p.jumpT).toBeNull();
  expect(isDucking(p)).toBe(true);
});

test('jump while ducking cancels duck', () => {
  let p = applyCommand(createPlayer(), 'duck');
  p = applyCommand(p, 'jump');
  expect(isDucking(p)).toBe(false);
  expect(p.jumpT).toBe(0);
});

test('stumble timer counts down and clears', () => {
  let p: PlayerState = { ...createPlayer(), stumbleT: 0 };
  p = updatePlayer(p, 0.5);
  expect(p.stumbleT).toBeCloseTo(0.5);
  p = updatePlayer(p, 0.6);
  expect(p.stumbleT).toBeNull();
});

test('applyCommand routes ba/sa to attacks', () => {
  const p = createPlayer();
  expect(applyCommand(p, 'ba').baT).toBe(0);
  expect(applyCommand(p, 'sa')).toEqual(p); // meter kosong
});
