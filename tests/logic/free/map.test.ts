import { describe, expect, it } from 'vitest';
import { FREE } from '../../../src/logic/free/config';
import { createMap } from '../../../src/logic/free/map';

describe('createMap', () => {
  it('deterministik per seed, beda antar seed', () => {
    const a = createMap(7, 900);
    const b = createMap(7, 900);
    const c = createMap(8, 900);
    for (const z of [0, 50, 333, 899]) expect(a.centerX(z)).toBe(b.centerX(z));
    expect([50, 333, 700].some((z) => a.centerX(z) !== c.centerX(z))).toBe(true);
    expect(a.centerX(0)).toBeCloseTo(0);
  });

  it('radius lengkung ≥ 20 u', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const m = createMap(seed, 1800);
      for (let z = 1; z < 1800; z++) {
        const d1 = (m.centerX(z + 1) - m.centerX(z - 1)) / 2;
        const d2 = m.centerX(z + 1) - 2 * m.centerX(z) + m.centerX(z - 1);
        const radius = Math.pow(1 + d1 * d1, 1.5) / Math.max(Math.abs(d2), 1e-9);
        expect(radius).toBeGreaterThanOrEqual(20);
      }
    }
  });

  it('clamp jaga pemain di jalur dan z ≥ 0', () => {
    const m = createMap(3, 900);
    const r = FREE.playerRadius;
    for (const [x, z] of [[100, 40], [-100, 300], [0, -5], [2, 10]]) {
      const p = m.clamp(x, z, r);
      expect(p.z).toBeGreaterThanOrEqual(0);
      expect(Math.abs(p.x - m.centerX(p.z))).toBeLessThanOrEqual(FREE.halfWidth - r + 1e-9);
    }
    expect(m.clamp(m.centerX(10) + 1, 10, r).x).toBeCloseTo(m.centerX(10) + 1);
  });
});
