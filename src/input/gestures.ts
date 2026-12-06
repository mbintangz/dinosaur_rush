import type { Command } from '../logic/player';

export interface Touch1 {
  readonly x: number;
  readonly y: number;
  /** ms */
  readonly t: number;
}

export const SWIPE_MIN_PX = 30;
/** QA S2–5 M3: nggak ada zona mati. Di bawah 350 ms = tap, mulai 350 ms = tahan (SA langsung nyala). */
export const TAP_MAX_MS = 350;
export const HOLD_MIN_MS = 350;
/** Indikator lingkaran tahan baru muncul setelah ini, biar tap biasa nggak kedip. */
export const HOLD_HINT_MS = 120;

export function classifySwipe(dx: number, dy: number): Command | null {
  if (Math.hypot(dx, dy) < SWIPE_MIN_PX) return null;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy < 0 ? 'jump' : 'duck';
}

export function classifyGesture(start: Touch1, end: Touch1): Command | null {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const swipe = classifySwipe(dx, dy);
  if (swipe) return swipe;
  // gerak < SWIPE_MIN_PX dianggap diam (dulu 15–30 px = nggak ada aksi)
  return end.t - start.t < TAP_MAX_MS ? 'ba' : 'sa';
}

/**
 * State machine satu jari: swipe langsung pas jarak cukup, SA langsung pas tahan ≥ HOLD_MIN_MS
 * (pakai `tick`, nggak nunggu jari diangkat), tap pas diangkat. Tiap sentuhan maksimal 1 aksi.
 */
export function createGestureTracker() {
  let start: Touch1 | null = null;
  let done = false;
  return {
    down(p: Touch1): void {
      start = p;
      done = false;
    },
    move(p: Touch1): Command | null {
      if (!start || done) return null;
      const c = classifySwipe(p.x - start.x, p.y - start.y);
      if (c) done = true;
      return c;
    },
    /** Panggil berkala selama jari nempel (timer). */
    tick(t: number): Command | null {
      if (!start || done || t - start.t < HOLD_MIN_MS) return null;
      done = true;
      return 'sa';
    },
    /** 0..1 progres tahan buat indikator, null = sembunyikan. */
    holdProgress(t: number): number | null {
      if (!start || done) return null;
      const el = t - start.t;
      return el < HOLD_HINT_MS ? null : Math.min(1, el / HOLD_MIN_MS);
    },
    up(p: Touch1): Command | null {
      if (!start) return null;
      const c = done ? null : classifyGesture(start, p);
      start = null;
      done = false;
      return c;
    },
    cancel(): void {
      start = null;
      done = false;
    },
    get active(): boolean {
      return start !== null;
    },
  };
}

const KEYS: Record<string, Command> = {
  arrowleft: 'left',
  a: 'left',
  arrowright: 'right',
  d: 'right',
  arrowup: 'jump',
  w: 'jump',
  arrowdown: 'duck',
  s: 'duck',
  ' ': 'ba',
  shift: 'sa',
};

export function keyToCommand(key: string): Command | null {
  return KEYS[key.toLowerCase()] ?? null;
}
