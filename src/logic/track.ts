import type { Lane } from './player';
import { createRng } from './rng';

/** block = harus pindah lane, low = lompati, high = nunduk di bawahnya. */
export type ObstacleKind = 'block' | 'low' | 'high';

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
const KINDS: readonly ObstacleKind[] = ['block', 'low', 'high'];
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
      out.push({ id: id++, lane, z, kind: KINDS[int(0, KINDS.length - 1)] });
    }
  }
  // Dengan maksimal 2 per baris & lane unik, minimal satu lane selalu kosong (bebas block).
  // Test-nya tetap dijaga untuk Sprint 3 saat kepadatan (wave x2/x3) naik.
  return out;
}
