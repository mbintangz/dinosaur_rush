import type { Command } from '../logic/player';

export interface Touch1 {
  readonly x: number;
  readonly y: number;
  /** ms */
  readonly t: number;
}

export const SWIPE_MIN_PX = 30;
export const TAP_MAX_PX = 15;
export const TAP_MAX_MS = 250;
export const HOLD_MIN_MS = 350;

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
  const dist = Math.hypot(dx, dy);
  const dur = end.t - start.t;
  if (dist < TAP_MAX_PX && dur < TAP_MAX_MS) return 'ba';
  if (dist < TAP_MAX_PX && dur >= HOLD_MIN_MS) return 'sa';
  return null;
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
