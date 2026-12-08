// Koin terbang ke counter HUD (S15 T3). Pure: lintasan + antrian, tanpa DOM.

export interface Pt {
  x: number;
  y: number;
}

/** Durasi terbang (dtk); reduceMotion 0.3. */
export const FLY_SECS = 0.45;
export const FLY_SECS_REDUCED = 0.3;
/** Titik kontrol bezier naik segini (px, layar). */
export const FLY_LIFT = 80;

/** Posisi di t 0..1: bezier kuadrat, kontrol naik 80 px, ease-in; skala mengecil 1 → 0.6. */
export function flyPos(t: number, from: Pt, to: Pt): Pt & { scale: number } {
  const k = Math.min(1, Math.max(0, t));
  const e = k * k; // ease-in: pelan lepas, ngebut masuk counter
  const cx = (from.x + to.x) / 2;
  const cy = Math.min(from.y, to.y) - FLY_LIFT;
  const u = 1 - e;
  return {
    x: u * u * from.x + 2 * u * e * cx + e * e * to.x,
    y: u * u * from.y + 2 * u * e * cy + e * e * to.y,
    scale: 1 - 0.4 * e,
  };
}

/** Maks `max` koin terbang bareng; push false = penuh, counter langsung naik. */
export function createCoinQueue(max = 6, secs = FLY_SECS) {
  let born: number[] = [];
  return {
    get flying(): number {
      return born.length;
    },
    /** Lahir semua koin yang masih terbang (buat gambar). */
    get times(): readonly number[] {
      return born;
    },
    push(now: number): boolean {
      if (born.length >= max) return false;
      born.push(now);
      return true;
    },
    /** Jumlah koin yang sampai sejak tick sebelumnya. */
    tick(now: number): number {
      const before = born.length;
      born = born.filter((t) => now - t < secs);
      return before - born.length;
    },
    clear(): void {
      born = [];
    },
  };
}
