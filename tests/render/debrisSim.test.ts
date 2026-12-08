import { describe, expect, it } from 'vitest';
import { createDebrisSim, debrisScale, DEBRIS } from '../../src/render/free/debrisSim';

const O = { x: 0, y: 0.5, z: 10 };
const D = { x: 0, y: 0, z: 1 };

describe('debrisSim', () => {
  it('sesudah 2 dtk semua hilang', () => {
    const s = createDebrisSim(64);
    s.spawn(O, D, 8, 1);
    expect(s.items).toHaveLength(8);
    for (let i = 0; i < 120; i++) s.step(1 / 60);
    expect(s.items).toHaveLength(0);
  });

  it('y selalu ≥ 0 (mantul di tanah)', () => {
    const s = createDebrisSim(64);
    s.spawn(O, D, 8, 7);
    for (let i = 0; i < 100; i++) {
      s.step(1 / 60);
      for (const d of s.items) expect(d.pos.y).toBeGreaterThanOrEqual(0);
    }
  });

  it('lewat batas: yang paling tua dibuang', () => {
    const s = createDebrisSim(10);
    s.spawn(O, D, 8, 1, 0);
    s.step(0.1);
    s.spawn(O, D, 8, 2, 1);
    expect(s.items).toHaveLength(10);
    // 6 tertua (set 0) dibuang, sisa 2 dari set 0 + 8 baru
    expect(s.items.filter((d) => d.set === 0)).toHaveLength(2);
    expect(s.items.filter((d) => d.set === 1)).toHaveLength(8);
  });

  it('step(0) nggak ngubah apa-apa + deterministik per seed', () => {
    const a = createDebrisSim(64);
    const b = createDebrisSim(64);
    a.spawn(O, D, 5, 42);
    b.spawn(O, D, 5, 42);
    const snap = JSON.stringify(a.items);
    a.step(0);
    expect(JSON.stringify(a.items)).toBe(snap);
    expect(JSON.stringify(b.items)).toBe(snap);
  });

  it('terlempar searah serangan + umur 1.2–1.8', () => {
    const s = createDebrisSim(64);
    s.spawn(O, { x: 1, y: 0, z: 0 }, 8, 3);
    for (const d of s.items) {
      expect(d.vel.x).toBeGreaterThan(0);
      expect(d.life).toBeGreaterThanOrEqual(DEBRIS.life[0]);
      expect(d.life).toBeLessThanOrEqual(DEBRIS.life[1]);
    }
  });

  it('fade di 0.3 dtk terakhir', () => {
    expect(debrisScale({ age: 0, life: 1.5 })).toBe(1);
    expect(debrisScale({ age: 1.35, life: 1.5 })).toBeCloseTo(0.5);
    expect(debrisScale({ age: 1.5, life: 1.5 })).toBe(0);
  });
});
