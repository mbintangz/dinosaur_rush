import type { Lane } from './player';
import { createRng } from './rng';

/** block = harus pindah lane, low = lompati, high = nunduk di bawahnya, rock = batu pecah (bisa dihancurkan BA). */
export type ObstacleKind = 'block' | 'low' | 'high' | 'rock';

export const isBreakableByBa = (k: ObstacleKind): boolean => k === 'rock';

export interface Obstacle {
  readonly id: number;
  readonly lane: Lane;
  readonly z: number;
  readonly kind: ObstacleKind;
}

const START_Z = 30;
const END_MARGIN = 30;
const MIN_GAP = 14;
const MAX_GAP = 22;
/** Bobot jenis rintangan (total 100). */
const KIND_WEIGHTS: readonly [ObstacleKind, number][] = [
  ['rock', 30],
  ['block', 25],
  ['low', 25],
  ['high', 20],
];

function pickKind(r: number): ObstacleKind {
  let acc = 0;
  for (const [kind, w] of KIND_WEIGHTS) {
    acc += w / 100;
    if (r < acc) return kind;
  }
  return KIND_WEIGHTS[KIND_WEIGHTS.length - 1][0];
}
const LANES: readonly Lane[] = [0, 1, 2];

export function generateTrack(seed: number, length: number): Obstacle[] {
  const rnd = createRng(seed);
  const int = (min: number, max: number) => min + Math.floor(rnd() * (max - min + 1));
  const out: Obstacle[] = [];
  let id = 1;

  for (let z = START_Z; z <= length - END_MARGIN; z += int(MIN_GAP, MAX_GAP)) {
    const count = rnd() < 0.35 ? 2 : 1;
    const lanes = [...LANES];
    for (let i = 0; i < count; i++) {
      const lane = lanes.splice(int(0, lanes.length - 1), 1)[0];
      out.push({ id: id++, lane, z, kind: pickKind(rnd()) });
    }
  }
  // Dengan maksimal 2 per baris & lane unik, minimal satu lane selalu kosong (bebas block/rock).
  // Test-nya tetap dijaga untuk Sprint 3 saat kepadatan (wave x2/x3) naik.
  return out;
}
