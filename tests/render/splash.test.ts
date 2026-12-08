import { describe, expect, it } from 'vitest';
import { splashFor, toView } from '../../src/render/free/splash';

const step = { weight: 1, landing: false, dash: false };

describe('splashFor', () => {
  it('per tier: high 10/2/1, mid 6/1/1, low 3/0/0 (low tanpa riak)', () => {
    expect(splashFor('river', 'high', step)).toEqual({ drops: 10, foam: 2, ripple: 1 });
    expect(splashFor('swamp', 'mid', step)).toEqual({ drops: 6, foam: 1, ripple: 1 });
    expect(splashFor('river', 'low', step)).toEqual({ drops: 3, foam: 0, ripple: 0 });
  });
  it('Bronto lebih berat: riak 1.4, tetes 14', () => {
    expect(splashFor('swamp', 'high', { ...step, weight: 1.4 })).toEqual({ drops: 14, foam: 2, ripple: 1.4 });
  });
  it('landing: tetes ×2, riak 2', () => {
    expect(splashFor('swamp', 'high', { ...step, landing: true })).toEqual({ drops: 20, foam: 2, ripple: 2 });
  });
  it('tanah / jembatan: nol; lumpur: tetes tanpa busa & riak', () => {
    expect(splashFor('ground', 'high', step)).toEqual({ drops: 0, foam: 0, ripple: 0 });
    expect(splashFor('bridge', 'high', step)).toEqual({ drops: 0, foam: 0, ripple: 0 });
    expect(splashFor('mud', 'high', step)).toEqual({ drops: 10, foam: 0, ripple: 0 });
  });
  it('toView: peta → scene', () => {
    expect(toView(3, 105, 100)).toEqual({ x: 3, z: -5 });
  });
});
