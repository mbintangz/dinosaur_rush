import { describe, expect, it } from 'vitest';
import { FREE } from '../../../src/logic/free/config';
import { FREE_EGG_SET, generateField, generateFreeEggs, type FreeEgg } from '../../../src/logic/free/field';
import { createFreeGame, freeResult, stepFree, type FreeGame } from '../../../src/logic/free/freeGame';
import { createMap } from '../../../src/logic/free/map';
import { STAGES } from '../../../src/logic/stages';

const line = (n: number): FreeEgg[] => Array.from({ length: n }, (_, i) => ({ id: i + 1, x: 0, z: 3 + i * 2, set: 0 }));
const runOver = (eggs: FreeEgg[]) => {
  const g = createFreeGame(1, 'bronto', 'land');
  let s: FreeGame = { ...g, obstacles: [], eggs };
  const types: string[] = [];
  for (let i = 0; i < 90; i++) {
    const r = stepFree(s, { active: true, ax: 0, actions: [] }, 1 / 60);
    s = r.state;
    types.push(...r.events.map((e) => e.type));
  }
  return { s, types };
};

describe('set koin x2', () => {
  it('5/5 → eggs 10, setComplete 1×', () => {
    const { s, types } = runOver(line(5));
    expect(s.runStats.eggs).toBe(10);
    expect(s.runStats.sets).toBe(1);
    expect(types.filter((t) => t === 'setComplete')).toHaveLength(1);
  });
  it('4/5 → eggs 4, tanpa event', () => {
    const eggs = line(5).map((e, i) => (i === 2 ? { ...e, x: 5 } : e));
    const { s, types } = runOver(eggs);
    expect(s.runStats.eggs).toBe(4);
    expect(types).not.toContain('setComplete');
  });
});

describe('generateFreeEggs', () => {
  it('seed 1..30: telur 1 set di 1 garis lurus yang bebas rintangan', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const map = createMap(seed, STAGES.forest.length);
      const obs = generateField(seed, map, STAGES.forest);
      const eggs = generateFreeEggs(seed, map, obs, STAGES.forest.eggCount);
      const sets = new Map<number, FreeEgg[]>();
      for (const e of eggs) sets.set(e.set, [...(sets.get(e.set) ?? []), e]);
      for (const set of sets.values()) {
        if (set.length < FREE_EGG_SET) continue;
        expect(new Set(set.map((e) => e.x)).size).toBe(1);
        const x = set[0].x;
        let min = Infinity;
        for (let z = set[0].z; z <= set[set.length - 1].z; z += 0.25)
          for (const o of obs) {
            const dx = Math.max(Math.abs(x - o.x) - o.hw, 0);
            const dz = Math.max(Math.abs(z - o.z) - o.hd, 0);
            min = Math.min(min, Math.hypot(dx, dz));
          }
        expect(min, `seed ${seed} set ${set[0].set}`).toBeGreaterThanOrEqual(FREE.playerRadius);
      }
    }
  });
});

describe('freeResult', () => {
  it('bawa sisa waktu + status tamat', () => {
    const g = createFreeGame(1, 'trex', 'land');
    expect(freeResult({ ...g, status: 'finished', timeLeft: 33 })).toMatchObject({ finished: true, dino: 'trex', timeLeft: 33 });
    expect(freeResult(g).finished).toBe(false);
  });
});
