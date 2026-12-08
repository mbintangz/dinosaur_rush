/** 3 wave per stage (sepertiga panjang). Kepadatan mode bebas ada di free/config FREE_WAVES. */
export type WaveIndex = 0 | 1 | 2;

export const WAVE_INDICES: readonly WaveIndex[] = [0, 1, 2];

export function waveBounds(stageLength: number, i: WaveIndex): { start: number; end: number } {
  return { start: (i * stageLength) / 3, end: ((i + 1) * stageLength) / 3 };
}

export function waveAt(stageLength: number, distance: number): WaveIndex {
  const i = Math.floor((distance / stageLength) * 3);
  return (i < 0 ? 0 : i > 2 ? 2 : i) as WaveIndex;
}
