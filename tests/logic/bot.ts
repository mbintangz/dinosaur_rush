// Bot sederhana buat tes balancing (bukan tes sendiri). Main "sempurna": lompat/nunduk/serang/ganti lajur tepat waktu.
import { CONFIG } from '../../src/logic/config';
import { DINOS } from '../../src/logic/dinos';
import { stepGame, type GameEvent, type GameState } from '../../src/logic/game';
import { activeAttack, isStumbling, type Command, type Lane } from '../../src/logic/player';
import type { Obstacle } from '../../src/logic/track';

const NEAR = -0.8;

function speedOf(s: GameState): number {
  const atk = activeAttack(s.player);
  return CONFIG.runSpeed * (atk ? atk.def.speedFactor : 1) * (isStumbling(s.player) ? CONFIG.stumbleSpeedFactor : 1);
}

const live = (s: GameState, o: Obstacle) => !s.hitIds.has(o.id) && !s.brokenIds.has(o.id);

function ahead(s: GameState, lane: number, maxRel: number): Obstacle[] {
  const out: Obstacle[] = [];
  for (let i = Math.max(0, s.passedCount - 2); i < s.obstacles.length; i++) {
    const o = s.obstacles[i];
    const rel = o.z - s.distance;
    if (rel > maxRel) break;
    if (rel > NEAR && o.lane === lane && live(s, o)) out.push(o);
  }
  return out;
}

/** Jarak ke rintangan pertama di lajur ini yang nggak bisa dilewati tanpa ganti lajur (∞ kalau aman). */
function laneScore(s: GameState, lane: number, baReady: boolean): number {
  for (const o of ahead(s, lane, 14)) {
    const rel = o.z - s.distance;
    if (o.kind === 'block' || (o.kind === 'rock' && !baReady)) return rel;
    if ((o.kind === 'low' || o.kind === 'high') && rel < 1.2) return rel; // udah telat buat lompat/nunduk
  }
  return Infinity;
}

export function perfectCommands(s: GameState): Command[] {
  const p = s.player;
  const v = speedOf(s);
  const ba = DINOS[p.dino].ba;
  const baReady = p.baCooldown <= 0 && p.baT === null;
  const cmds: Command[] = [];
  const here = ahead(s, p.lane, 14)[0];
  if (!here) return cmds;
  const rel = here.z - s.distance;
  const tau = rel / v;
  const mustSwitch = here.kind === 'block' || (here.kind === 'rock' && !baReady && p.baT === null);
  if (mustSwitch) {
    if (tau > 0.7) return cmds;
    // ganti lajur instan, boleh langsung 2 lajur
    const best = ([0, 1, 2] as Lane[])
      .filter((l) => l !== p.lane)
      .map((l) => ({ l, score: laneScore(s, l, baReady) }))
      .sort((a, b) => b.score - a.score || Math.abs(a.l - p.lane) - Math.abs(b.l - p.lane))[0];
    if (best.score > rel) for (let i = 0; i < Math.abs(best.l - p.lane); i++) cmds.push(best.l < p.lane ? 'left' : 'right');
    return cmds;
  }
  if (here.kind === 'rock' && baReady) {
    const trigger = ba.strikes === 'continuous' && ba.speedFactor > 1 ? 3 : (ba.reachAhead + (ba.reachMin ?? 0)) / 2 + 1;
    if (rel <= trigger) cmds.push('ba');
  } else if (here.kind === 'low' && tau <= 0.32 && p.jumpT === null) cmds.push('jump');
  else if (here.kind === 'high' && tau <= 0.3 && (p.duckT === null || p.duckT > CONFIG.duckDuration - 0.25)) cmds.push('duck');
  return cmds;
}

export interface BotRun {
  readonly caught: number;
  readonly hits: number;
  readonly status: GameState['status'];
}

/**
 * Jalankan satu stage. `sabotage(s)` boleh balikin true = bot sengaja diam (nggak menghindar) di step itu.
 * Berhenti saat selesai atau gagal wave.
 */
export function runBot(start: GameState, dt = 1 / 30, sabotage?: (s: GameState, ev: readonly GameEvent[]) => boolean): BotRun {
  let s = start;
  let caught = 0;
  let hits = 0;
  const all: GameEvent[] = [];
  for (let i = 0; i < 20000 && s.status === 'running'; i++) {
    const idle = sabotage?.(s, all) ?? false;
    const r = stepGame(s, dt, idle ? [] : perfectCommands(s));
    for (const e of r.events) {
      if (e.type === 'caught') caught++;
      if (e.type === 'hit') hits++;
      all.push(e);
    }
    s = r.state;
  }
  return { caught, hits, status: s.status };
}
