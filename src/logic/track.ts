import type { Lane } from './player';
import { createRng } from './rng';
import { WAVE_BREATHER, WAVE_INDICES, WAVES, waveBounds, type WaveIndex } from './waves';

/** block = harus pindah lane, low = lompati, high = nunduk di bawahnya, rock = batu pecah (bisa dihancurkan BA). */
export type ObstacleKind = 'block' | 'low' | 'high' | 'rock';

export const isBreakableByBa = (k: ObstacleKind): boolean => k === 'rock';

export interface Obstacle {
  readonly id: number;
  readonly lane: Lane;
  readonly z: number;
  readonly kind: ObstacleKind;
  readonly wave: WaveIndex;
}

const START_Z = 30;
const END_MARGIN = 30;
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

  for (const wave of WAVE_INDICES) {
    const spec = WAVES[wave];
    const { start, end } = waveBounds(length, wave);
    const first = Math.max(START_Z, start + (wave === 0 ? START_Z : WAVE_BREATHER));
    const last = Math.min(end, length - END_MARGIN);
    // Baris pertama wave ini juga dijaga jaraknya dari baris terakhir wave sebelumnya.
    const prevZ = out.length ? out[out.length - 1].z : -Infinity;
    for (let z = Math.max(Math.ceil(first), prevZ + spec.gapMin); z < last || (wave === 2 && z <= last); z += int(spec.gapMin, spec.gapMax)) {
      const count = rnd() < spec.pDouble ? 2 : 1;
      const lanes = [...LANES];
      for (let i = 0; i < count; i++) {
        const lane = lanes.splice(int(0, lanes.length - 1), 1)[0];
        out.push({ id: id++, lane, z, kind: pickKind(rnd()), wave });
      }
    }
  }
  // Maksimal 2 per baris & lane unik -> minimal satu lane selalu bebas block/rock.
  return out;
}
