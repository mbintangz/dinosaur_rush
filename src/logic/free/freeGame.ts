import { CONFIG } from '../config';
import { DINOS, METER_PER_PASS, METER_PER_ROCK, SA_METER_MAX, type AttackDef, type DinoId } from '../dinos';
import { strikesNow, type RunStats, type Status } from '../common';
import type { RunResult } from '../missions';
import { activeAttack } from '../common';
import { STAGES, type StageId } from '../stages';
import { waveAt, waveBounds, type WaveIndex } from '../waves';
import { blocks, circleHitsBox, type FreeObstacle } from './collide';
import { FREE, FREE_WAVES } from './config';
import { FREE_EGG_SET, generateField, generateFreeEggs, type FreeEgg } from './field';
import { createMap, type RallyMap } from './map';
import { applyFreeAction, createFreePlayer, isAirborneFree, isSlidingFree, steer, type FreeAction, type FreePlayer } from './mover';

export type FreeStatus = Status | 'timeUp';
export type FreeStageId = Exclude<StageId, 'tutorial'>;

/** eggs sudah termasuk bonus set x2; sets = jumlah set lengkap. */
export interface FreeRunStats extends RunStats {
  readonly sets: number;
}

export interface FreeEvent {
  readonly type:
    | 'hit'
    | 'break'
    | 'egg'
    | 'waveStart'
    | 'waveFailed'
    | 'finished'
    | 'timeUp'
    | 'baStart'
    | 'saStart'
    | 'saDenied'
    | 'bigHead'
    | 'setComplete'
    | 'tutorialPrompt'
    | 'tutorialStepDone'
    | 'tutorialDone';
  /** tutorialPrompt / tutorialStepDone: index step. */
  readonly step?: number;
  /** setComplete: nomor set. */
  readonly set?: number;
  /** bigHead: lama kepala raksasa (dtk). */
  readonly t?: number;
  readonly x?: number;
  readonly z?: number;
  readonly wave?: WaveIndex;
  readonly obstacleId?: number;
  readonly eggId?: number;
}

export interface FreeInput {
  readonly active: boolean;
  readonly ax: number;
  readonly actions: readonly FreeAction[];
}

export interface FreeSnapshot {
  readonly wave: WaveIndex;
  readonly z: number;
  readonly meter: number;
  readonly timeLeft: number;
  readonly hitIds: ReadonlySet<number>;
  readonly brokenIds: ReadonlySet<number>;
  readonly passedCount: number;
  readonly collected: ReadonlySet<number>;
  readonly eggs: number;
  readonly rocks: number;
  readonly sets: number;
}

/** Satu baris tutorial: lulus kalau maxZ > end tanpa nabrak (coins: set harus lengkap). */
export interface FreeTutorialRow {
  readonly id: string;
  readonly z: number;
  readonly end: number;
  readonly ids: readonly number[];
  readonly set?: number;
  readonly meter?: number;
}

export interface FreeTutorialState {
  readonly step: number;
  readonly prompted: boolean;
  readonly done: boolean;
  readonly rows: readonly FreeTutorialRow[];
  readonly promptAt: number;
}

export interface FreeGame {
  readonly seed: number;
  readonly stageId: StageId;
  readonly map: RallyMap;
  readonly obstacles: readonly FreeObstacle[];
  readonly eggs: readonly FreeEgg[];
  readonly player: FreePlayer;
  readonly status: FreeStatus;
  readonly countdownT: number;
  readonly timeLimit: number;
  readonly timeLeft: number;
  readonly wave: WaveIndex;
  readonly announcedWave: number;
  /** z terjauh yang pernah dicapai. Wave & meter lewat dihitung dari sini. */
  readonly maxZ: number;
  readonly hitIds: ReadonlySet<number>;
  readonly brokenIds: ReadonlySet<number>;
  /** Jumlah rintangan (terurut z) yang sudah dilewati maxZ. */
  readonly passedCount: number;
  readonly collected: ReadonlySet<number>;
  readonly runStats: FreeRunStats;
  readonly waveSnapshot: FreeSnapshot;
  readonly tutorial: FreeTutorialState | null;
}

/** Radius ambil telur (di luar radius pemain). */
const EGG_R = 0.5;
/** Rintangan cuma dicek di sekitar pemain (|dz| ≤ ini). */
const NEAR = 6;
/** dt mentah maksimal per panggilan (frame drop / tab balik). */
const MAX_FRAME = 0.25;
const COUNTDOWN_TOTAL = CONFIG.countdownStep * CONFIG.countdownSteps;

