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
import { generateEggs, generateTrack, isBreakableByBa, type Egg, type Obstacle } from './track';
import { waveAt, waveBounds, type WaveIndex } from './waves';
import { STAGES, type StageId } from './stages';
import { TUTORIAL, TUTORIAL_STEPS, createTutorialState, tutorialStepZ, tutorialTrack, type TutorialState } from './tutorial';

/** 'gameover' disimpan buat mode lain nanti; sejak Sprint 3 nyawa habis = 'waveFailed'. */
export type Status = 'running' | 'paused' | 'countdown' | 'gameover' | 'waveFailed' | 'finished';

export interface GameEvent {
  readonly type:
    | 'hit'
    | 'gameover'
    | 'finished'
    | 'break'
    | 'baStart'
    | 'saStart'
    | 'saDenied'
    | 'waveStart'
    | 'waveFailed'
    | 'caught'
    | 'tutorialPrompt'
    | 'tutorialStepDone'
    | 'tutorialDone'
    | 'egg';
  readonly wave?: WaveIndex;
  /** Index step tutorial (event tutorial*). */
  readonly step?: number;
  readonly obstacleId?: number;
  readonly lane?: Lane;
  readonly z?: number;
  readonly eggId?: number;
}

/** Statistik satu run buat misi. hits nggak ikut di-reset saat retry wave. */
export interface RunStats {
  readonly eggs: number;
  readonly rocks: number;
  readonly hits: number;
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
  /** Mesin step tutorial; null di stage biasa. */
  readonly tutorial: TutorialState | null;
  readonly eggs: readonly Egg[];
  readonly collected: ReadonlySet<number>;
  readonly runStats: RunStats;
}

export interface WaveSnapshot {
  readonly wave: WaveIndex;
  readonly distance: number;
  readonly meter: number;
  readonly hitIds: ReadonlySet<number>;
  readonly brokenIds: ReadonlySet<number>;
  readonly passedCount: number;
  readonly collected: ReadonlySet<number>;
  readonly eggs: number;
  readonly rocks: number;
}

/** Setengah lebar zona tabrakan di sumbu z. */
const HIT_RANGE = 0.8;

export function createGame(seed: number, stageLength?: number, dino: DinoId = 'bronto', stage: StageId = 'land'): GameState {
  if (stage === 'tutorial') {
    const t = tutorialTrack();
    // announcedWave 0: tutorial nggak punya banner wave.
    return { ...baseGame(seed, t.length, dino, 'tutorial', t.obstacles), announcedWave: 0, tutorial: createTutorialState() };
  }
  const def = STAGES[stage];
  const length = stageLength ?? def.length;
  const obstacles = generateTrack(seed, length, def);
  return { ...baseGame(seed, length, dino, stage, obstacles), eggs: generateEggs(seed, obstacles, length, def.eggCount) };
}

function baseGame(seed: number, length: number, dino: DinoId, stage: StageId, obstacles: Obstacle[]): GameState {
  return {
    seed,
    stageId: stage,
    stageLength: length,
    distance: 0,
    player: createPlayer(dino),
    obstacles,
    status: 'running',
    hitIds: new Set(),
    brokenIds: new Set(),
    passedCount: 0,
    countdownT: 0,
    wave: 0,
    announcedWave: -1,
    waveSnapshot: { wave: 0, distance: 0, meter: 0, hitIds: new Set(), brokenIds: new Set(), passedCount: 0, collected: new Set(), eggs: 0, rocks: 0 },
    chaserGap: null,
    tutorial: null,
    eggs: [],
    collected: new Set(),
    runStats: { eggs: 0, rocks: 0, hits: 0 },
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
    collected: snap.collected,
    runStats: { ...s.runStats, eggs: snap.eggs, rocks: snap.rocks },
    player: { ...createPlayer(s.player.dino), meter: snap.meter },
    wave: snap.wave,
    announcedWave: snap.wave - 1, // banner wave muncul lagi
    chaserGap: snap.wave === 2 ? CHASER.startGap : null,
    status: 'countdown',
    countdownT: CONFIG.countdownStep * CONFIG.countdownSteps,
  };
}

