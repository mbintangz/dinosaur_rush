import { CONFIG } from './config';

/** Awan debu meteor yang ngejar dari belakang di wave 3 (jarak dalam unit). */
export const CHASER = { startGap: 12, maxGap: 12, resetGap: 8 } as const;

export function stepChaser(gap: number, dinoSpeed: number, dt: number): { gap: number; caught: boolean } {
  const next = Math.min(CHASER.maxGap, gap + (dinoSpeed - CONFIG.runSpeed) * dt);
  if (next <= 0) return { gap: CHASER.resetGap, caught: true };
  return { gap: next, caught: false };
}