export function createFreeGame(seed: number, dino: DinoId, stage: FreeStageId, length?: number): FreeGame {
  const def = STAGES[stage];
  const map = createMap(seed, length ?? def.length);
  const obstacles = generateField(seed, map, def);
  return {
    seed,
    stageId: stage,
    map,
    obstacles,
    eggs: generateFreeEggs(seed, map, obstacles, def.eggCount),
    player: createFreePlayer(dino),
    status: 'running',
    countdownT: 0,
    timeLimit: def.timeLimit,
    timeLeft: def.timeLimit,
    wave: 0,
    announcedWave: -1,
    maxZ: 0,
    hitIds: new Set(),
    brokenIds: new Set(),
    passedCount: 0,
    collected: new Set(),
    runStats: { eggs: 0, rocks: 0, hits: 0, sets: 0 },
    waveSnapshot: { wave: 0, z: 0, meter: 0, timeLeft: def.timeLimit, hitIds: new Set(), brokenIds: new Set(), passedCount: 0, collected: new Set(), eggs: 0, rocks: 0, sets: 0 },
    tutorial: null,
  };
}

/** Index pertama dengan z ≥ zMin (list terurut z). */
function lowerBound<T extends { z: number }>(list: readonly T[], zMin: number): number {
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid].z < zMin) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function startFreeCountdown(s: FreeGame): FreeGame {
  if (s.status === 'finished' || s.status === 'timeUp') return s;
  return { ...s, status: 'countdown', countdownT: COUNTDOWN_TOTAL };
}

export function pauseFree(s: FreeGame): FreeGame {
  return s.status === 'running' || s.status === 'countdown' ? { ...s, status: 'paused', countdownT: 0 } : s;
}

export function resumeFree(s: FreeGame): FreeGame {
  return s.status === 'paused' ? startFreeCountdown(s) : s;
}

/** Ulangi dari awal wave yang gagal: posisi, rintangan, meter & timer balik ke snapshot, nyawa penuh, lalu 3-2-1. */
export function retryFreeWave(s: FreeGame): FreeGame {
  if (s.status !== 'waveFailed') return s;
  const snap = s.waveSnapshot;
  return {
    ...s,
    player: { ...createFreePlayer(s.player.dino), x: s.map.centerX(snap.z), z: snap.z, meter: snap.meter },
    maxZ: snap.z,
    timeLeft: snap.timeLeft,
    hitIds: snap.hitIds,
    brokenIds: snap.brokenIds,
    passedCount: snap.passedCount,
    collected: snap.collected,
    runStats: { ...s.runStats, eggs: snap.eggs, rocks: snap.rocks, sets: snap.sets },
    wave: snap.wave,
    announcedWave: snap.wave - 1,
    status: 'countdown',
    countdownT: COUNTDOWN_TOTAL,
  };
}

/** Overlap minimal (u) ke samping supaya rintangan dihitung kena (rintangan cuma nyerempet = nggak pecah). */
const MIN_OVERLAP = 0.5;

/** Rintangan kena area serangan: box di depan heading (maju reachMin..reachAhead) atau lingkaran di sekeliling dino. */
export function inAttackArea(p: Pick<FreePlayer, 'x' | 'z' | 'heading'>, o: FreeObstacle, def: AttackDef): boolean {
  const dx = o.x - p.x;
  const dz = o.z - p.z;
  if (def.area.kind === 'circle') {
    const ex = Math.max(Math.abs(dx) - o.hw, 0);
    const ez = Math.max(Math.abs(dz) - o.hd, 0);
    return Math.hypot(ex, ez) <= def.area.radius;
  }
  const s = Math.sin(p.heading);
  const c = Math.cos(p.heading);
  const fwd = dx * s + dz * c;
  const side = dx * c - dz * s;
  return fwd >= (def.reachMin ?? 0) && fwd <= def.reachAhead + o.hd && Math.abs(side) <= def.area.halfWidth + o.hw - MIN_OVERLAP;
}

/** Tutorial: waktu ×0.25 pas baris aktif tinggal ≤ 12 u (sampai lewat). Di luar itu 1. */
export const TUTORIAL_SLOW = { scale: 0.25, within: 12 } as const;
export function freeTimeScale(s: FreeGame): number {
  const row = s.tutorial?.rows[s.tutorial.step];
  if (!row) return 1;
  const d = row.z - s.player.z;
  return d <= TUTORIAL_SLOW.within && s.player.z <= row.end ? TUTORIAL_SLOW.scale : 1;
}

