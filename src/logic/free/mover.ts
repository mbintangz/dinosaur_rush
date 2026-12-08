import { CONFIG } from '../config';
import { DINOS, type DinoId } from '../dinos';
import { activeAttack, applyAttackCommand } from '../common';
import { FREE } from './config';
import type { RallyMap } from './map';

export type FreeAction = 'jump' | 'slide' | 'ba' | 'sa';

export interface FreePlayer {
  readonly x: number;
  readonly z: number;
  /** Radian, 0 = +z, positif = belok ke kanan layar (+x). */
  readonly heading: number;
  readonly speed: number;
  /** Detik sejak jempol dilepas (0 selama ditekan). */
  readonly coastT: number;
  readonly jumpT: number | null;
  readonly slideT: number | null;
  readonly stumbleT: number | null;
  readonly hearts: number;
  readonly dino: DinoId;
  readonly baT: number | null;
  readonly baCooldown: number;
  readonly saT: number | null;
  readonly meter: number;
}

export interface SteerInput {
  readonly active: boolean;
  readonly ax: number;
}

export function createFreePlayer(dino: DinoId): FreePlayer {
  return {
    x: 0,
    z: 0,
    heading: 0,
    speed: 0,
    coastT: FREE.coastTime + FREE.stopTime,
    jumpT: null,
    slideT: null,
    stumbleT: null,
    hearts: CONFIG.maxHearts,
    dino,
    baT: null,
    baCooldown: 0,
    saT: null,
    meter: 0,
  };
}

const tick = (t: number | null, dt: number, dur: number) => (t === null ? null : t + dt >= dur ? null : t + dt);

/** Satu langkah gerak: belok, akselerasi/coast/berhenti, maju, clamp ke jalur, timer aksi. */
export function steer(p: FreePlayer, inp: SteerInput, map: RallyMap, waveFactor: number, dt: number): FreePlayer {
  const atk = activeAttack(p);
  const full = FREE.runSpeed * waveFactor;
  const cruise = full * (atk?.def.speedFactor ?? 1) * (p.stumbleT !== null ? CONFIG.stumbleSpeedFactor : 1);
  const ax = Math.abs(inp.ax) < FREE.deadzone ? 0 : Math.max(-1, Math.min(1, inp.ax));

  let { speed, heading, coastT } = p;
  if (inp.active) {
    coastT = 0;
    speed = Math.min(cruise, speed + (full / FREE.accelTime) * dt);
    heading += ax * FREE.turnRate * dt;
  } else {
    coastT += dt;
    if (coastT <= FREE.coastTime) speed = Math.min(speed, cruise);
    else speed = Math.max(0, Math.min(speed, cruise) - (full / FREE.stopTime) * dt);
  }

  const pos = map.clamp(p.x + Math.sin(heading) * speed * dt, p.z + Math.cos(heading) * speed * dt, FREE.playerRadius);
  const def = DINOS[p.dino];
  return {
    ...p,
    x: pos.x,
    z: pos.z,
    heading,
    speed,
    coastT,
    jumpT: tick(p.jumpT, dt, CONFIG.jumpDuration),
    slideT: tick(p.slideT, dt, FREE.slideDuration),
    stumbleT: tick(p.stumbleT, dt, CONFIG.stumbleDuration),
    baT: tick(p.baT, dt, def.ba.duration),
    baCooldown: Math.max(0, p.baCooldown - dt),
    saT: tick(p.saT, dt, def.sa.duration),
  };
}

/** Lompat (tanpa double jump), sliding (batalin lompat), BA/SA lewat applyAttackCommand. Nggak nyentuh coast. */
export function applyFreeAction(p: FreePlayer, a: FreeAction): { player: FreePlayer; denied: boolean } {
  switch (a) {
    case 'jump':
      return { player: p.jumpT !== null ? p : { ...p, jumpT: 0, slideT: null }, denied: false };
    case 'slide':
      return { player: { ...p, jumpT: null, slideT: 0 }, denied: false };
    default:
      return applyAttackCommand(p, a);
  }
}

export const freeHeight = (p: FreePlayer): number =>
  p.jumpT === null ? 0 : CONFIG.jumpHeight * Math.sin((Math.PI * p.jumpT) / CONFIG.jumpDuration);
export const isAirborneFree = (p: FreePlayer): boolean => freeHeight(p) > CONFIG.airborneThreshold;
export const isSlidingFree = (p: FreePlayer): boolean => p.slideT !== null;
