// Tier kualitas otomatis (bagian pure; dipakai main.ts + scene).
import type { Tier } from '../logic/progress';

export type { Tier };

export interface TierSpec {
  readonly pixelRatioCap: number;
  /** Porsi dekor (0..1). */
  readonly decor: number;
  readonly meteors: number;
  readonly puffs: number;
  /** Maks partikel VFX debu/percikan (1 draw call). */
  readonly vfx: number;
  /** Trail map jejak kaki 256² (+1 draw call). */
  readonly trail: boolean;
}

export const TIERS: Record<Tier, TierSpec> = {
  high: { pixelRatioCap: 2, decor: 1, meteors: 8, puffs: 24, vfx: 128, trail: true },
  mid: { pixelRatioCap: 1.5, decor: 1, meteors: 8, puffs: 24, vfx: 96, trail: true },
  low: { pixelRatioCap: 1, decor: 0.5, meteors: 4, puffs: 12, vfx: 32, trail: false },
};

const ORDER: readonly Tier[] = ['high', 'mid', 'low'];

/** Cuma turun: < 35 -> low, < 45 -> satu tingkat di bawah. Nggak pernah naik sendiri. */
export function nextTier(current: Tier, avgFps: number): Tier {
  if (avgFps < 35) return 'low';
  if (avgFps < 45) return ORDER[Math.min(ORDER.length - 1, ORDER.indexOf(current) + 1)];
  return current;
}

/** Rata-rata FPS setelah windowSec detik terkumpul (null sebelum itu). */
export function createFpsSampler(windowSec = 3) {
  let t = 0;
  let frames = 0;
  return {
    add(dt: number) {
      if (dt <= 0) return;
      t += dt;
      frames++;
    },
    avg(): number | null {
      return t >= windowSec - 1e-9 ? frames / t : null;
    },
    reset() {
      t = 0;
      frames = 0;
    },
  };
}
