// Penjadwal aktivitas idle (murni, tanpa DOM/Three). Spec: virtual-office-v2 "Aktivitas idle".
import { ROLES, type AgentState, type RoleId } from './types';

export type Activity = 'main_game' | 'kopi' | 'mi_instan' | 'ngobrol' | 'baca' | 'peregangan' | 'tidur';
export type Spot = 'sofa' | 'game' | 'kopi' | 'pantry' | 'rak' | 'jendela' | 'tengah' | 'desk';

export interface AgentPlan {
  readonly activity: Activity | 'desk';
  readonly spot: Spot;
  /** ms epoch mulai */
  readonly start: number;
  /** ms epoch selesai */
  readonly until: number;
  readonly partner?: RoleId;
}

export const ACTIVITIES: readonly Activity[] = ['main_game', 'kopi', 'mi_instan', 'ngobrol', 'baca', 'peregangan', 'tidur'];

export const ACTIVITY_SPOT: Record<Activity, Spot> = {
  main_game: 'game',
  kopi: 'kopi',
  mi_instan: 'pantry',
  ngobrol: 'tengah',
  baca: 'rak',
  peregangan: 'jendela',
  tidur: 'sofa',
};

/** durasi dalam detik [min, max] */
export const DURATION: Record<Activity, readonly [number, number]> = {
  main_game: [60, 150],
  kopi: [45, 90],
  mi_instan: [60, 120],
  ngobrol: [30, 75],
  baca: [45, 120],
  peregangan: [15, 30],
  tidur: [60, 180],
};

export const ACTIVITY_LABEL: Record<Activity, string> = {
  main_game: '🎮 main game',
  kopi: '☕ ngopi',
  mi_instan: '🍜 makan mi',
  ngobrol: '💬 ngobrol',
  baca: '📖 baca',
  peregangan: '🙆 peregangan',
  tidur: '😴 tidur',
};

const DAY_WEIGHT: Record<Activity, number> = { main_game: 3, kopi: 3, mi_instan: 2, ngobrol: 2, baca: 2, peregangan: 1, tidur: 0 };
const NIGHT_WEIGHT: Record<Activity, number> = { ...DAY_WEIGHT, kopi: 1, tidur: 3 };

export const SPOT_CAPACITY = 2;
export const STRETCH_MS = 10_000;
export const PARTNER_MIN_MS = 10_000;
export const LONG_IDLE_MS = 60 * 60_000;
const BLOCK_MS = 10 * 60_000;
const WIB_MS = 7 * 3600_000;

/** blok 10 menit WIB */
export const wibBlock = (now: Date): number => Math.floor((now.getTime() + WIB_MS) / BLOCK_MS);

function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const isSolo = (p: AgentPlan | undefined): p is AgentPlan & { activity: Activity } =>
  !!p && p.activity !== 'desk' && p.activity !== 'ngobrol';

/**
 * Rencana tiap agent. `states` = sumber kebenaran; `idleSince` (ms epoch, opsional) buat aturan tidur > 60 mnt.
 * Seed = role + blok 10 menit WIB + urutan (until rencana sebelumnya), jadi dua kali buka halaman di blok yang sama
 * dapat pilihan sama.
 */
export function planAgents(
  prev: Partial<Record<RoleId, AgentPlan | undefined>>,
  states: Record<RoleId, AgentState>,
  now: Date,
  night: boolean,
  idleSince: Partial<Record<RoleId, number>> = {},
): Record<RoleId, AgentPlan> {
  const t = now.getTime();
  const out: Partial<Record<RoleId, AgentPlan>> = {};
  const used = new Map<Spot, number>();
  const take = (s: Spot) => used.set(s, (used.get(s) ?? 0) + 1);
  const free = (s: Spot) => s === 'desk' || (used.get(s) ?? 0) < SPOT_CAPACITY;

  // 1) non-idle → meja
  for (const r of ROLES) {
    if (states[r] !== 'idle') out[r] = { activity: 'desk', spot: 'desk', start: t, until: t };
  }
  // 2) idle yang masih jalan dipertahankan (ngobrol hanya kalau pasangannya masih idle + ngobrol sama dia)
  for (const r of ROLES) {
    if (out[r]) continue;
    const p = prev[r];
    if (!p || p.activity === 'desk' || p.until <= t) continue;
    if (p.activity === 'ngobrol') {
      const q = p.partner ? prev[p.partner] : undefined;
      if (!p.partner || states[p.partner] !== 'idle' || !q || q.activity !== 'ngobrol' || q.partner !== r) continue;
    }
    out[r] = p;
    take(p.spot);
  }
  // 3) yang baru berdiri dari meja → peregangan wajib 10 dtk di tempat
  for (const r of ROLES) {
    if (out[r]) continue;
    if (prev[r]?.activity === 'desk') out[r] = { activity: 'peregangan', spot: 'desk', start: t, until: t + STRETCH_MS };
  }
  // 4) sisanya pilih aktivitas berbobot
  for (const r of ROLES) {
    if (out[r]) continue;
    const p = prev[r];
    const rnd = rng(hash(`${r}|${wibBlock(now)}|${p?.until ?? 0}`));
    const since = idleSince[r];
    const sleepy = night || (since !== undefined && t - since >= LONG_IDLE_MS);
    const weights = night ? NIGHT_WEIGHT : DAY_WEIGHT;
    const w = (a: Activity) => (a === 'tidur' && !night ? 1 : weights[a]);
    const partner = ROLES.find((o) => {
      if (o === r || states[o] !== 'idle') return false;
      const q = out[o];
      return isSolo(q) && q.activity !== 'tidur' && q.spot !== 'desk' && t - q.start >= PARTNER_MIN_MS && prev[o] === q;
    });
    const options = ACTIVITIES.filter((a) => {
      if (a === p?.activity) return false;
      if (a === 'tidur' && !sleepy) return false;
      if (a === 'ngobrol' && !partner) return false;
      return free(ACTIVITY_SPOT[a]) && w(a) > 0;
    });
    const total = options.reduce((s, a) => s + w(a), 0);
    let pick: Activity | null = null;
    let x = rnd() * total;
    for (const a of options) {
      x -= w(a);
      if (x < 0) {
        pick = a;
        break;
      }
    }
    pick ??= options[options.length - 1] ?? null;
    if (!pick) {
      // semua tempat penuh: peregangan di meja sendiri
      out[r] = { activity: 'peregangan', spot: 'desk', start: t, until: t + 15_000 };
      continue;
    }
    const [lo, hi] = DURATION[pick];
    const until = t + Math.round((lo + rnd() * (hi - lo)) * 1000);
    if (pick === 'ngobrol' && partner) {
      const old = out[partner]!;
      used.set(old.spot, (used.get(old.spot) ?? 1) - 1);
      out[partner] = { activity: 'ngobrol', spot: 'tengah', start: t, until, partner: r };
      take('tengah');
      out[r] = { activity: 'ngobrol', spot: 'tengah', start: t, until, partner };
      take('tengah');
    } else {
      out[r] = { activity: pick, spot: ACTIVITY_SPOT[pick], start: t, until };
      take(ACTIVITY_SPOT[pick]);
    }
  }
  return out as Record<RoleId, AgentPlan>;
}