export function stepFree(s: FreeGame, inp: FreeInput, rawDt: number): { state: FreeGame; events: FreeEvent[] } {
  const raw = Math.min(Math.max(rawDt, 0), MAX_FRAME);
  if (s.status === 'countdown') {
    const left = s.countdownT - raw;
    return { state: left > 0 ? { ...s, countdownT: left } : { ...s, countdownT: 0, status: 'running' }, events: [] };
  }
  if (s.status !== 'running') return { state: s, events: [] };

  const frame = raw * freeTimeScale(s);
  const tut = s.tutorial;
  const events: FreeEvent[] = [];
  // tutorial: nggak ada timer kalah
  const timeLeft = tut ? s.timeLeft : s.timeLeft - frame;
  if (timeLeft <= 0) {
    events.push({ type: 'timeUp' });
    return { state: { ...s, timeLeft: 0, status: 'timeUp' }, events };
  }

  let player = s.player;
  for (const a of inp.actions) {
    const before = player;
    const r = applyFreeAction(player, a);
    player = r.player;
    if (r.denied) events.push({ type: 'saDenied' });
    else if (a === 'ba' && before.baT === null && player.baT === 0) events.push({ type: 'baStart' });
    else if (a === 'sa' && player.saT === 0) {
      events.push({ type: 'saStart' });
      if (player.dino === 'trex') events.push({ type: 'bigHead', t: DINOS.trex.sa.duration });
    }
  }

  const wf = FREE_WAVES[s.wave].speedFactor;
  const top = FREE.runSpeed * wf * 1.6;
  const n = Math.min(FREE.maxSubsteps, Math.max(1, Math.ceil((Math.max(player.speed, top) * frame) / FREE.maxStep)));
  const h = frame / n;
  const r = FREE.playerRadius;
  const length = s.map.length;

  let { hitIds, brokenIds, collected, maxZ, passedCount } = s;
  let { rocks, hits, sets } = s.runStats;
  let bonus = 0;
  let failed = false;
  let rewind = false;

  for (let i = 0; i < n && !failed; i++) {
    const atk = activeAttack(player);
    const prev = player;
    player = steer(player, inp, s.map, wf, h);
    const from = lowerBound(s.obstacles, player.z - NEAR);

    // serangan: pecahin rintangan di kotak depan heading
    if (atk && strikesNow(atk, atk.t, atk.t + h)) {
      for (let k = from; k < s.obstacles.length && s.obstacles[k].z <= player.z + NEAR; k++) {
        const o = s.obstacles[k];
        if (brokenIds.has(o.id) || hitIds.has(o.id)) continue;
        if (atk.def.breaks !== 'all' && o.kind !== 'rock') continue;
        if (!inAttackArea(prev, o, atk.def)) continue;
        brokenIds = new Set(brokenIds).add(o.id);
        if (o.kind === 'rock') rocks++;
        events.push({ type: 'break', obstacleId: o.id, x: o.x, z: o.z });
        if (atk.kind === 'ba') player = { ...player, meter: Math.min(SA_METER_MAX, player.meter + METER_PER_ROCK) };
      }
    }

    // tabrakan (SA kebal = lolos)
    const shield = atk?.kind === 'sa' && atk.def.invulnerable;
    if (!shield) {
      const air = isAirborneFree(player);
      const slide = isSlidingFree(player);
      for (let k = from; k < s.obstacles.length && s.obstacles[k].z <= player.z + NEAR; k++) {
        const o = s.obstacles[k];
        if (hitIds.has(o.id) || brokenIds.has(o.id) || !circleHitsBox(player.x, player.z, r, o) || !blocks(o, air, slide)) continue;
        if (tut) {
          // tutorial: nabrak = mundur, nyawa tetap
          rewind = true;
          break;
        }
        hitIds = new Set(hitIds).add(o.id);
        // kesandung = kebal: rintangan cuma "dihabiskan"
        if (player.stumbleT !== null) continue;
        player = { ...player, hearts: player.hearts - 1, stumbleT: 0, jumpT: null, slideT: null, baT: null };
        hits++;
        events.push({ type: 'hit', obstacleId: o.id, x: player.x, z: player.z });
        if (player.hearts <= 0) {
          failed = true;
          break;
        }
      }
    }
    if (failed || rewind) break;

    // telur, tinggi berapa pun
    for (let k = lowerBound(s.eggs, player.z - 1); k < s.eggs.length && s.eggs[k].z <= player.z + 1; k++) {
      const e = s.eggs[k];
      if (collected.has(e.id) || Math.hypot(e.x - player.x, e.z - player.z) >= r + EGG_R) continue;
      collected = new Set(collected).add(e.id);
      events.push({ type: 'egg', eggId: e.id, x: e.x, z: e.z });
      // set lengkap (5/5) = x2: +5 telur bonus
      const mates = s.eggs.filter((q) => q.set === e.set);
      if (mates.length === FREE_EGG_SET && mates.every((q) => collected.has(q.id))) {
        bonus += FREE_EGG_SET;
        sets++;
        events.push({ type: 'setComplete', set: e.set, x: e.x, z: e.z });
      }
    }

    // lewat bersih = +meter, sekali per rintangan
    maxZ = Math.max(maxZ, player.z);
    while (passedCount < s.obstacles.length && s.obstacles[passedCount].z + s.obstacles[passedCount].hd < maxZ - r) {
      const o = s.obstacles[passedCount++];
      if (!hitIds.has(o.id) && !brokenIds.has(o.id)) player = { ...player, meter: Math.min(SA_METER_MAX, player.meter + METER_PER_PASS) };
    }
  }

  let status: FreeStatus = s.status;
  let wave = s.wave;
  let announcedWave = s.announcedWave;
  let waveSnapshot = s.waveSnapshot;
  const runStats: FreeRunStats = { eggs: s.runStats.eggs + (collected.size - s.collected.size) + bonus, rocks, hits, sets };

  if (tut) {
    const t = tickTutorial(s, tut, { player, hitIds, brokenIds, collected, maxZ, runStats }, rewind, events);
    return { state: { ...s, ...t, timeLeft }, events };
  }
  if (failed) {
    status = 'waveFailed';
    events.push({ type: 'waveFailed', wave: s.wave });
  } else {
    const nowWave = waveAt(length, Math.min(maxZ, length - 1e-6));
    if (nowWave > announcedWave) {
      wave = nowWave;
      announcedWave = nowWave;
      events.push({ type: 'waveStart', wave });
      waveSnapshot = {
        wave,
        z: waveBounds(length, wave).start,
        meter: player.meter,
        timeLeft,
        hitIds,
        brokenIds,
        passedCount,
        collected,
        eggs: runStats.eggs,
        rocks: runStats.rocks,
        sets: runStats.sets,
      };
    }
    if (player.z >= length) {
      status = 'finished';
      events.push({ type: 'finished' });
    }
  }

  return {
    state: { ...s, player, status, timeLeft, wave, announcedWave, waveSnapshot, maxZ, hitIds, brokenIds, passedCount, collected, runStats },
    events,
  };
}

