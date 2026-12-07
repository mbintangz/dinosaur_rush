import { CONFIG } from '../../../src/logic/config';
import { FREE } from '../../../src/logic/free/config';
import { freeSegments } from '../../../src/logic/free/field';
import { createFreeGame, stepFree, type FreeGame, type FreeInput, type FreeStageId } from '../../../src/logic/free/freeGame';
import type { FreeAction } from '../../../src/logic/free/mover';

const DT = 1 / 60;

/** Baris rintangan (per z) di depan pemain yang belum lewat. */
function rowsAhead(s: FreeGame) {
  const p = s.player;
  const out = new Map<number, typeof s.obstacles>();
  for (const o of s.obstacles) {
    if (o.z + o.hd < p.z - FREE.playerRadius) continue;
    if (o.z > p.z + 30) break;
    if (s.brokenIds.has(o.id)) continue;
    out.set(o.z, [...(out.get(o.z) ?? []), o]);
  }
  return [...out.entries()].sort((a, b) => a[0] - b[0]);
}

/** Geser lateral yang masih kekejar per u maju (sama kayak jalur aman generator + sedikit sisa). */
const SLOPE = 0.3;
const plans = new WeakMap<object, Map<number, number>>();

/**
 * DP 4 baris ke depan di grid x 0.4 u: biaya = geser lateral + penalti lompat/sliding (2).
 * Dihitung sekali per baris (cache), dari posisi pemain saat baris itu jadi target.
 */
function planX(s: FreeGame, rows: ReturnType<typeof rowsAhead>): number {
  const p = s.player;
  const memo = plans.get(s.obstacles) ?? new Map<number, number>();
  plans.set(s.obstacles, memo);
  const key = rows[0][0];
  const hit = memo.get(key);
  if (hit !== undefined) return hit;
  const K = rows.slice(0, 4);
  const opts = K.map(([z, row]) => {
    const cx = s.map.centerX(z);
    const clean = freeSegments(cx, row.map((o) => ({ ...o, kind: 'block' as const })), FREE.playerRadius + 0.3);
    const any = freeSegments(cx, row, FREE.playerRadius + 0.3);
    const out: { x: number; pen: number }[] = [];
    for (let x = cx - FREE.halfWidth + 1; x <= cx + FREE.halfWidth - 1; x += 0.4) {
      if (clean.some((g) => x >= g.lo && x <= g.hi)) out.push({ x, pen: 0 });
      else if (any.some((g) => x >= g.lo && x <= g.hi)) out.push({ x, pen: 2 });
    }
    return { z, out };
  });
  // mundur dari baris terakhir
  let next: number[] = opts[opts.length - 1].out.map((o) => o.pen);
  for (let i = opts.length - 2; i >= 0; i--) {
    const dz = opts[i + 1].z - opts[i].z;
    next = opts[i].out.map((o) => {
      let best = Infinity;
      opts[i + 1].out.forEach((q, j) => {
        const dx = Math.abs(q.x - o.x);
        if (dx <= SLOPE * dz) best = Math.min(best, dx + next[j]);
      });
      return o.pen + best;
    });
  }
  const reach = SLOPE * Math.max(1, K[0][0] - p.z);
  let best = Infinity;
  let tx = p.x;
  opts[0].out.forEach((o, j) => {
    const dx = Math.abs(o.x - p.x);
    const c = next[j] + dx + (dx > reach ? 50 : 0);
    if (c < best) {
      best = c;
      tx = o.x;
    }
  });
  memo.set(key, tx);
  return tx;
}

/** Bot sempurna: nyetir ke celah (rencana DP 4 baris), lompat low, sliding high. */
export function perfectInput(s: FreeGame): FreeInput {
  const p = s.player;
  const rows = rowsAhead(s);
  const actions: FreeAction[] = [];
  let tx = s.map.centerX(p.z + 8);
  let tz = p.z + 8;
  const next = rows[0];
  if (next) {
    const [z, row] = next;
    tx = planX(s, rows);
    tz = z - 2;
    // lompat / sliding pas rintangan lebar ada di jalur
    const vz = Math.max(1, p.speed * Math.cos(p.heading));
    const tt = (z - 0.4 - FREE.playerRadius - p.z) / vz;
    // rintangan lebar terdekat ke jalur (sekarang / target) → lompat atau sliding
    const near = (o: (typeof row)[number]) => Math.min(...[p.x, tx].map((x) => Math.abs(o.x - x) - o.hw));
    const wideRow = row.filter((o) => o.kind === 'low' || o.kind === 'high').sort((a, b) => near(a) - near(b));
    const w = wideRow[0];
    if (w && tt < 0.2 && near(w) < FREE.playerRadius + 0.6) {
      if (w.kind === 'low' && p.jumpT === null) actions.push('jump');
      if (w.kind === 'high' && (p.slideT === null || p.slideT > 0.4)) actions.push('slide');
    }
  }
  // sudah mepet baris & sudah di dalam celah → lurus, biar sudut nggak nyerempet
  const want = tz - p.z < 0.5 && Math.abs(tx - p.x) < 0.3 ? 0 : Math.atan2(tx - p.x, Math.max(1.5, tz - p.z));
  const ax = Math.max(-1, Math.min(1, (want - p.heading) * 6));
  return { active: true, ax: Math.abs(ax) < FREE.deadzone ? 0 : ax, actions };
}

export const straightInput = (): FreeInput => ({ active: true, ax: 0, actions: [] });

export function runFreeBot(seed: number, stage: FreeStageId, policy: (s: FreeGame) => FreeInput, length?: number) {
  let s = createFreeGame(seed, 'bronto', stage, length);
  let hits = 0;
  for (let i = 0; i < 60 * 400 && s.status === 'running'; i++) {
    const r = stepFree(s, policy(s), DT);
    s = r.state;
    hits += r.events.filter((e) => e.type === 'hit').length;
  }
  return { state: s, hits, time: s.timeLimit - s.timeLeft, maxHearts: CONFIG.maxHearts };
}
