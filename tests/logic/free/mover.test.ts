import { describe, expect, it } from 'vitest';
import { FREE } from '../../../src/logic/free/config';
import { createMap } from '../../../src/logic/free/map';
import { applyFreeAction, createFreePlayer, isSlidingFree, steer, type FreePlayer, type SteerInput } from '../../../src/logic/free/mover';

const map = createMap(1, 900);
const DT = 1 / 60;
const run = (p: FreePlayer, inp: SteerInput, sec: number, wf = 1) => {
  for (let t = 0; t < sec - 1e-9; t += DT) p = steer(p, inp, map, wf, DT);
  return p;
};
const ON = { active: true, ax: 0 };
const OFF = { active: false, ax: 0 };

describe('steer', () => {
  it('aktif → speed penuh ≤ 0.2 dtk; wave final 15', () => {
    expect(run(createFreePlayer('bronto'), ON, 0.2).speed).toBeCloseTo(10);
    expect(run(createFreePlayer('bronto'), ON, 0.2, 1.5).speed).toBeCloseTo(15);
  });

  it('jempol lepas: coast 1 dtk di 10, lalu 0 dalam ≤ 0.5 dtk', () => {
    let p = run(createFreePlayer('bronto'), ON, 1);
    p = run(p, OFF, 0.98);
    expect(p.speed).toBeCloseTo(10);
    p = run(p, OFF, 0.52 + DT);
    expect(p.speed).toBe(0);
  });

  it('BA/SA selama coast nggak motong coast', () => {
    let p = run(createFreePlayer('stego'), ON, 1);
    p = run(p, OFF, 0.5);
    p = applyFreeAction({ ...p, meter: 100 }, 'sa').player;
    const c = p.coastT;
    p = applyFreeAction(p, 'ba').player;
    expect(p.coastT).toBe(c);
    p = run(p, OFF, 0.4);
    expect(p.speed).toBeCloseTo(10);
  });

  it('ax = 1 selama 0.5 dtk → heading +1.2 rad', () => {
    const p = run(createFreePlayer('bronto'), { active: true, ax: 1 }, 0.5);
    expect(p.heading).toBeCloseTo(1.2, 1);
    expect(p.x).toBeGreaterThan(0);
  });

  it('lari ke tembok → x di-clamp, heading tetap', () => {
    const p = run({ ...createFreePlayer('bronto'), heading: Math.PI / 2 }, ON, 3);
    expect(Math.abs(p.x - map.centerX(p.z))).toBeCloseTo(FREE.halfWidth - FREE.playerRadius);
    expect(p.heading).toBe(Math.PI / 2);
  });

  it('lari mundur di z = 0 → z tetap ≥ 0', () => {
    const p = run({ ...createFreePlayer('bronto'), heading: Math.PI }, ON, 1);
    expect(p.z).toBeGreaterThanOrEqual(0);
  });
});

describe('applyFreeAction', () => {
  it('slide di udara → lompat batal, langsung sliding', () => {
    let p = applyFreeAction(createFreePlayer('bronto'), 'jump').player;
    p = applyFreeAction(p, 'slide').player;
    expect(p.jumpT).toBeNull();
    expect(isSlidingFree(p)).toBe(true);
  });

  it('nggak bisa double jump', () => {
    let p = applyFreeAction(createFreePlayer('bronto'), 'jump').player;
    p = run(p, ON, 0.2);
    const t = p.jumpT;
    p = applyFreeAction(p, 'jump').player;
    expect(p.jumpT).toBe(t);
  });

  it('SA ditolak kalau meter belum penuh', () => {
    expect(applyFreeAction(createFreePlayer('bronto'), 'sa').denied).toBe(true);
  });
});
