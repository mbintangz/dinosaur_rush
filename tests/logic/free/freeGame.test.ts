import { describe, expect, it } from 'vitest';
import type { FreeObstacle } from '../../../src/logic/free/collide';
import {
  createFreeGame,
  pauseFree,
  resumeFree,
  retryFreeWave,
  stepFree,
  type FreeGame,
  type FreeInput,
} from '../../../src/logic/free/freeGame';
import { perfectInput, runFreeBot, straightInput } from './freeBot';

const RUN: FreeInput = { active: true, ax: 0, actions: [] };
const DT = 1 / 60;
const empty = (s: FreeGame, obstacles: FreeObstacle[] = []): FreeGame => ({ ...s, obstacles, eggs: [] });
const step = (s: FreeGame, inp: FreeInput = RUN, dt = DT) => stepFree(s, inp, dt);
const ob = (o: Partial<FreeObstacle>): FreeObstacle => ({ id: 1, x: 0, z: 5, hw: 0.9, hd: 0.9, kind: 'rock', wave: 0, ...o });

describe('stepFree', () => {
  it('z ≥ length → finished', () => {
    let s = empty(createFreeGame(1, 'bronto', 'land', 60));
    const types: string[] = [];
    for (let i = 0; i < 60 * 10 && s.status === 'running'; i++) {
      const r = step(s);
      s = r.state;
      types.push(...r.events.map((e) => e.type));
    }
    expect(s.status).toBe('finished');
    expect(types).toContain('finished');
  });

  it('timeLeft habis → timeUp dan berhenti', () => {
    let s = { ...empty(createFreeGame(1, 'bronto', 'land')), timeLeft: 0.05 };
    let r = step(s, RUN, 0.1);
    expect(r.state.status).toBe('timeUp');
    expect(r.events.map((e) => e.type)).toEqual(['timeUp']);
    s = r.state;
    r = step(s);
    expect(r.state).toBe(s);
  });

  it('timer nggak jalan saat paused/countdown', () => {
    const s0 = empty(createFreeGame(1, 'bronto', 'land'));
    let s = pauseFree(s0);
    s = step(s, RUN, 0.2).state;
    expect(s.timeLeft).toBe(s0.timeLeft);
    s = resumeFree(s);
    expect(s.status).toBe('countdown');
    s = step(s, RUN, 0.04).state;
    expect(s.timeLeft).toBe(s0.timeLeft);
  });

  it('nyawa habis → waveFailed; retry balik ke snapshot, nyawa penuh', () => {
    let s = empty(createFreeGame(1, 'bronto', 'land'), [ob({ z: 3 })]);
    s = { ...s, player: { ...s.player, hearts: 1, speed: 10, coastT: 0 } };
    let failed = false;
    for (let i = 0; i < 60 && !failed; i++) {
      const r = step(s);
      s = r.state;
      failed = r.events.some((e) => e.type === 'waveFailed');
    }
    expect(s.status).toBe('waveFailed');
    s = retryFreeWave(s);
    expect(s.status).toBe('countdown');
    expect(s.player.hearts).toBe(3);
    expect(s.player.z).toBe(0);
  });

  it('rintangan yang sama cuma kena sekali', () => {
    let s = empty(createFreeGame(1, 'bronto', 'land'), [ob({ z: 3 })]);
    let hits = 0;
    for (let i = 0; i < 120; i++) {
      const r = step(s);
      s = r.state;
      hits += r.events.filter((e) => e.type === 'hit').length;
    }
    expect(hits).toBe(1);
    expect(s.player.hearts).toBe(2);
  });

  it('BA pecahin rock di depan, bukan di belakang', () => {
    const base = empty(createFreeGame(1, 'trex', 'land'), [ob({ id: 1, z: 13 }), ob({ id: 2, z: 7 })]);
    const s = { ...base, player: { ...base.player, z: 10, speed: 0 } };
    const r = step(s, { active: false, ax: 0, actions: ['ba'] });
    const broken = r.events.filter((e) => e.type === 'break').map((e) => e.obstacleId);
    expect(broken).toEqual([1]);
    expect(r.state.runStats.rocks).toBe(1);
  });

  it('substep: frame 0.2 dtk di speed 15 nggak tembus log', () => {
    const base = empty(createFreeGame(1, 'bronto', 'land'), [ob({ z: 3.5, kind: 'low', hw: 2.5, hd: 0.4 })]);
    const s = { ...base, wave: 2 as const, player: { ...base.player, speed: 15, coastT: 0 } };
    const r = step(s, RUN, 0.2);
    expect(r.events.some((e) => e.type === 'hit')).toBe(true);
  });

  it('wave dihitung dari z terjauh, waveStart sekali', () => {
    let s = empty(createFreeGame(1, 'bronto', 'land', 90));
    const waves: number[] = [];
    for (let i = 0; i < 60 * 12 && s.status === 'running'; i++) {
      const r = step(s);
      s = r.state;
      for (const e of r.events) if (e.type === 'waveStart') waves.push(e.wave!);
    }
    expect(waves).toEqual([0, 1, 2]);
  });
});

describe('bot', () => {
  it('bot sempurna finish 3 stage, seed 1..30, 0 hit, dalam timeLimit', () => {
    for (const stage of ['land', 'dirt', 'forest'] as const) {
      for (let seed = 1; seed <= 30; seed++) {
        const r = runFreeBot(seed, stage, perfectInput);
        expect(`${stage}/${seed}:${r.state.status}:${r.hits}`).toBe(`${stage}/${seed}:finished:0`);
        expect(r.time).toBeLessThanOrEqual(r.state.timeLimit);
      }
    }
  }, 60_000);

  it('bot lurus kena ≥ 1 hit di ≥ 90% seed', () => {
    let hit = 0;
    for (let seed = 1; seed <= 30; seed++) if (runFreeBot(seed, 'land', straightInput).hits > 0) hit++;
    expect(hit / 30).toBeGreaterThanOrEqual(0.9);
  });
});
