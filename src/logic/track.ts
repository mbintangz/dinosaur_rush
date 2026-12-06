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
/** Bobot default jenis rintangan (total 100). */
export const DEFAULT_KIND_WEIGHTS: Readonly<Record<ObstacleKind, number>> = { rock: 30, block: 25, low: 25, high: 20 };
const KIND_ORDER: readonly ObstacleKind[] = ['rock', 'block', 'low', 'high'];
const MAX_P_DOUBLE = 0.85;

function pickKind(r: number, weights: Readonly<Record<ObstacleKind, number>>): ObstacleKind {
  const total = KIND_ORDER.reduce((a, k) => a + weights[k], 0);
  let acc = 0;
  for (const kind of KIND_ORDER) {
    acc += weights[kind] / total;
    if (r < acc) return kind;
  }
  return KIND_ORDER[KIND_ORDER.length - 1];
}

export interface TrackOptions {
  readonly kindWeights?: Readonly<Record<ObstacleKind, number>>;
  readonly pDoubleBonus?: number;
}

const LANES: readonly Lane[] = [0, 1, 2];

export function generateTrack(seed: number, length: number, opts: TrackOptions = {}): Obstacle[] {
  const weights = opts.kindWeights ?? DEFAULT_KIND_WEIGHTS;
  const bonus = opts.pDoubleBonus ?? 0;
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
      const count = rnd() < Math.min(MAX_P_DOUBLE, spec.pDouble + bonus) ? 2 : 1;
      const lanes = [...LANES];
      for (let i = 0; i < count; i++) {
        const lane = lanes.splice(int(0, lanes.length - 1), 1)[0];
        out.push({ id: id++, lane, z, kind: pickKind(rnd(), weights), wave });
      }
    }
  }
  // Maksimal 2 per baris & lane unik -> minimal satu lane selalu bebas block/rock.
  return out;
}
