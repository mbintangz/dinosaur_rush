import { CONFIG } from './config';
import { DINOS, SA_METER_MAX, type AttackDef, type DinoId } from './dinos';

/** Status run. 'gameover' nggak dipakai lagi sejak Sprint 3 (nyawa habis = 'waveFailed'). */
export type Status = 'running' | 'paused' | 'countdown' | 'gameover' | 'waveFailed' | 'finished';

/** Statistik satu run buat misi. hits nggak ikut di-reset saat retry wave. */
export interface RunStats {
  readonly eggs: number;
  readonly rocks: number;
  readonly hits: number;
}

/** Angka yang ditampilkan (3, 2, 1), atau null kalau bukan hitung mundur. */
export function countdownValue(s: { readonly status: string; readonly countdownT: number }): number | null {
  if (s.status !== 'countdown') return null;
  return Math.max(1, Math.ceil(s.countdownT / CONFIG.countdownStep - 1e-9));
}

/** Field serangan pemain. */
export interface AttackFields {
  readonly dino: DinoId;
  /** Waktu sejak mulai BA, null kalau nggak aktif. */
  readonly baT: number | null;
  /** Sisa cooldown BA (detik), 0 = siap. */
  readonly baCooldown: number;
  /** Waktu sejak mulai SA, null kalau nggak aktif. */
  readonly saT: number | null;
  /** Meter SA 0..SA_METER_MAX. */
  readonly meter: number;
}

/** BA kalau cooldown habis, SA kalau meter penuh (lalu meter reset). */
export function applyAttackCommand<P extends AttackFields>(p: P, c: 'ba' | 'sa'): { player: P; denied: boolean } {
  const def = DINOS[p.dino];
  if (c === 'ba') {
    if (p.baCooldown > 0 || p.baT !== null) return { player: p, denied: false };
    return { player: { ...p, baT: 0, baCooldown: def.ba.cooldown }, denied: false };
  }
  if (p.meter < SA_METER_MAX || p.saT !== null) return { player: p, denied: true };
  return { player: { ...p, saT: 0, meter: 0 }, denied: false };
}

export function activeAttack(p: AttackFields): { def: AttackDef; t: number; kind: 'ba' | 'sa' } | null {
  const def = DINOS[p.dino];
  if (p.saT !== null) return { def: def.sa, t: p.saT, kind: 'sa' };
  if (p.baT !== null) return { def: def.ba, t: p.baT, kind: 'ba' };
  return null;
}

export type Attack = NonNullable<ReturnType<typeof activeAttack>>;

/** Apakah serangan "kena" di step ini: terus-menerus, atau saat waktu serangan melewati momen strike. */
export function strikesNow(atk: Attack, t0: number, t1: number): boolean {
  if (atk.def.strikes === 'continuous') return true;
  return atk.def.strikes.some((s) => t0 <= s && s < t1);
}
