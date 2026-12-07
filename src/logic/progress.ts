import { DINO_IDS, isDinoId, type DinoId } from './dinos';
import type { MissionStage } from './missions';
import type { StageId } from './stages';

/** Penyimpanan key-value (localStorage di main.ts, Map di tes). */
export interface KV {
  get(k: string): string | null;
  set(k: string, v: string): void;
  remove(k: string): void;
}

export const SAVE_KEY = 'dr.save.v1';
export const CORRUPT_KEY = 'dr.save.corrupt';
/** QA S2–5 L3: backup save rusak 3 slot (CORRUPT_KEY = terbaru, lalu `.1`, `.2`), isi JSON {at, raw}. */
export const CORRUPT_SLOTS = 3;
export const corruptKey = (i: number): string => (i === 0 ? CORRUPT_KEY : `${CORRUPT_KEY}.${i}`);
const OLD_DINO_KEY = 'dr.dino';
const OLD_TUTORIAL_KEY = 'dr.tutorialDone';

const MISSION_STAGES: readonly MissionStage[] = ['land', 'dirt', 'forest'];

export type QualitySetting = 'auto' | 'high' | 'low';
export type Tier = 'high' | 'mid' | 'low';

export interface Settings {
  readonly music: boolean;
  readonly sfx: boolean;
  readonly quality: QualitySetting;
  /** Tier hasil ukur FPS (diingat kalau quality 'auto'). */
  readonly tier?: Tier;
  /** Kurangi goyang kamera + getar mati (S13). */
  readonly reduceMotion?: boolean;
  /** Tombol BA/SA di kiri bawah (S13). */
  readonly leftHanded?: boolean;
}

export const DEFAULT_SETTINGS: Settings = { music: true, sfx: true, quality: 'auto', reduceMotion: false, leftHanded: false };

export interface SaveV1 {
  readonly version: 1;
  readonly stars: Readonly<Record<MissionStage, readonly boolean[]>>;
  readonly tutorialDone: boolean;
  readonly lastDino: DinoId;
  readonly bestEggs: Readonly<Record<MissionStage, number>>;
  /** Opsional di file (Sprint 6, tanpa naik versi); selalu terisi setelah loadSave. */
  readonly settings: Settings;
}

/** Keputusan Rukia: dino rekomendasi selalu kebuka sebelum stage-nya. */
export const UNLOCKS = {
  stage: { land: 0, dirt: 3, forest: 6 },
  dino: { bronto: 0, trex: 2, stego: 5 },
} as const;

export const freshSave = (): SaveV1 => ({
  version: 1,
  stars: { land: [false, false, false, false, false], dirt: [false, false, false, false, false], forest: [false, false, false, false, false] },
  tutorialDone: false,
  lastDino: 'bronto',
  bestEggs: { land: 0, dirt: 0, forest: 0 },
  settings: DEFAULT_SETTINGS,
});

function parseSettings(x: unknown): Settings {
  if (!isObj(x)) return DEFAULT_SETTINGS;
  const quality: QualitySetting = x.quality === 'high' || x.quality === 'low' ? x.quality : 'auto';
  const tier = x.tier === 'high' || x.tier === 'mid' || x.tier === 'low' ? x.tier : undefined;
  return {
    music: x.music !== false,
    sfx: x.sfx !== false,
    quality,
    ...(tier ? { tier } : {}),
    reduceMotion: x.reduceMotion === true,
    leftHanded: x.leftHanded === true,
  };
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Validasi longgar: field yang rusak diganti default, bukan bikin crash. */
function parseSave(raw: string): SaveV1 | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObj(data) || data.version !== 1) return null;
  const base = freshSave();
  const stars = { ...base.stars };
  const bestEggs = { ...base.bestEggs };
  for (const st of MISSION_STAGES) {
    const row = isObj(data.stars) ? data.stars[st] : undefined;
    if (Array.isArray(row)) stars[st] = base.stars[st].map((_, i) => row[i] === true);
    const be = isObj(data.bestEggs) ? data.bestEggs[st] : undefined;
    if (typeof be === 'number' && Number.isFinite(be) && be >= 0) bestEggs[st] = Math.floor(be);
  }
  return {
    version: 1,
    stars,
    bestEggs,
    tutorialDone: data.tutorialDone === true,
    lastDino: isDinoId(data.lastDino) ? data.lastDino : 'bronto',
    settings: parseSettings(data.settings),
  };
}