type TutorialPart = Pick<FreeGame, 'player' | 'hitIds' | 'brokenIds' | 'collected' | 'maxZ' | 'runStats'>;

/** Tutorial: mundur kalau nabrak / set telur bolong, lulus kalau baris kelewat, prompt pas mendekat. */
function tickTutorial(s: FreeGame, tut: FreeTutorialState, cur: TutorialPart, rewind: boolean, events: FreeEvent[]): TutorialPart & Pick<FreeGame, 'tutorial' | 'status'> {
  let { player, hitIds, brokenIds, collected, maxZ, runStats } = cur;
  let { step, prompted } = tut;
  const row = tut.rows[step];
  const setDone = row.set === undefined || s.eggs.filter((e) => e.set === row.set).every((e) => collected.has(e.id));
  if (maxZ > row.end && !setDone) rewind = true;
  if (rewind) {
    const z = row.z - 14;
    const ids = new Set(row.ids);
    const eggIds = new Set(s.eggs.filter((e) => e.set === row.set).map((e) => e.id));
    const keptEggs = new Set([...collected].filter((id) => !eggIds.has(id)));
    const lost = collected.size - keptEggs.size;
    player = { ...createFreePlayer(player.dino), x: s.map.centerX(z), z, meter: row.meter ?? player.meter };
    hitIds = new Set([...hitIds].filter((id) => !ids.has(id)));
    brokenIds = new Set([...brokenIds].filter((id) => !ids.has(id)));
    collected = keptEggs;
    maxZ = z;
    runStats = { ...runStats, eggs: runStats.eggs - lost };
    prompted = false;
  } else if (maxZ > row.end) {
    events.push({ type: 'tutorialStepDone', step });
    step++;
    prompted = false;
    const next = tut.rows[step];
    if (!next) {
      events.push({ type: 'tutorialDone' });
      return { player, hitIds, brokenIds, collected, maxZ, runStats, status: 'finished', tutorial: { ...tut, step, prompted, done: true } };
    }
    if (next.meter !== undefined) player = { ...player, meter: next.meter };
  }
  const active = tut.rows[step];
  if (!prompted && active.z - player.z <= tut.promptAt) {
    events.push({ type: 'tutorialPrompt', step });
    prompted = true;
  }
  return { player, hitIds, brokenIds, collected, maxZ, runStats, status: 'running', tutorial: { ...tut, step, prompted } };
}

/** Progres 0..1 buat HUD. */
export const freeProgress = (s: FreeGame): number => Math.min(1, s.maxZ / s.map.length);

/** Hasil run buat misi + save. */
export function freeResult(s: FreeGame): RunResult {
  const r = s.runStats;
  return { finished: s.status === 'finished', dino: s.player.dino, eggs: r.eggs, rocks: r.rocks, hits: r.hits, timeLeft: s.timeLeft };
}
