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
/**
 * Sprint 7 Task 1 (QA re-test PR 33, Low): jari yang geser pelan dulu kebaca SA.
 * Tahan = jari tetap dalam HOLD_SLOP_PX dari titik awal. Lewat dari itu = geser (timer SA batal),
 * dan pas dilepas cukup SLOW_SWIPE_MIN_PX buat dihitung swipe.
 */
export const HOLD_SLOP_PX = 12;
export const SLOW_SWIPE_MIN_PX = 20;
/** Indikator lingkaran tahan baru muncul setelah ini, biar tap biasa nggak kedip. */
export const HOLD_HINT_MS = 120;

export function classifySwipe(dx: number, dy: number, min = SWIPE_MIN_PX): Command | null {
  if (Math.hypot(dx, dy) < min) return null;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy < 0 ? 'jump' : 'duck';
}

/** Klasifikasi pas jari dilepas (tanpa riwayat gerak): diam → tap/tahan, geser → swipe pelan. */
export function classifyGesture(start: Touch1, end: Touch1): Command | null {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const fast = end.t - start.t < TAP_MAX_MS;
  if (Math.hypot(dx, dy) < HOLD_SLOP_PX) return fast ? 'ba' : 'sa';
  return classifySwipe(dx, dy, SLOW_SWIPE_MIN_PX) ?? (fast ? 'ba' : null);
}

/**
 * State machine satu jari: swipe langsung pas jarak cukup, SA langsung pas tahan ≥ HOLD_MIN_MS
 * (pakai `tick`, nggak nunggu jari diangkat), tap pas diangkat. Tiap sentuhan maksimal 1 aksi.
 */
export function createGestureTracker() {
  let start: Touch1 | null = null;
  let done = false;
  /** jari udah geser ≥ SLIDE_MIN_PX: bukan tahan lagi */
  let sliding = false;
  return {
    down(p: Touch1): void {
      start = p;
      done = false;
      sliding = false;
    },
    move(p: Touch1): Command | null {
      if (!start || done) return null;
      const dx = p.x - start.x;
      const dy = p.y - start.y;
      if (Math.hypot(dx, dy) > HOLD_SLOP_PX) sliding = true;
      const c = classifySwipe(dx, dy);
      if (c) done = true;
      return c;
    },
    /** Panggil berkala selama jari nempel (timer). */
    tick(t: number): Command | null {
      if (!start || done || sliding || t - start.t < HOLD_MIN_MS) return null;
      done = true;
      return 'sa';
    },
    /** 0..1 progres tahan buat indikator, null = sembunyikan. */
    holdProgress(t: number): number | null {
      if (!start || done || sliding) return null;
      const el = t - start.t;
      return el < HOLD_HINT_MS ? null : Math.min(1, el / HOLD_MIN_MS);
    },
    up(p: Touch1): Command | null {
      if (!start) return null;
      // geser pelan: swipe kalau ≥ SLOW_SWIPE_MIN_PX, kurang dari itu = tap (kalau cepat) atau nggak ada aksi
      const fast = p.t - start.t < TAP_MAX_MS;
      const c = done ? null : sliding ? (classifySwipe(p.x - start.x, p.y - start.y, SLOW_SWIPE_MIN_PX) ?? (fast ? 'ba' : null)) : classifyGesture(start, p);
      start = null;
      done = false;
      sliding = false;
      return c;
    },
    cancel(): void {
      start = null;
      done = false;
      sliding = false;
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
