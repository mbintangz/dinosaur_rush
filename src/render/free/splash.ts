// Aturan cipratan per kontak kaki (art book v0.3 §7). Pure, tanpa three.
import type { Tier } from '../../logic/progress';
import type { Ground } from '../vfxSim';
import { rippleSlots } from '../water';

/** 'river' = air di samping jembatan (dino sendiri di atas papan = 'bridge'). */
export type Wet = Ground | 'river';

const BASE: Record<Tier, { drops: number; foam: number }> = {
  high: { drops: 10, foam: 2 },
  mid: { drops: 6, foam: 1 },
  low: { drops: 3, foam: 0 },
};

/** Jumlah tetes + busa + kekuatan riak (0 = tanpa riak). Lumpur: tetes doang, nggak beriak. */
export function splashFor(ground: Wet, tier: Tier, o: { weight: number; landing: boolean; dash: boolean }): { drops: number; foam: number; ripple: number } {
  if (ground === 'ground' || ground === 'bridge') return { drops: 0, foam: 0, ripple: 0 };
  const b = BASE[tier];
  const k = o.landing ? 2 : 1;
  const drops = Math.round(b.drops * o.weight * k);
  const foam = ground === 'mud' ? 0 : b.foam;
  const ripple = ground === 'mud' || rippleSlots(tier) === 0 ? 0 : o.landing ? 2 : o.weight;
  return { drops, foam, ripple };
}

/** Koordinat peta (x, z maju) → scene (dino di z = 0, maju = −z). Sama dengan eggAt. */
export const toView = (x: number, z: number, playerZ: number): { x: number; z: number } => ({ x, z: -(z - playerZ) });