/** Jalur kena yang sama untuk tabrakan & awan debu: maks 1 nyawa per step (kesandung = kebal). */
/** `force` = tetap kena walau lagi kebal kesandung (awan meteor, QA S2–5 M1). */
function applyHit(player: PlayerState, events: GameEvent[], free = false, force = false): { player: PlayerState; failed: boolean } {
  if (isStumbling(player) && !force) return { player, failed: false };
  // Tutorial: efek kena tetap ada, nyawa nggak berkurang.
  const p = { ...player, hearts: player.hearts - (free ? 0 : 1), stumbleT: 0, jumpT: null, duckT: null, baT: null };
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
export function countdownValue(s: { readonly status: string; readonly countdownT: number }): number | null {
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

export type Attack = NonNullable<ReturnType<typeof activeAttack>>;

function targetLanes(lane: Lane, atk: Attack): Lane[] {
  if (atk.def.lanes === 'self') return [lane];
  return ([lane - 1, lane, lane + 1].filter((l) => l >= 0 && l <= 2) as Lane[]);
}

/** Apakah serangan "kena" di step ini: terus-menerus, atau saat waktu serangan melewati momen strike. */
export function strikesNow(atk: Attack, t0: number, t1: number): boolean {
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
    if (rel < (atk.def.reachMin ?? 0) || broken.has(o.id) || !lanes.includes(o.lane)) continue;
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

  let tut = s.tutorial;
  const dt = Math.min(Math.max(rawDt, 0), CONFIG.maxDt) * (tut ? tut.timeScale : 1);
  const events: GameEvent[] = [];

  // 1. gerak, lalu serangan (tutorial: input yang benar menyelesaikan step)
  let player = s.player;
  let cmds = commands;
  if (tut && !tut.done) {
    const r = tutorialCommands(tut, s.distance, player.lane, commands, events);
    tut = r.tut;
    cmds = r.commands;
  }
  for (const c of cmds) {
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
  let distance = s.distance + speed * dt;
  let chaserGap = s.chaserGap;
  if (tut) {
    const r = stepTutorial(tut, distance, dt, player, events);
    tut = r.tut;
    distance = r.distance;
    player = r.player;
    chaserGap = r.chaserGap ?? null;
  }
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
      const r = applyHit(player, events, tut !== null);
      player = r.player;
      if (r.failed) {
        failed = true;
        break;
      }
    }
  }

  // 5. lewat bersih = +meter (sekali per rintangan), sekalian hitung pemulihan jarak awan
  let passedCount = s.passedCount;
  let chaserBonus = 0;
  while (passedCount < s.obstacles.length && s.obstacles[passedCount].z < distance - HIT_RANGE) {
    const o = s.obstacles[passedCount++];
    if (!hitIds.has(o.id) && !brokenIds.has(o.id)) {
      player = { ...player, meter: Math.min(SA_METER_MAX, player.meter + METER_PER_PASS) };
      chaserBonus += CHASER.passBonus;
    }
  }
  for (const e of events) {
    if (e.type !== 'break') continue;
    const kind = s.obstacles.find((o) => o.id === e.obstacleId)?.kind;
    chaserBonus += kind === 'rock' ? CHASER.rockBonus : CHASER.passBonus;
  }

  // 5b. awan debu (wave 3): maju terus; ketangkep = -1 nyawa walau lagi kebal kesandung
  if (chaserGap !== null && !failed && !tut) {
    const c = stepChaser(chaserGap, speed, dt, chaserBonus);
    chaserGap = c.gap;
    if (c.caught) {
      events.push({ type: 'caught' });
      // kena rintangan + ketangkep di step yang sama = 1 nyawa aja
      const hitNow = events.some((e) => e.type === 'hit');
      const r = applyHit(player, events, false, !hitNow);
      player = r.player;
      failed = r.failed;
    }
  }
  if (failed) {
    status = 'waveFailed';
    events.push({ type: 'waveFailed', wave: s.wave });
  }

  // 4c. telur emas: lajur sama & |dz| < 0.8, tinggi berapa pun (ramah anak)
  let collected = s.collected;
  if (!failed) {
    for (const e of s.eggs) {
      if (e.z - distance >= HIT_RANGE) break;
      if (e.lane !== player.lane || collected.has(e.id) || distance - e.z >= HIT_RANGE) continue;
      collected = new Set(collected).add(e.id);
      events.push({ type: 'egg', eggId: e.id });
    }
  }
  let rocks = s.runStats.rocks;
  let hits = s.runStats.hits;
  for (const e of events) {
    if (e.type === 'break' && s.obstacles.find((o) => o.id === e.obstacleId)?.kind === 'rock') rocks++;
    else if (e.type === 'hit' || e.type === 'caught') hits++;
  }
  const runStats: RunStats = { eggs: s.runStats.eggs + (collected.size - s.collected.size), rocks, hits };

  // 6. pergantian wave (sekali per wave), simpan snapshot buat retry
  let wave = s.wave;
  let announcedWave = s.announcedWave;
  let waveSnapshot = s.waveSnapshot;
  const nowWave = tut ? s.wave : status === 'running' ? waveAt(s.stageLength, Math.min(distance, s.stageLength - 1e-6)) : s.wave;
  if (nowWave > announcedWave) {
    wave = nowWave;
    announcedWave = nowWave;
    events.push({ type: 'waveStart', wave });
    if (wave === 2 && s.chaserGap === null) chaserGap = CHASER.startGap;
    waveSnapshot = {
      wave,
      distance: waveBounds(s.stageLength, wave).start,
      meter: player.meter,
      hitIds,
      brokenIds,
      passedCount,
      collected,
      eggs: runStats.eggs,
      rocks: runStats.rocks,
    };
  }

  if (status === 'running' && distance >= s.stageLength && (!tut || tut.done)) {
    status = 'finished';
    events.push({ type: 'finished' });
    if (tut) events.push({ type: 'tutorialDone' });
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
      tutorial: tut,
      collected,
      runStats,
    },
    events,
  };
}

