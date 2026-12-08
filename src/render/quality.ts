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
  /** Shadow map matahari (px); 0 = blob saja. */
  readonly shadow: 0 | 512 | 1024;
}

export const TIERS: Record<Tier, TierSpec> = {
  high: { pixelRatioCap: 2, decor: 1, meteors: 8, puffs: 24, vfx: 128, trail: true, shadow: 1024 },
  mid: { pixelRatioCap: 1.5, decor: 1, meteors: 8, puffs: 24, vfx: 96, trail: true, shadow: 512 },
  low: { pixelRatioCap: 1, decor: 0.5, meteors: 4, puffs: 12, vfx: 32, trail: false, shadow: 0 },
};

/**
 * Rem darurat (S15): anak tangga dari termahal ke termurah. full/shadow512/dpr175/flatTrack = tier high
 * yang dipangkas sedikit-sedikit; mid/low = tier biasa.
 */
export type Rung = 'full' | 'shadow512' | 'dpr175' | 'flatTrack' | 'mid' | 'low';
const RUNGS: readonly Rung[] = ['full', 'shadow512', 'dpr175', 'flatTrack', 'mid', 'low'];

/** Cuma turun: < 35 -> low, < 55 -> satu anak tangga. Nggak pernah naik sendiri. */
export function nextRung(cur: Rung, avgFps: number): Rung {
  if (avgFps < 35) return 'low';
  if (avgFps < 55) return RUNGS[Math.min(RUNGS.length - 1, RUNGS.indexOf(cur) + 1)];
  return cur;
}

export const rungOf = (t: Tier): Rung => (t === 'high' ? 'full' : t);

export interface RungSpec {
  readonly tier: Tier;
  readonly shadow: TierSpec['shadow'];
  readonly pixelRatioCap: number;
  /** Track tanpa noise triplanar. */
  readonly flatTrack: boolean;
}

export function rungSpec(r: Rung): RungSpec {
  const tier: Tier = r === 'mid' || r === 'low' ? r : 'high';
  const t = TIERS[tier];
  const i = RUNGS.indexOf(r);
  return {
    tier,
    shadow: tier === 'high' && i >= 1 ? 512 : t.shadow,
    pixelRatioCap: tier === 'high' && i >= 2 ? 1.75 : t.pixelRatioCap,
    flatTrack: r === 'flatTrack',
  };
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
