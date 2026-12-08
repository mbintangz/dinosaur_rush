import { describe, expect, it } from 'vitest';
import { addTrauma, createHitStop, HIT_FEEL } from '../../../src/logic/free/hitStop';

describe('hit-stop', () => {
  it('nahan 60 ms, SA yang dipencet di tengah jalan dijalankan sesudahnya', () => {
    const h = createHitStop();
    h.trigger();
    const dt = 1 / 60;
    expect(h.frame(dt, [])).toEqual({ dt: 0, actions: [] });
    expect(h.frame(dt, ['sa'])).toEqual({ dt: 0, actions: [] });
    expect(h.frame(dt, [])).toEqual({ dt: 0, actions: [] });
    expect(h.frame(dt, ['jump'])).toEqual({ dt: 0, actions: [] });
    expect(h.active).toBe(false);
    expect(h.frame(dt, ['ba'])).toEqual({ dt, actions: ['sa', 'jump', 'ba'] });
    expect(h.frame(dt, [])).toEqual({ dt, actions: [] });
  });

  it('reset buang buffer', () => {
    const h = createHitStop();
    h.trigger();
    h.frame(0.01, ['sa']);
    h.reset();
    expect(h.frame(0.01, [])).toEqual({ dt: 0.01, actions: [] });
  });

  it('trauma: normal 0.35, reduceMotion ×0.4 maks 0.6', () => {
    expect(addTrauma(0, HIT_FEEL.trauma, false)).toBeCloseTo(0.35);
    expect(addTrauma(0, HIT_FEEL.trauma, true)).toBeCloseTo(0.14);
    expect(addTrauma(0.55, 1, true)).toBe(0.6);
    expect(addTrauma(0.5, 0.35, false)).toBe(0.6);
    expect(addTrauma(0.9, 0.35, false)).toBe(0.6);
  });
});
