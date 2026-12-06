import { CONFIG } from './config';
import {
  applyCommand,
  createPlayer,
  isAirborne,
  isDucking,
  isStumbling,
  updatePlayer,
  type Command,
  type PlayerState,
} from './player';
import { generateTrack, type Obstacle } from './track';

export type Status = 'running' | 'paused' | 'countdown' | 'gameover' | 'finished';

export interface GameEvent {
  readonly type: 'hit' | 'gameover' | 'finished';
}

export interface GameState {
  readonly seed: number;
  readonly stageLength: number;
  readonly distance: number;
  readonly player: PlayerState;
  readonly obstacles: readonly Obstacle[];
  readonly status: Status;
  /** Rintangan yang sudah "terpakai" (kena atau dilewati saat kebal), tiap id cuma sekali. */
  readonly hitIds: ReadonlySet<number>;
  /** Sisa waktu hitung mundur (detik) saat status 'countdown'. */
  readonly countdownT: number;
}

/** Setengah lebar zona tabrakan di sumbu z. */
const HIT_RANGE = 0.8;

export function createGame(seed: number, stageLength: number = CONFIG.stageLength): GameState {
  return {
    seed,
    stageLength,
    distance: 0,
    player: createPlayer(),
    obstacles: generateTrack(seed, stageLength),
    status: 'running',
    hitIds: new Set(),
    countdownT: 0,
  };
}

const COUNTDOWN_TOTAL = CONFIG.countdownStep * CONFIG.countdownSteps;

/** Masuk hitung mundur 3-2-1: game beku & input diabaikan sampai selesai. */
export function startCountdown(s: GameState): GameState {
  if (s.status === 'gameover' || s.status === 'finished') return s;
  return { ...s, status: 'countdown', countdownT: COUNTDOWN_TOTAL };
}

/** Angka yang ditampilkan (3, 2, 1), atau null kalau bukan hitung mundur. */
export function countdownValue(s: GameState): number | null {
  if (s.status !== 'countdown') return null;
  return Math.max(1, Math.ceil(s.countdownT / CONFIG.countdownStep - 1e-9));
}

function avoids(p: PlayerState, o: Obstacle): boolean {
  switch (o.kind) {
    case 'low':
      return isAirborne(p);
    case 'high':
      return isDucking(p);
    case 'block':
      return false;
  }
}

export function stepGame(
  s: GameState,
  rawDt: number,
  commands: readonly Command[],
): { state: GameState; events: GameEvent[] } {
  if (s.status === 'countdown') {
    const left = s.countdownT - Math.min(Math.max(rawDt, 0), CONFIG.maxDt);
    return left > 0
      ? { state: { ...s, countdownT: left }, events: [] }
      : { state: { ...s, countdownT: 0, status: 'running' }, events: [] };
  }
  if (s.status !== 'running') return { state: s, events: [] };

  const dt = Math.min(Math.max(rawDt, 0), CONFIG.maxDt);
  let player = commands.reduce(applyCommand, s.player);
  const speed = CONFIG.runSpeed * (isStumbling(player) ? CONFIG.stumbleSpeedFactor : 1);
  const distance = s.distance + speed * dt;
  player = updatePlayer(player, dt);

  const events: GameEvent[] = [];
  let hitIds = s.hitIds;
  let status: Status = s.status;

  for (const o of s.obstacles) {
    if (o.z - distance > HIT_RANGE) break; // obstacles terurut berdasarkan z
    if (o.lane !== player.lane || hitIds.has(o.id) || Math.abs(o.z - distance) >= HIT_RANGE) continue;
    if (avoids(player, o)) continue;

    hitIds = new Set(hitIds).add(o.id);
    // Saat kesandung kebal: rintangan yang ditabrak cuma "dihabiskan", nyawa nggak berkurang.
    if (isStumbling(player)) continue;
    player = { ...player, hearts: player.hearts - 1, stumbleT: 0, jumpT: null, duckT: null };
    events.push({ type: 'hit' });
    if (player.hearts <= 0) {
      status = 'gameover';
      events.push({ type: 'gameover' });
      break;
    }
  }

  if (status === 'running' && distance >= s.stageLength) {
    status = 'finished';
    events.push({ type: 'finished' });
  }

  return {
    state: { ...s, distance: Math.min(distance, s.stageLength), player, hitIds, status },
    events,
  };
}

export function setPaused(s: GameState, paused: boolean): GameState {
  if (paused && (s.status === 'running' || s.status === 'countdown')) return { ...s, status: 'paused', countdownT: 0 };
  // Lanjut dari jeda selalu lewat hitung mundur.
  if (!paused && s.status === 'paused') return startCountdown(s);
  return s;
}

export function progress(s: GameState): number {
  return Math.min(1, Math.max(0, s.distance / s.stageLength));
}
