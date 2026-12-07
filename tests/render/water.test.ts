import { describe, expect, it } from 'vitest';
import {
  addRipple,
  createRipples,
  createWaterMaterial,
  RIPPLE_LIFE,
  rippleSlots,
  rippleState,
  updateWater,
} from '../../src/render/water';

describe('riak air (art book §7)', () => {
  it('slot per tier: low tanpa riak', () => {
    expect(rippleSlots('high')).toBe(16);
    expect(rippleSlots('mid')).toBe(12);
    expect(rippleSlots('low')).toBe(0);
  });
  it('addRipple isi berurutan lalu timpa yang paling tua; buffer 0 slot = no-op', () => {
    let b = createRipples(2);
    b = addRipple(b, 1, 2, 0, 1);
    b = addRipple(b, 3, 4, 1, 1);
    b = addRipple(b, 5, 6, 2, 1);
    expect(b.map((r) => r.x)).toEqual([5, 3]);
    expect(addRipple(createRipples(0), 1, 1, 0, 1)).toEqual([]);
  });
  it('rippleState: cincin melebar + memudar, mati setelah RIPPLE_LIFE', () => {
    const a = rippleState(0.2);
    const b = rippleState(0.8);
    expect(b.radius).toBeGreaterThan(a.radius);
    expect(b.fade).toBeLessThan(a.fade);
    expect(rippleState(RIPPLE_LIFE + 0.01).fade).toBe(0);
    expect(rippleState(-1).fade).toBe(0);
  });
});

describe('material air', () => {
  it('define RIPPLES ikut tier, low = 0 (loop ke-compile out)', () => {
    expect(createWaterMaterial({ tier: 'high' }).defines.RIPPLES).toBe(16);
    expect(createWaterMaterial({ tier: 'low' }).defines.RIPPLES).toBe(0);
  });
  it('updateWater nulis koordinat dunia (x,z) + waktu ke uniform', () => {
    const m = createWaterMaterial({ tier: 'mid' });
    const b = addRipple(createRipples(12), 7, -40, 1, 1.4);
    updateWater(m, b, 1.5);
    expect(m.uniforms.uTime.value).toBe(1.5);
    const v = m.uniforms.uRipples.value[0];
    expect([v.x, v.y, v.z, v.w]).toEqual([7, -40, 1, 1.4]);
    expect(m.uniforms.uRipples.value[1].w).toBe(0);
  });
});
