import { createRng } from '../rng';
import { DEFAULT_KIND_WEIGHTS, pickKind, type ObstacleKind, type TrackOptions } from '../track';
import { WAVE_INDICES, waveBounds } from '../waves';
import type { FreeObstacle } from './collide';
import { FREE, FREE_SIZE, FREE_WAVES } from './config';
import type { RallyMap } from './map';

type Box = Omit<FreeObstacle, 'id' | 'wave' | 'z'>;

const isSolid = (k: ObstacleKind) => k === 'rock' || k === 'block';
/** Geser lateral maksimal jalur aman per u maju. */
const LINE_SLOPE = 0.3;

/** Interval bebas (posisi pusat pemain) di baris ini, sesudah block/rock diperbesar radius pemain. */
export function freeSegments(cx: number, row: readonly Box[], r: number = FREE.playerRadius): { lo: number; hi: number }[] {
  let segs = [{ lo: cx - FREE.halfWidth + r, hi: cx + FREE.halfWidth - r }];
  for (const o of row) {
    if (!isSolid(o.kind)) continue;
    const a = o.x - o.hw - r;
    const b = o.x + o.hw + r;
    segs = segs.flatMap((s) => (b <= s.lo || a >= s.hi ? [s] : [{ lo: s.lo, hi: a }, { lo: b, hi: s.hi }].filter((t) => t.hi > t.lo)));
  }
  return segs;
}

/** Interval bebas terlebar untuk posisi pusat pemain di baris ini. */
export function widestGap(cx: number, row: readonly Box[], r: number = FREE.playerRadius): { lo: number; hi: number } {
  let best = { lo: cx, hi: cx };
  for (const s of freeSegments(cx, row, r)) if (s.hi - s.lo > best.hi - best.lo) best = s;
  return best;
}

const gapOk = (cx: number, row: readonly Box[]) => {
  const g = widestGap(cx, row);
  return g.hi - g.lo >= FREE.minGap;
};

/** Rintangan 2D per baris z. Tiap baris punya celah lolos ≥ FREE.minGap, low/high nggak saling nimpa. */
export function generateField(seed: number, map: RallyMap, opts: TrackOptions = {}): FreeObstacle[] {
  const weights = opts.kindWeights ?? DEFAULT_KIND_WEIGHTS;
  const rnd = createRng(seed);
  const int = (min: number, max: number) => min + Math.floor(rnd() * (max - min + 1));
  const length = map.length;
  const out: FreeObstacle[] = [];
  let id = 1;

  // Celah pemain dipesan dulu (pusat g), solid nggak boleh masuk; low/high boleh nutup celah (bisa dilompati/di-sliding).
  // g geser maksimal LINE_SLOPE·dz dari celah baris sebelumnya → selalu ada jalur yang bisa dikejar di speed 15.
  // Rintangan lebar boleh nutup jalur aman, tapi nggak 2 baris berturut-turut (lompat 0.75 dtk nggak cukup buat 2 log rapat).
  let gPrev = 0;
  let zPrev = 0;
  let lineCovered = false;
  const buildRow = (cx: number, z: number, count: number): Box[] => {
    const r = FREE.playerRadius;
    const half = FREE.minGap / 2;
    const lim = FREE.halfWidth - r - half;
    const reach = LINE_SLOPE * (z - zPrev);
    const lo = Math.max(cx - lim, gPrev - reach);
    const hi = Math.min(cx + lim, gPrev + reach);
    const g = lo <= hi ? lo + rnd() * (hi - lo) : Math.min(cx + lim, Math.max(cx - lim, gPrev));
    gPrev = g;
    zPrev = z;
    const row: Box[] = [];
    for (let i = 0; i < count; i++) {
      const kind = pickKind(rnd(), weights);
      const { hw, hd } = FREE_SIZE[kind];
      const span = FREE.halfWidth - hw;
      for (let t = 0; t < 12; t++) {
        const x = cx - span + rnd() * 2 * span;
        const onLine = Math.abs(x - g) < hw + r + half;
        if (onLine && (isSolid(kind) || lineCovered)) continue;
        // low vs high dijauhin ≥ diameter pemain: nggak ada titik yang butuh lompat + sliding sekaligus
        const sep = (k: ObstacleKind) => (k !== kind && !isSolid(k) && !isSolid(kind) ? 2 * r + 0.2 : 0.2);
        if (row.every((o) => Math.abs(o.x - x) >= o.hw + hw + sep(o.kind))) {
          row.push({ x, hw, hd, kind });
          break;
        }
      }
    }
    lineCovered = row.some((o) => Math.abs(o.x - g) < o.hw + r + half);
    return row;
  };

  for (const wave of WAVE_INDICES) {
    const spec = FREE_WAVES[wave];
    const { start, end } = waveBounds(length, wave);
    const minRow = Math.max(spec.gapMin, FREE.minRowTime * FREE.runSpeed * spec.speedFactor);
    const first = Math.max(FREE.startClear, start + (wave === 0 ? FREE.startClear : FREE.breather));
    const last = Math.min(end, length - FREE.endClear);
    const prevZ = out.length ? out[out.length - 1].z : -Infinity;
    for (let z = Math.max(Math.ceil(first), prevZ + minRow); z < last || (wave === 2 && z <= last); z += Math.max(minRow, int(spec.gapMin, spec.gapMax))) {
      const cx = map.centerX(z);
      const count = int(spec.countMin, spec.countMax);
      const row = buildRow(cx, z, count);
      // jaga-jaga (celah sudah dipesan): buang solid terakhir sampai lolos
      while (!gapOk(cx, row)) row.splice(row.findLastIndex((o) => isSolid(o.kind)), 1);
      row.sort((p, q) => p.x - q.x);
      for (const o of row) out.push({ id: id++, z, wave, ...o });
    }
  }
  return out;
}

