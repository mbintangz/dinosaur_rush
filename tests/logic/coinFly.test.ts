import { describe, expect, it } from 'vitest';
import { createCoinQueue, flyPos } from '../../src/logic/free/coinFly';

const from = { x: 200, y: 600 };
const to = { x: 30, y: 40 };

describe('flyPos', () => {
  it('t0 = from, t1 = to', () => {
    expect(flyPos(0, from, to)).toMatchObject(from);
    const end = flyPos(1, from, to);
    expect(end.x).toBeCloseTo(to.x);
    expect(end.y).toBeCloseTo(to.y);
  });
  it('lengkung naik: y di tengah lintasan < min(from.y, to.y)', () => {
    // ease-in: tengah lintasan (e = 0.5) di t ≈ 0.707
    expect(flyPos(Math.SQRT1_2, from, { x: 30, y: 600 }).y).toBeLessThan(600);
  });
});

describe('createCoinQueue', () => {
  it('maks 6 terbang; ke-7 langsung (false)', () => {
    const q = createCoinQueue();
    const r = Array.from({ length: 7 }, () => q.push(0));
    expect(r.filter(Boolean).length).toBe(6);
    expect(r[6]).toBe(false);
  });
  it('tick sesudah 0.45 dtk → 6 sampai; clear → 0', () => {
    const q = createCoinQueue();
    for (let i = 0; i < 6; i++) q.push(0);
    expect(q.tick(0.2)).toBe(0);
    expect(q.tick(0.46)).toBe(6);
    for (let i = 0; i < 3; i++) q.push(1);
    q.clear();
    expect(q.tick(5)).toBe(0);
    expect(q.flying).toBe(0);
  });
});
