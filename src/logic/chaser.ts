import { CONFIG } from './config';

/**
 * Awan debu meteor yang ngejar dari belakang di wave 3 (jarak dalam unit). Keputusan Rukia (QA S2–5 M1):
 * awan maju terus `creepPerUnit` per unit jarak yang ditempuh dino (≈0,6 u/dtk di speed 10), ditambah
 * efek kesandung (dino melambat). Jarak pulih tiap rintangan lewat bersih / batu pecah, maksimal `maxGap`.
 */
export const CHASER = {
  startGap: 12,
  maxGap: 12,
  resetGap: 8,
  creepPerUnit: 0.06,
  // Rukia mulai di 0.4; dituning ke 0.3 biar bot "kena 2x di awal wave 3" ketangkep di ≥50% seed (79%),
  // bot sempurna tetap 0 ketangkep (jarak terdekat 8.7 di 90 run).
  passBonus: 0.3,
  rockBonus: 2,
} as const;

/** `bonus` = jarak yang dipulihkan di step ini (lewat bersih / batu pecah). */
export function stepChaser(gap: number, dinoSpeed: number, dt: number, bonus = 0): { gap: number; caught: boolean } {
  const moved = dinoSpeed * dt;
  const next = Math.min(CHASER.maxGap, gap + (dinoSpeed - CONFIG.runSpeed) * dt - CHASER.creepPerUnit * moved + bonus);
  if (next <= 0) return { gap: CHASER.resetGap, caught: true };
  return { gap: next, caught: false };
}
