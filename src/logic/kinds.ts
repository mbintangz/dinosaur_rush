/** block = harus belok, low = lompati, high = sliding di bawahnya, rock = batu pecah (bisa dihancurkan BA). */
export type ObstacleKind = 'block' | 'low' | 'high' | 'rock';

/** Bobot default jenis rintangan (total 100). */
export const DEFAULT_KIND_WEIGHTS: Readonly<Record<ObstacleKind, number>> = { rock: 30, block: 25, low: 25, high: 20 };
const KIND_ORDER: readonly ObstacleKind[] = ['rock', 'block', 'low', 'high'];

/** Variasi rintangan per stage. */
export interface TrackOptions {
  readonly kindWeights?: Readonly<Record<ObstacleKind, number>>;
  readonly pDoubleBonus?: number;
}

export function pickKind(r: number, weights: Readonly<Record<ObstacleKind, number>>): ObstacleKind {
  const total = KIND_ORDER.reduce((a, k) => a + weights[k], 0);
  let acc = 0;
  for (const kind of KIND_ORDER) {
    acc += weights[kind] / total;
    if (r < acc) return kind;
  }
  return KIND_ORDER[KIND_ORDER.length - 1];
}