/** Baca save; migrasi key lama S2/S4; JSON rusak -> backup ke dr.save.corrupt lalu mulai baru. */
export function loadSave(kv: KV, now: () => string = () => new Date().toISOString()): SaveV1 {
  const raw = kv.get(SAVE_KEY);
  let save: SaveV1;
  if (raw === null) {
    const oldDino = kv.get(OLD_DINO_KEY);
    save = { ...freshSave(), lastDino: isDinoId(oldDino) ? oldDino : 'bronto', tutorialDone: kv.get(OLD_TUTORIAL_KEY) === '1' };
    if (oldDino !== null || kv.get(OLD_TUTORIAL_KEY) !== null) {
      writeSave(kv, save);
      kv.remove(OLD_DINO_KEY);
      kv.remove(OLD_TUTORIAL_KEY);
    }
    return save;
  }
  const parsed = parseSave(raw);
  if (parsed) return parsed;
  // QA S2–5 L2: save dari versi game yang lebih baru jangan ditimpa (baca-saja, minta update)
  if (isNewerSave(raw)) return freshSave();
  for (let i = CORRUPT_SLOTS - 1; i > 0; i--) {
    const prev = kv.get(corruptKey(i - 1));
    if (prev !== null) kv.set(corruptKey(i), prev);
  }
  kv.set(CORRUPT_KEY, JSON.stringify({ at: now(), raw }));
  save = freshSave();
  writeSave(kv, save);
  return save;
}

function isNewerSave(raw: string | null): boolean {
  if (raw === null) return false;
  try {
    const d: unknown = JSON.parse(raw);
    return isObj(d) && typeof d.version === 'number' && Number.isFinite(d.version) && d.version > 1;
  } catch {
    return false;
  }
}

/** Save di perangkat ini dibuat game versi lebih baru: game jalan baca-saja, tampilkan "Update game dulu ya". */
export const saveIsNewer = (kv: KV): boolean => isNewerSave(kv.get(SAVE_KEY));

export function writeSave(kv: KV, s: SaveV1): void {
  if (saveIsNewer(kv)) return;
  kv.set(SAVE_KEY, JSON.stringify(s));
}

export const totalStars = (s: SaveV1): number => MISSION_STAGES.reduce((n, st) => n + s.stars[st].filter(Boolean).length, 0);
export const stageStars = (s: SaveV1, st: MissionStage): number => s.stars[st].filter(Boolean).length;

export function isStageUnlocked(s: SaveV1, id: StageId): boolean {
  return id === 'tutorial' || totalStars(s) >= UNLOCKS.stage[id];
}

export function isDinoUnlocked(s: SaveV1, id: DinoId): boolean {
  return totalStars(s) >= UNLOCKS.dino[id];
}

export interface Unlock {
  readonly type: 'stage' | 'dino';
  readonly id: string;
}

/** Bintang = terbaik sepanjang masa (nggak pernah berkurang). newStars = index misi yang baru dapat bintang. */
export function applyResult(
  s: SaveV1,
  stage: MissionStage,
  results: readonly boolean[],
  eggs: number,
): { save: SaveV1; newStars: number[]; unlocked: Unlock[] } {
  const before = s.stars[stage];
  const newStars = results.flatMap((ok, i) => (ok && !before[i] ? [i] : []));
  const save: SaveV1 = {
    ...s,
    stars: { ...s.stars, [stage]: before.map((had, i) => had || results[i] === true) },
    bestEggs: { ...s.bestEggs, [stage]: Math.max(s.bestEggs[stage], eggs) },
  };
  const unlocked: Unlock[] = [];
  for (const st of MISSION_STAGES)
    if (!isStageUnlocked(s, st) && isStageUnlocked(save, st)) unlocked.push({ type: 'stage', id: st });
  for (const d of DINO_IDS) if (!isDinoUnlocked(s, d) && isDinoUnlocked(save, d)) unlocked.push({ type: 'dino', id: d });
  return { save, newStars, unlocked };
}
