import { describe, expect, it } from 'vitest';
import { DINOS } from '../../../src/logic/dinos';
import type { FreeObstacle } from '../../../src/logic/free/collide';
import { createFreeGame, inAttackArea, stepFree, type FreeGame } from '../../../src/logic/free/freeGame';
import type { DinoId } from '../../../src/logic/dinos';

const ob = (o: Partial<FreeObstacle>): FreeObstacle => ({ id: 1, x: 0, z: 0, hw: 0.9, hd: 0.9, kind: 'rock', wave: 0, ...o });
const block = (x: number, z: number): FreeObstacle => ob({ x, z, hw: 1, hd: 1, kind: 'block' });
const at = (x = 0, z = 0, heading = 0) => ({ x, z, heading });

describe('inAttackArea', () => {
  it('SA T-Rex kena block 4 u depan offset 2.5; BA T-Rex nggak', () => {
    expect(inAttackArea(at(), block(2.5, 4), DINOS.trex.sa)).toBe(true);
    expect(inAttackArea(at(), block(2.5, 4), DINOS.trex.ba)).toBe(false);
  });
  it('SA Stego kena rock di belakang 2 u dan samping 2.5 u', () => {
    expect(inAttackArea(at(), ob({ z: -2 }), DINOS.stego.sa)).toBe(true);
    expect(inAttackArea(at(), ob({ x: 2.5 }), DINOS.stego.sa)).toBe(true);
  });
  it('Dash nggak kena rock di samping 1.5 u', () => {
    expect(inAttackArea(at(), ob({ x: 1.5 }), DINOS.bronto.ba)).toBe(false);
    expect(inAttackArea(at(), ob({ z: 1.2 }), DINOS.bronto.ba)).toBe(true);
  });
  it('heading 90° → box ikut muter', () => {
    expect(inAttackArea(at(0, 0, Math.PI / 2), ob({ x: 3 }), DINOS.trex.ba)).toBe(true);
    expect(inAttackArea(at(0, 0, Math.PI / 2), ob({ z: 3 }), DINOS.trex.ba)).toBe(false);
  });
});

describe('SA T-Rex', () => {
  const base = (dino: DinoId, obstacles: FreeObstacle[] = []): FreeGame => {
    const g = createFreeGame(1, dino, 'land');
    return { ...g, obstacles, eggs: [], player: { ...g.player, meter: 100 } };
  };
  it('bigHead keluar 1× dan kebal 1.2 dtk', () => {
    let s = base('trex', [block(0, 3)]);
    const types: string[] = [];
    let r = stepFree(s, { active: true, ax: 0, actions: ['sa'] }, 1 / 60);
    types.push(...r.events.map((e) => e.type));
    s = r.state;
    for (let i = 0; i < 60; i++) {
      r = stepFree(s, { active: true, ax: 0, actions: ['sa'] }, 1 / 60);
      types.push(...r.events.map((e) => e.type));
      s = r.state;
    }
    expect(types.filter((t) => t === 'bigHead')).toHaveLength(1);
    expect(types).not.toContain('hit');
    expect(types).toContain('break');
    expect(s.player.saT).not.toBeNull();
    for (let i = 0; i < 15; i++) s = stepFree(s, { active: true, ax: 0, actions: [] }, 1 / 60).state;
    expect(s.player.saT).toBeNull();
  });
});
