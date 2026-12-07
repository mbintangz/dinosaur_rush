import { describe, expect, it } from 'vitest';
import { ANALOG_RADIUS_PX, createAnalogTracker } from '../../src/input/analog';

const VIEW = { w: 412, h: 915 };
const mk = () => createAnalogTracker(VIEW);

/** Geser dari (x0,y0) sebanyak (dx,dy) dalam ms, dipecah per 16 ms. */
function drag(tr: ReturnType<typeof mk>, x0: number, y0: number, dx: number, dy: number, ms: number, t0 = 0) {
  const acts: (string | null)[] = [];
  const n = Math.max(1, Math.round(ms / 16));
  for (let i = 1; i <= n; i++) acts.push(tr.move({ x: x0 + (dx * i) / n, y: y0 + (dy * i) / n, t: t0 + (ms * i) / n }));
  return acts.filter(Boolean);
}

describe('createAnalogTracker', () => {
  it('flick atas → jump, flick bawah → slide', () => {
    const a = mk();
    a.down({ x: 200, y: 600, t: 0 });
    expect(drag(a, 200, 600, 0, -40, 100)).toEqual(['jump']);
    const b = mk();
    b.down({ x: 200, y: 600, t: 0 });
    expect(drag(b, 200, 600, 0, 40, 100)).toEqual(['slide']);
  });

  it('geser pelan 60 px dalam 600 ms nggak jadi aksi', () => {
    const a = mk();
    a.down({ x: 200, y: 600, t: 0 });
    expect(drag(a, 200, 600, 0, -60, 600)).toEqual([]);
    expect(a.up({ x: 200, y: 540, t: 610 })).toBeNull();
  });

  it('ax ikut geser kanan, deadzone 5 px', () => {
    const a = mk();
    a.down({ x: 200, y: 600, t: 0 });
    a.move({ x: 228, y: 600, t: 50 });
    expect(a.ax).toBeCloseTo(0.5, 1);
    a.move({ x: 205, y: 600, t: 100 });
    expect(a.ax).toBe(0);
  });

  it('tap di area analog → nggak ada aksi', () => {
    const a = mk();
    a.down({ x: 200, y: 600, t: 0 });
    expect(a.up({ x: 200, y: 600, t: 80 })).toBeNull();
    expect(a.active).toBe(false);
  });

  it('down di zona tombol → analog nggak aktif', () => {
    const a = mk();
    a.down({ x: VIEW.w - 40, y: VIEW.h - 60, t: 0 });
    expect(a.active).toBe(false);
    expect(a.move({ x: VIEW.w - 100, y: VIEW.h - 160, t: 50 })).toBeNull();
  });

  it('dua flick dalam 200 ms → cuma 1 aksi', () => {
    const a = mk();
    a.down({ x: 200, y: 600, t: 0 });
    const first = drag(a, 200, 600, 0, -40, 80);
    const second = drag(a, 200, 560, 0, -40, 80, 80);
    expect([...first, ...second]).toEqual(['jump']);
  });

  it('sentuh di tepi x = 10 → origin.x = radius', () => {
    const a = mk();
    a.down({ x: 10, y: 500, t: 0 });
    expect(a.origin!.x).toBe(ANALOG_RADIUS_PX);
  });

  it('jari ditarik 150 px ke kanan → ax = 1, titik asal ikut', () => {
    const a = mk();
    a.down({ x: 150, y: 500, t: 0 });
    drag(a, 150, 500, 150, 0, 400);
    expect(a.ax).toBe(1);
    expect(a.origin!.x).toBeCloseTo(300 - ANALOG_RADIUS_PX);
  });
});

describe('mode kidal', () => {
  it('down di kiri bawah (zona tombol kidal) → analog nggak aktif', () => {
    const a = createAnalogTracker(VIEW, { leftHanded: true });
    a.down({ x: 40, y: VIEW.h - 60, t: 0 });
    expect(a.active).toBe(false);
    // kanan bawah sekarang bebas buat joystick
    a.down({ x: VIEW.w - 40, y: VIEW.h - 60, t: 0 });
    expect(a.active).toBe(true);
  });

  it('jempol kiri mepet tepi di luar zona → titik asal nggak masuk zona tombol', () => {
    const a = createAnalogTracker(VIEW, { leftHanded: true });
    for (const [x, y] of [
      [125, VIEW.h - 5],
      [2, VIEW.h - 205],
      [130, VIEW.h - 1],
    ]) {
      a.down({ x, y, t: 0 });
      expect(a.active).toBe(true);
      expect(a.inButtonZone(a.origin!.x, a.origin!.y)).toBe(false);
      a.cancel();
    }
  });

  it('setLeftHanded nyerminin zona', () => {
    const a = createAnalogTracker(VIEW);
    expect(a.inButtonZone(VIEW.w - 10, VIEW.h - 10)).toBe(true);
    a.setLeftHanded(true);
    expect(a.inButtonZone(VIEW.w - 10, VIEW.h - 10)).toBe(false);
    expect(a.inButtonZone(10, VIEW.h - 10)).toBe(true);
  });
});
