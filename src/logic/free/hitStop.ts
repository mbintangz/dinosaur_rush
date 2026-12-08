import type { FreeAction } from './mover';

/** Feedback kena (S13). */
export const HIT_FEEL = { stop: 0.06, flash: 0.08, particles: 6, trauma: 0.35, vibrateMs: 80, reduceTrauma: 0.4, reduceTraumaMax: 0.6, traumaMax: 0.6 } as const;

/**
 * Hit-stop: logika + render ditahan `secs`. Aksi yang masuk selama ditahan disimpan,
 * lalu dijalankan di frame pertama sesudahnya (SA pas meter penuh nggak boleh hilang).
 */
export function createHitStop() {
  let left = 0;
  let buf: FreeAction[] = [];
  return {
    get active() {
      return left > 0;
    },
    trigger(secs: number = HIT_FEEL.stop) {
      left = Math.max(left, secs);
    },
    reset() {
      left = 0;
      buf = [];
    },
    /** dt 0 + aksi kosong selama ditahan; sesudahnya dt normal + aksi tertunda di depan. */
    frame(dt: number, actions: readonly FreeAction[]): { dt: number; actions: FreeAction[] } {
      if (left > 0) {
        left -= dt;
        buf.push(...actions);
        return { dt: 0, actions: [] };
      }
      const out = [...buf, ...actions];
      buf = [];
      return { dt, actions: out };
    },
  };
}

/** Trauma kamera per kena; maks 0.6 (art book: pemain di transport), reduceMotion = ×0.4. */
export function addTrauma(cur: number, add: number, reduceMotion: boolean): number {
  if (reduceMotion) return Math.min(HIT_FEEL.reduceTraumaMax, cur + add * HIT_FEEL.reduceTrauma);
  return Math.min(HIT_FEEL.traumaMax, cur + add);
}
