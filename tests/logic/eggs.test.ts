import { expect, test } from 'vitest';
import { createGame, retryWave, stepGame, type GameEvent, type GameState } from '../../src/logic/game';
import { STAGES } from '../../src/logic/stages';
import { EGG_SPACING, EGG_TRAIL, generateEggs, generateTrack, type Egg, type Obstacle } from '../../src/logic/track';

function trails(eggs: readonly Egg[]): Egg[][] {
  // id berurutan per barisan (5 id berturut-turut = satu barisan)
  const byId = [...eggs].sort((a, b) => a.id - b.id);
  const out: Egg[][] = [];
  for (let i = 0; i < byId.length; i += EGG_TRAIL) out.push(byId.slice(i, i + EGG_TRAIL));
  return out;
}

test('egg count matches stage and trails of 5 spaced 2u', () => {
  for (const id of ['land', 'dirt', 'forest'] as const) {
    const def = STAGES[id];
    const e = generateEggs(1, generateTrack(1, def.length, def), def.length, def.eggCount);
    expect(e).toHaveLength(def.eggCount);
    const ts = trails(e);
    for (const [k, t] of ts.entries()) {
      expect(t).toHaveLength(k === ts.length - 1 ? def.eggCount - EGG_TRAIL * k : EGG_TRAIL);
      for (let i = 1; i < t.length; i++) {
        expect(t[i].lane).toBe(t[0].lane);
        expect(t[i].z - t[i - 1].z).toBeCloseTo(EGG_SPACING);
      }
    }
  }
  expect(STAGES.land.eggCount).toBe(64);
  expect(STAGES.dirt.eggCount).toBe(96);
  expect(STAGES.forest.eggCount).toBe(128);
});

test('no egg within 1.5u of an obstacle in the same lane (500 seeds, forest = densest)', () => {
  const bad: string[] = [];
  for (let seed = 1; seed <= 500; seed++) {
    const def = STAGES.forest;
    const obs = generateTrack(seed, def.length, def);
    const eggs = generateEggs(seed, obs, def.length, def.eggCount);
    if (eggs.length !== def.eggCount) bad.push(`seed ${seed}: ${eggs.length} eggs`);
    for (const e of eggs)
      for (const o of obs) if (o.lane === e.lane && Math.abs(o.z - e.z) < 1.5) bad.push(`seed ${seed}: egg ${e.id} near obstacle ${o.id}`);
    for (let i = 1; i < eggs.length; i++) if (eggs[i].z < eggs[i - 1].z) bad.push(`seed ${seed}: unsorted`);
  }
  expect(bad).toEqual([]);
});

const run = (s: GameState, secs: number) => {
  const events: GameEvent[] = [];
  for (let i = 0; i < secs / 0.05; i++) {
    const r = stepGame(s, 0.05, []);
    events.push(...r.events);
    s = r.state;
  }
  return { state: s, events };
};

test('collect when same lane |dz|<0.8, even while airborne', () => {
  const g = createGame(1);
  let s: GameState = { ...g, obstacles: [], eggs: [{ id: 1, lane: 1, z: 3 }, { id: 2, lane: 0, z: 3 }] };
  s = stepGame(s, 0.01, ['jump']).state;
  const r = run(s, 0.5);
  expect([...r.state.collected]).toEqual([1]);
  expect(r.state.runStats.eggs).toBe(1);
  expect(r.events.filter((e) => e.type === 'egg')).toEqual([{ type: 'egg', eggId: 1 }]);
});

test('retry restores eggs/rocks but keeps hits', () => {
  const g = createGame(1);
  const len = g.stageLength; // 900 -> wave 2 mulai di 300
  const eggs: Egg[] = [{ id: 1, lane: 1, z: 310 }, { id: 2, lane: 1, z: 312 }];
  const obstacles: Obstacle[] = [
    { id: 1, lane: 1, z: 320, kind: 'rock', wave: 1 },
    { id: 2, lane: 1, z: 340, kind: 'block', wave: 1 },
    { id: 3, lane: 1, z: 360, kind: 'block', wave: 1 },
    { id: 4, lane: 1, z: 380, kind: 'block', wave: 1 },
  ];
  let s: GameState = { ...g, obstacles, eggs, distance: 295, runStats: { eggs: 5, rocks: 2, hits: 0 } };
  s = run(s, 1).state; // lewat batas wave 2 -> snapshot
  expect(s.waveSnapshot.eggs).toBe(5);
  s = run(s, 0.8).state; // ambil 2 telur
  expect(s.runStats.eggs).toBe(7);
  // pecahin batu pakai dash
  while (320 - s.distance > 3) s = stepGame(s, 0.05, []).state;
  s = stepGame(s, 0.05, ['ba']).state;
  s = run(s, 0.6).state;
  expect(s.runStats.rocks).toBe(3);
  const r = run(s, 10);
  expect(r.state.status).toBe('waveFailed');
  expect(r.state.runStats.hits).toBeGreaterThanOrEqual(3);
  const retried = retryWave(r.state);
  expect(retried.runStats.eggs).toBe(5);
  expect(retried.runStats.rocks).toBe(2);
  expect(retried.runStats.hits).toBe(r.state.runStats.hits);
  expect(retried.collected.size).toBe(0);
  expect(len).toBe(900);
});

test('obstacle track unchanged by adding eggs', () => {
  expect(createGame(7, undefined, 'bronto', 'land').obstacles).toEqual(generateTrack(7, 900, STAGES.land));
  expect(createGame(7, undefined, 'bronto', 'tutorial').eggs).toEqual([]);
});
