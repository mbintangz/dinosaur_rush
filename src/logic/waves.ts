/** 3 wave per stage, kepadatan x1 / x2 / x3 (keputusan Rukia, Sprint 3). */
export type WaveIndex = 0 | 1 | 2;

export interface WaveSpec {
  readonly gapMin: number;
  readonly gapMax: number;
  /** Peluang satu baris berisi 2 rintangan. */
  readonly pDouble: number;
}

export const WAVES: readonly [WaveSpec, WaveSpec, WaveSpec] = [
  { gapMin: 16, gapMax: 22, pDouble: 0.15 },
  { gapMin: 11, gapMax: 14, pDouble: 0.5 },
  { gapMin: 8, gapMax: 10, pDouble: 0.75 },
];

/** Jeda tanpa rintangan di awal wave 2 & 3 (selama banner "Wave N!"). */
export const WAVE_BREATHER = 20;
export const WAVE_INDICES: readonly WaveIndex[] = [0, 1, 2];

export function waveBounds(stageLength: number, i: WaveIndex): { start: number; end: number } {
  return { start: (i * stageLength) / 3, end: ((i + 1) * stageLength) / 3 };
}

export function waveAt(stageLength: number, distance: number): WaveIndex {
  const i = Math.floor((distance / stageLength) * 3);
  return (i < 0 ? 0 : i > 2 ? 2 : i) as WaveIndex;
}
