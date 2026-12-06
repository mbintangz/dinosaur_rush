import { CONFIG } from './config';

export type Lane = 0 | 1 | 2;
export type Command = 'left' | 'right' | 'jump' | 'duck' | 'ba' | 'sa';

export interface PlayerState {
  readonly lane: Lane;
  /** Waktu sejak mulai lompat, null kalau di tanah. */
  readonly jumpT: number | null;
  /** Waktu sejak mulai nunduk, null kalau tidak nunduk. */
  readonly duckT: number | null;
  /** Waktu sejak kesandung, null kalau normal. Selama aktif: kebal & melambat. */
  readonly stumbleT: number | null;
  readonly hearts: number;
}

export function createPlayer(): PlayerState {
  return { lane: 1, jumpT: null, duckT: null, stumbleT: null, hearts: CONFIG.maxHearts };
}

const clampLane = (n: number): Lane => (n < 0 ? 0 : n > 2 ? 2 : n) as Lane;

export function applyCommand(p: PlayerState, c: Command): PlayerState {
  switch (c) {
    case 'left':
      return p.lane === 0 ? p : { ...p, lane: clampLane(p.lane - 1) };
    case 'right':
      return p.lane === 2 ? p : { ...p, lane: clampLane(p.lane + 1) };
    case 'jump':
      if (p.jumpT !== null) return p; // no double jump
      return { ...p, jumpT: 0, duckT: null };
    case 'duck':
      // Nunduk di udara = fast-fall: batalkan lompatan langsung nunduk.
      return { ...p, jumpT: null, duckT: 0 };
    case 'ba':
    case 'sa':
      return p; // dipakai mulai Sprint 2
  }
}

function tick(t: number | null, dt: number, duration: number): number | null {
  if (t === null) return null;
  const next = t + dt;
  return next >= duration ? null : next;
}

export function updatePlayer(p: PlayerState, dt: number): PlayerState {
  return {
    ...p,
    jumpT: tick(p.jumpT, dt, CONFIG.jumpDuration),
    duckT: tick(p.duckT, dt, CONFIG.duckDuration),
    stumbleT: tick(p.stumbleT, dt, CONFIG.stumbleDuration),
  };
}

export function playerHeight(p: PlayerState): number {
  if (p.jumpT === null) return 0;
  return CONFIG.jumpHeight * Math.sin((Math.PI * p.jumpT) / CONFIG.jumpDuration);
}

export const isDucking = (p: PlayerState): boolean => p.duckT !== null;
export const isAirborne = (p: PlayerState): boolean => playerHeight(p) > CONFIG.airborneThreshold;
export const isStumbling = (p: PlayerState): boolean => p.stumbleT !== null;