export interface FreeEgg {
  readonly id: number;
  readonly x: number;
  readonly z: number;
  /** Nomor set (isi 5 telur). */
  readonly set: number;
}

export const FREE_EGG_SET = 5;
export const FREE_EGG_SPACING = 2;
export const FREE_EGG_CLEARANCE = 1.5;
const EGG_MARGIN = 40;

function boxDist(x: number, z: number, o: FreeObstacle): number {
  const dx = Math.max(Math.abs(x - o.x) - o.hw, 0);
  const dz = Math.max(Math.abs(z - o.z) - o.hd, 0);
  return Math.hypot(dx, dz);
}

/** Telur dalam set isi 5 (jarak 2 u) di offset tetap dari centerline. RNG terpisah dari rintangan. */
export function generateFreeEggs(seed: number, map: RallyMap, obs: readonly FreeObstacle[], count: number): FreeEgg[] {
  const sets = Math.ceil(count / FREE_EGG_SET);
  if (sets <= 0) return [];
  const rnd = createRng((seed ^ 0x9e3779b9) >>> 0);
  const span = (FREE_EGG_SET - 1) * FREE_EGG_SPACING;
  const lo = EGG_MARGIN;
  const hi = Math.max(lo + 1, map.length - EGG_MARGIN - span);
  const seg = (hi - lo) / sets;
  const lim = FREE.halfWidth - 1;
  // Satu set = 5 telur di satu garis lurus (x tetap) yang bebas rintangan buat badan pemain → selalu bisa x2.
  const placed: { z: number; x: number }[] = [];
  const free = (z: number, x: number) => {
    for (let i = 0; i < FREE_EGG_SET; i++) {
      const ez = z + i * FREE_EGG_SPACING;
      if (Math.abs(x - map.centerX(ez)) > lim) return false;
      if (obs.some((o) => Math.abs(o.z - ez) < o.hd + 4 && boxDist(x, ez, o) < FREE_EGG_CLEARANCE)) return false;
    }
    const near = obs.filter((o) => o.z + o.hd > z - 2 && o.z - o.hd < z + span + 2);
    for (let ez = z - 1; ez <= z + span + 1; ez += 0.25) if (near.some((o) => boxDist(x, ez, o) < FREE.playerRadius)) return false;
    return placed.every((p) => Math.abs(p.z - z) > span + FREE_EGG_SPACING || Math.abs(p.x - x) > 2);
  };
  for (let k = 0; k < sets; k++) {
    for (let a = 0; a < 400; a++) {
      const z = Math.round((a < 60 ? lo + seg * (k + rnd()) : lo + (hi - lo) * rnd()) * 2) / 2;
      const x = Math.round((map.centerX(z + span / 2) + (rnd() * 2 - 1) * (lim - 0.5)) * 2) / 2;
      if (free(z, x)) {
        placed.push({ z, x });
        break;
      }
    }
  }
  placed.sort((a, b) => a.z - b.z);
  const out: FreeEgg[] = [];
  let id = 1;
  placed.forEach((p, set) => {
    for (let i = 0; i < FREE_EGG_SET && out.length < count; i++) out.push({ id: id++, x: p.x, z: p.z + i * FREE_EGG_SPACING, set });
  });
  return out.sort((a, b) => a.z - b.z);
}
