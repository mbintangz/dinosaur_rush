import { CONFIG } from './config';
import { DINOS, SA_METER_MAX, type AttackDef, type DinoId } from './dinos';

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
  readonly dino: DinoId;
  /** Waktu sejak mulai BA, null kalau nggak aktif. */
  readonly baT: number | null;
  /** Sisa cooldown BA (detik), 0 = siap. */
  readonly baCooldown: number;
  /** Waktu sejak mulai SA, null kalau nggak aktif. */
  readonly saT: number | null;
  /** Meter SA 0..SA_METER_MAX. */
  readonly meter: number;
}

export function createPlayer(dino: DinoId = 'bronto'): PlayerState {
  return {
    lane: 1,
    jumpT: null,
    duckT: null,
    stumbleT: null,
    hearts: CONFIG.maxHearts,
    dino,
    baT: null,
    baCooldown: 0,
    saT: null,
    meter: 0,
  };
}

/** Tap = BA (kalau cooldown habis), tahan = SA (kalau meter penuh, lalu meter reset). */
/** Field serangan yang dipakai bareng mode lane & mode bebas. */
export type AttackFields = Pick<PlayerState, 'dino' | 'baT' | 'baCooldown' | 'saT' | 'meter'>;

export function applyAttackCommand<P extends AttackFields>(p: P, c: 'ba' | 'sa'): { player: P; denied: boolean } {
  const def = DINOS[p.dino];
  if (c === 'ba') {
    if (p.baCooldown > 0 || p.baT !== null) return { player: p, denied: false };
    return { player: { ...p, baT: 0, baCooldown: def.ba.cooldown }, denied: false };
  }
  if (p.meter < SA_METER_MAX || p.saT !== null) return { player: p, denied: true };
  return { player: { ...p, saT: 0, meter: 0 }, denied: false };
}

export function activeAttack(p: AttackFields): { def: AttackDef; t: number; kind: 'ba' | 'sa' } | null {
  const def = DINOS[p.dino];
  if (p.saT !== null) return { def: def.sa, t: p.saT, kind: 'sa' };
  if (p.baT !== null) return { def: def.ba, t: p.baT, kind: 'ba' };
  return null;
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
      return applyAttackCommand(p, c).player;
  }
}

function tick(t: number | null, dt: number, duration: number): number | null {
  if (t === null) return null;
  const next = t + dt;
  return next >= duration ? null : next;
}

export function updatePlayer(p: PlayerState, dt: number): PlayerState {
  const def = DINOS[p.dino];
  return {
    ...p,
    jumpT: tick(p.jumpT, dt, CONFIG.jumpDuration),
    duckT: tick(p.duckT, dt, CONFIG.duckDuration),
    stumbleT: tick(p.stumbleT, dt, CONFIG.stumbleDuration),
    baT: tick(p.baT, dt, def.ba.duration),
    baCooldown: Math.max(0, p.baCooldown - dt),
    saT: tick(p.saT, dt, def.sa.duration),
  };
}

export function playerHeight(p: PlayerState): number {
  if (p.jumpT === null) return 0;
  return CONFIG.jumpHeight * Math.sin((Math.PI * p.jumpT) / CONFIG.jumpDuration);
}

export const isDucking = (p: PlayerState): boolean => p.duckT !== null;
export const isAirborne = (p: PlayerState): boolean => playerHeight(p) > CONFIG.airborneThreshold;
export const isStumbling = (p: PlayerState): boolean => p.stumbleT !== null;
