import type { ObstacleKind } from '../kinds';
import type { WaveIndex } from '../waves';

export interface FreeObstacle {
  readonly id: number;
  readonly x: number;
  readonly z: number;
  /** Setengah lebar (x) dan setengah dalam (z). */
  readonly hw: number;
  readonly hd: number;
  readonly kind: ObstacleKind;
  readonly wave: WaveIndex;
}

/** Lingkaran (x, z, r) vs kotak sumbu-sejajar rintangan. */
export function circleHitsBox(x: number, z: number, r: number, o: FreeObstacle): boolean {
  const dx = Math.max(Math.abs(x - o.x) - o.hw, 0);
  const dz = Math.max(Math.abs(z - o.z) - o.hd, 0);
  return dx * dx + dz * dz < r * r;
}

/** low lolos kalau di udara, high lolos kalau sliding. block/rock selalu menghalangi. */
export function blocks(o: FreeObstacle, airborne: boolean, sliding: boolean): boolean {
  if (o.kind === 'low') return !airborne;
  if (o.kind === 'high') return !sliding;
  return true;
}