/**
 * Input benar di step tutorial: geser lajur langsung jalan; lompat/nunduk/serang disimpan lalu
 * dijalankan otomatis di titik tahan supaya pasti lolos.
 */
function tutorialCommands(
  t: TutorialState,
  distance: number,
  startLane: number,
  commands: readonly Command[],
  events: GameEvent[],
): { tut: TutorialState; commands: readonly Command[] } {
  let tut = t;
  let lane = startLane;
  const out: Command[] = [];
  const expects = TUTORIAL_STEPS[tut.step].expects;
  const step = TUTORIAL_STEPS[tut.step];
  for (const c of commands) {
    // step geser: abaikan geser yang balik ke lajur rintangan sebelum rintangannya lewat
    if (step.id === 'lane' && (c === 'left' || c === 'right') && distance < tutorialStepZ(tut.step) + HIT_RANGE) {
      const to = Math.max(0, Math.min(2, lane + (c === 'left' ? -1 : 1)));
      if (step.obstacles.some((o) => o.lane === to)) continue;
      lane = to;
    }
    if (tut.prompted && !tut.satisfied && expects?.includes(c)) {
      events.push({ type: 'tutorialStepDone', step: tut.step });
      if (c === 'left' || c === 'right') {
        tut = { ...tut, satisfied: true, timeScale: 1 };
        out.push(c);
      } else tut = { ...tut, satisfied: true, pending: c };
    } else out.push(c);
  }
  if (tut.pending && distance >= tutorialStepZ(tut.step) - TUTORIAL.holdAhead - 1e-6) {
    out.push(tut.pending);
    tut = { ...tut, pending: null, timeScale: 1 };
  }
  return { tut, commands: out };
}

/** Prompt, perlambatan, tahan sebelum rintangan, dan pindah step. */
function stepTutorial(
  t: TutorialState,
  distance: number,
  dt: number,
  player: PlayerState,
  events: GameEvent[],
): { tut: TutorialState; distance: number; player: PlayerState; chaserGap?: number } {
  if (t.done) return { tut: t, distance, player };
  const step = TUTORIAL_STEPS[t.step];
  const z = tutorialStepZ(t.step);
  let tut = t;
  let chaserGap: number | undefined;

  // Belum dijawab benar: berhenti sebelum rintangan, jadi nggak bisa kelewat (nggak pernah softlock).
  if (step.expects && (!tut.satisfied || tut.pending)) distance = Math.min(distance, z - TUTORIAL.holdAhead);

  if (!tut.prompted && distance >= z - TUTORIAL.promptAhead) {
    tut = { ...tut, prompted: true, timeScale: step.expects ? TUTORIAL.slowScale : 1, stepT: 0 };
    if (step.setMeter !== undefined) player = { ...player, meter: step.setMeter };
    events.push({ type: 'tutorialPrompt', step: tut.step });
    // QA S2–5 L1: step geser, dino udah di lajur aman → langsung lulus
    if (step.id === 'lane' && !step.obstacles.some((o) => o.lane === player.lane)) {
      tut = { ...tut, satisfied: true, timeScale: 1 };
      events.push({ type: 'tutorialStepDone', step: tut.step });
    }
  } else if (tut.prompted) tut = { ...tut, stepT: tut.stepT + dt };

  if (step.expects === null && tut.prompted && !tut.satisfied) {
    if (tut.stepT >= TUTORIAL.autoStepTime) {
      tut = { ...tut, satisfied: true };
      events.push({ type: 'tutorialStepDone', step: tut.step });
    } else chaserGap = TUTORIAL.chaserShowGap;
  }

  // Lanjut ke step berikutnya setelah rintangan step ini terlewati.
  if (tut.satisfied && (step.obstacles.length === 0 || distance > z + HIT_RANGE)) {
    const next = tut.step + 1;
    tut = next >= TUTORIAL_STEPS.length
      ? { ...tut, done: true, timeScale: 1 }
      : { ...createTutorialState(), step: next };
  }
  return { tut, distance, player, chaserGap };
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
