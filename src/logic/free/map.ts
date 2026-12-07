import { createRng } from '../rng';
import { FREE } from './config';

export interface RallyMap {
  readonly length: number;
  centerX(z: number): number;
  /** Jaga lingkaran radius r di dalam jalur, dan z ≥ 0 (tembok start). */
  clamp(x: number, z: number, r: number): { x: number; z: number };
}

/** Jalur rally berkelok halus: cx(z) = 6·sin(z/60+φ1) + 3·sin(z/23+φ2), digeser supaya cx(0) = 0. */
export function createMap(seed: number, length: number): RallyMap {
  const rnd = createRng((seed ^ 0x5bd1e995) >>> 0);
  const p1 = rnd() * Math.PI * 2;
  const p2 = rnd() * Math.PI * 2;
  const raw = (z: number) => 6 * Math.sin(z / 60 + p1) + 3 * Math.sin(z / 23 + p2);
  const base = raw(0);
  const centerX = (z: number) => raw(z) - base;
  return {
    length,
    centerX,
    clamp(x, z, r) {
      const zz = Math.max(0, z);
      const cx = centerX(zz);
      const lim = FREE.halfWidth - r;
      return { x: Math.min(cx + lim, Math.max(cx - lim, x)), z: zz };
    },
  };
}
