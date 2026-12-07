import type { DinoId } from './dinos';
import type { ObstacleKind } from './track';

export type StageId = 'tutorial' | 'land' | 'dirt' | 'forest';
export type ThemeId = 'land' | 'dirt' | 'forest';

export interface StageDef {
  readonly id: Exclude<StageId, 'tutorial'>;
  readonly name: string;
  readonly short: string;
  /** Panjang stage (unit); di runSpeed 10 -> 90/135/180 dtk. */
  readonly length: number;
  readonly recommended: DinoId;
  readonly kindWeights: Readonly<Record<ObstacleKind, number>>;
  /** Tambahan peluang baris isi 2 rintangan di tiap wave (dibatasi 0.85). */
  readonly pDoubleBonus: number;
  readonly theme: ThemeId;
  /** Telur emas di track (≈1.6× target misi telur). */
  readonly eggCount: number;
  /** Batas waktu mode bebas (dtk). */
  readonly timeLimit: number;
}

/** Keputusan Rukia, Sprint 4. Kesulitan naik lewat panjang, campuran, dan baris ganda; kecepatan tetap. */
export const STAGES: Record<Exclude<StageId, 'tutorial'>, StageDef> = {
  land: {
    id: 'land',
    name: 'Stage 1 · Sungai & Padang Hijau',
    short: 'Sungai & Padang Hijau',
    length: 900,
    recommended: 'bronto',
    kindWeights: { rock: 30, block: 25, low: 25, high: 20 },
    pDoubleBonus: 0,
    theme: 'land',
    eggCount: 64,
    timeLimit: 120,
  },
  dirt: {
    id: 'dirt',
    name: 'Stage 2 · Danau Lumpur & Gurun',
    short: 'Danau Lumpur & Gurun',
    length: 1350,
    recommended: 'trex',
    kindWeights: { rock: 40, block: 25, low: 20, high: 15 },
    pDoubleBonus: 0.05,
    theme: 'dirt',
    eggCount: 96,
    timeLimit: 165,
  },
  forest: {
    id: 'forest',
    name: 'Stage 3 · Rawa & Hutan',
    short: 'Rawa & Hutan',
    length: 1800,
    recommended: 'stego',
    kindWeights: { rock: 25, block: 20, low: 25, high: 30 },
    pDoubleBonus: 0.1,
    theme: 'forest',
    eggCount: 128,
    timeLimit: 210,
  },
};

export const STAGE_ORDER: readonly StageId[] = ['tutorial', 'land', 'dirt', 'forest'];
export const isStageId = (x: unknown): x is StageId => typeof x === 'string' && (STAGE_ORDER as readonly string[]).includes(x);
