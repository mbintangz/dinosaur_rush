import { CHASER, stepChaser } from './chaser';
import { CONFIG } from './config';
import { METER_PER_PASS, METER_PER_ROCK, SA_METER_MAX, type DinoId } from './dinos';
import {
  activeAttack,
  applyAttackCommand,
  applyCommand,
  createPlayer,
  isAirborne,
  isDucking,
  isStumbling,
  updatePlayer,
  type Command,
  type Lane,
  type PlayerState,
} from './player';
import { generateTrack, isBreakableByBa, type Obstacle } from './track';
import { waveAt, waveBounds, type WaveIndex } from './waves';
import { STAGES, type StageId } from './stages';

/** 'gameover' disimpan buat mode lain nanti; sejak Sprint 3 nyawa habis = 'waveFailed'. */
export type Status = 'running' | 'paused' | 'countdown' | 'gameover' | 'waveFailed' | 'finished';

export interface GameEvent {
  readonly type: 'hit' | 'gameover' | 'finished' | 'break' | 'baStart' | 'saStart' | 'saDenied' | 'waveStart' | 'waveFailed' | 'caught';
  readonly wave?: WaveIndex;
  readonly obstacleId?: number;
  readonly lane?: Lane;
  readonly z?: number;
}

export interface GameState {
  readonly seed: number;
  readonly stageId: StageId;
  readonly stageLength: number;
  readonly distance: number;
  readonly player: PlayerState;
  readonly obstacles: readonly Obstacle[];
  readonly status: Status;
  /** Rintangan yang sudah "terpakai" (kena atau dilewati saat kebal), tiap id cuma sekali. */
  readonly hitIds: ReadonlySet<number>;
  /** Rintangan yang sudah dihancurkan serangan. */
  readonly brokenIds: ReadonlySet<number>;
  /** Index (di obstacles yang terurut) rintangan berikutnya yang belum dilewati. */
  readonly passedCount: number;
  /** Sisa waktu hitung mundur (detik) saat status 'countdown'. */
  readonly countdownT: number;
  readonly wave: WaveIndex;
  /** Wave tertinggi yang sudah diumumkan (waveStart), -1 = belum ada. */
  readonly announcedWave: number;
  /** Kondisi di awal wave sekarang, buat "Coba lagi dari Wave N". */
  readonly waveSnapshot: WaveSnapshot;
  /** Jarak awan debu meteor ke dino (wave 3), null kalau nggak aktif. */
  readonly chaserGap: number | null;
}

export interface WaveSnapshot {
  readonly wave: WaveIndex;
  readonly distance: number;
  readonly meter: number;
  readonly hitIds: ReadonlySet<number>;
  readonly brokenIds: ReadonlySet<number>;
  readonly passedCount: number;
}

/** Setengah lebar zona tabrakan di sumbu z. */
const HIT_RANGE = 0.8;

export function createGame(seed: number, stageLength?: number, dino: DinoId = 'bronto', stage: StageId = 'land'): GameState {
  const def = stage === 'tutorial' ? null : STAGES[stage];
  const length = stageLength ?? def?.length ?? CONFIG.stageLength;
  return {
    seed,
    stageId: stage,
    stageLength: length,
    distance: 0,
    player: createPlayer(dino),
    obstacles: generateTrack(seed, length, def ?? {}),
    status: 'running',
    hitIds: new Set(),
    brokenIds: new Set(),
    passedCount: 0,
    countdownT: 0,
    wave: 0,
    announcedWave: -1,
    waveSnapshot: { wave: 0, distance: 0, meter: 0, hitIds: new Set(), brokenIds: new Set(), passedCount: 0 },
    chaserGap: null,
  };
}

/** Ulangi dari awal wave yang gagal: posisi, rintangan & meter balik ke snapshot, nyawa penuh, lalu 3-2-1. */
export function retryWave(s: GameState): GameState {
  if (s.status !== 'waveFailed') return s;
  const snap = s.waveSnapshot;
  return {
    ...s,
    distance: snap.distance,
    hitIds: snap.hitIds,
    brokenIds: snap.brokenIds,
    passedCount: snap.passedCount,
    player: { ...createPlayer(s.player.dino), meter: snap.meter },
    wave: snap.wave,
    announcedWave: snap.wave - 1, // banner wave muncul lagi
    chaserGap: snap.wave === 2 ? CHASER.startGap : null,
    status: 'countdown',
    countdownT: CONFIG.countdownStep * CONFIG.countdownSteps,
  };
}

/** Jalur kena yang sama untuk tabrakan & awan debu: maks 1 nyawa per step (kesandung = kebal). */
function applyHit(player: PlayerState, events: GameEvent[]): { player: PlayerState; failed: boolean } {
  if (isStumbling(player)) return { player, failed: false };
  const p = { ...player, hearts: player.hearts - 1, stumbleT: 0, jumpT: null, duckT: null, baT: null };
  events.push({ type: 'hit' });
  return { player: p, failed: p.hearts <= 0 };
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
    case 'rock':
      return false;
  }
}

type Attack = NonNullable<ReturnType<typeof activeAttack>>;

function targetLanes(lane: Lane, atk: Attack): Lane[] {
  if (atk.def.lanes === 'self') return [lane];
  return ([lane - 1, lane, lane + 1].filter((l) => l >= 0 && l <= 2) as Lane[]);
}

/** Apakah serangan "kena" di step ini: terus-menerus, atau saat waktu serangan melewati momen strike. */
function strikesNow(atk: Attack, t0: number, t1: number): boolean {
  if (atk.def.strikes === 'continuous') return true;
  return atk.def.strikes.some((s) => t0 <= s && s < t1);
}

function resolveBreaks(
  obstacles: readonly Obstacle[],
  distance: number,
  player: PlayerState,
  atk: Attack,
  t1: number,
  brokenIds: ReadonlySet<number>,
  events: GameEvent[],
): { brokenIds: ReadonlySet<number>; meterGain: number } {
  if (!strikesNow(atk, atk.t, t1)) return { brokenIds, meterGain: 0 };
  const lanes = targetLanes(player.lane, atk);
  let broken = brokenIds;
  let meterGain = 0;
  for (const o of obstacles) {
    const rel = o.z - distance;
    if (rel > atk.def.reachAhead) break;
    if (rel < 0 || broken.has(o.id) || !lanes.includes(o.lane)) continue;
    if (atk.def.breaks !== 'all' && !isBreakableByBa(o.kind)) continue;
    broken = new Set(broken).add(o.id);
    events.push({ type: 'break', obstacleId: o.id, lane: o.lane, z: o.z });
    if (atk.kind === 'ba') meterGain += METER_PER_ROCK;
  }
  return { brokenIds: broken, meterGain };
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
  const events: GameEvent[] = [];

  // 1. gerak, lalu serangan
  let player = s.player;
  for (const c of commands) {
    if (c === 'ba' || c === 'sa') {
      const before = player;
      const r = applyAttackCommand(player, c);
      player = r.player;
      if (r.denied) events.push({ type: 'saDenied' });
      else if (c === 'ba' && before.baT === null && player.baT === 0) events.push({ type: 'baStart' });
      else if (c === 'sa' && player.saT === 0) events.push({ type: 'saStart' });
    } else player = applyCommand(player, c);
  }

  // 2. maju
  const atk = activeAttack(player);
  const speed = CONFIG.runSpeed * (atk ? atk.def.speedFactor : 1) * (isStumbling(player) ? CONFIG.stumbleSpeedFactor : 1);
  const distance = s.distance + speed * dt;
  const prevPlayer = player;
  player = updatePlayer(player, dt);

  // 3. hancurkan
  let brokenIds = s.brokenIds;
  if (atk) {
    const t1 = atk.t + dt;
    const r = resolveBreaks(s.obstacles, distance, prevPlayer, atk, t1, brokenIds, events);
    brokenIds = r.brokenIds;
    if (r.meterGain) player = { ...player, meter: Math.min(SA_METER_MAX, player.meter + r.meterGain) };
  }

  // 4. tabrakan (SA yang kebal = nggak bisa kena)
  let hitIds = s.hitIds;
  let status: Status = s.status;
  let failed = false;
  const saShield = atk?.kind === 'sa' && atk.def.invulnerable;
  if (!saShield) {
    for (const o of s.obstacles) {
      if (o.z - distance > HIT_RANGE) break; // obstacles terurut berdasarkan z
      if (o.lane !== player.lane || hitIds.has(o.id) || brokenIds.has(o.id) || Math.abs(o.z - distance) >= HIT_RANGE) continue;
      if (avoids(player, o)) continue;

      hitIds = new Set(hitIds).add(o.id);
      // Saat kesandung kebal: rintangan yang ditabrak cuma "dihabiskan", nyawa nggak berkurang.
      const r = applyHit(player, events);
      player = r.player;
      if (r.failed) {
        failed = true;
        break;
      }
    }
  }

  // 4b. awan debu (wave 3): ikut kecepatan dino; ketangkep = kena
  let chaserGap = s.chaserGap;
  if (chaserGap !== null && !failed) {
    const c = stepChaser(chaserGap, speed, dt);
    chaserGap = c.gap;
    if (c.caught) {
      events.push({ type: 'caught' });
      const r = applyHit(player, events);
      player = r.player;
      failed = r.failed;
    }
  }
  if (failed) {
    status = 'waveFailed';
    events.push({ type: 'waveFailed', wave: s.wave });
  }

  // 5. lewat bersih = +meter (sekali per rintangan)
  let passedCount = s.passedCount;
  while (passedCount < s.obstacles.length && s.obstacles[passedCount].z < distance - HIT_RANGE) {
    const o = s.obstacles[passedCount++];
    if (!hitIds.has(o.id) && !brokenIds.has(o.id)) player = { ...player, meter: Math.min(SA_METER_MAX, player.meter + METER_PER_PASS) };
  }

  // 6. pergantian wave (sekali per wave), simpan snapshot buat retry
  let wave = s.wave;
  let announcedWave = s.announcedWave;
  let waveSnapshot = s.waveSnapshot;
  const nowWave = status === 'running' ? waveAt(s.stageLength, Math.min(distance, s.stageLength - 1e-6)) : s.wave;
  if (nowWave > announcedWave) {
    wave = nowWave;
    announcedWave = nowWave;
    events.push({ type: 'waveStart', wave });
    if (wave === 2 && s.chaserGap === null) chaserGap = CHASER.startGap;
    waveSnapshot = { wave, distance: waveBounds(s.stageLength, wave).start, meter: player.meter, hitIds, brokenIds, passedCount };
  }

  if (status === 'running' && distance >= s.stageLength) {
    status = 'finished';
    events.push({ type: 'finished' });
  }

  return {
    state: {
      ...s,
      distance: Math.min(distance, s.stageLength),
      player,
      hitIds,
      brokenIds,
      passedCount,
      status,
      wave,
      announcedWave,
      waveSnapshot,
      chaserGap,
    },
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
