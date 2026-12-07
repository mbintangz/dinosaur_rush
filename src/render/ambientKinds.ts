// Data partikel atmosfer (pure, dites). Kepadatan ikut tema, wave, lava, dan tier.
import type { ThemeId } from '../logic/stages';

export type KindId = 'seed' | 'sand' | 'firefly' | 'ember' | 'ash';

export interface AmbientKind {
  readonly additive: boolean;
  readonly max: number;
  /** sRGB hex. */
  readonly color: number;
  readonly alpha: number;
  /** Lebar, tinggi (unit dunia). */
  readonly size: readonly [number, number];
  readonly y: readonly [number, number];
  readonly vx: readonly [number, number];
  readonly vy: readonly [number, number];
  /** Goyangan (unit/dtk) + frekuensinya. */
  readonly sway: number;
  readonly wobble: number;
  /** Frekuensi kedip (0 = nggak kedip). */
  readonly flicker: number;
  /** true = boleh lewat di atas jalur (cuma buat partikel kecil). */
  readonly nearTrack: boolean;
}

export const AMBIENT_KINDS: Record<KindId, AmbientKind> = {
  // biji/serbuk putih melayang pelan (land)
  seed: { additive: false, max: 56, color: 0xfffbe8, alpha: 0.9, size: [0.24, 0.24], y: [0.4, 3.5], vx: [-0.4, 0.4], vy: [-0.15, 0.25], sway: 0.5, wobble: 1.3, flicker: 0, nearTrack: false },
  // angin pasir: garis tipis panjang ngalir ke samping (dirt)
  sand: { additive: false, max: 56, color: 0xfffaf0, alpha: 0.65, size: [1.2, 0.1], y: [0.2, 2.2], vx: [-7, -4], vy: [-0.1, 0.1], sway: 0.3, wobble: 2, flicker: 0, nearTrack: false },
  // kunang-kunang (forest), makin banyak pas sore/senja
  firefly: { additive: true, max: 40, color: 0xd8ff7a, alpha: 1, size: [0.34, 0.34], y: [0.4, 3.5], vx: [-0.3, 0.3], vy: [-0.2, 0.2], sway: 0.6, wobble: 1.7, flicker: 5, nearTrack: false },
  // bara naik (wave 3, semua tema)
  ember: { additive: true, max: 44, color: 0xffa040, alpha: 1, size: [0.2, 0.2], y: [0, 2], vx: [-0.6, 0.6], vy: [1.2, 2.8], sway: 0.7, wobble: 3, flicker: 9, nearTrack: true },
  // abu turun pelan (wave 3, semua tema)
  ash: { additive: false, max: 40, color: 0x5d5550, alpha: 0.75, size: [0.17, 0.17], y: [3, 8], vx: [-0.5, 0.2], vy: [-0.9, -0.4], sway: 0.4, wobble: 1.1, flicker: 0, nearTrack: true },
};

const BASE: Record<ThemeId, KindId> = { land: 'seed', dirt: 'sand', forest: 'firefly' };

/**
 * Jumlah partikel aktif per jenis. level 0..2 (wave), lava 0..1, density = pengali tier.
 * Partikel khas tema agak berkurang di wave 3 (digantiin bara + abu), kunang-kunang makin banyak sore/senja.
 */
export function ambientCounts(theme: ThemeId, level: number, lava: number, density: number): [KindId, number][] {
  const d = Math.min(1, Math.max(0, density));
  const l = Math.min(2, Math.max(0, level));
  const lv = Math.min(1, Math.max(0, lava));
  const base = BASE[theme];
  const baseW = base === 'firefly' ? 0.35 + 0.325 * l : 1 - 0.3 * Math.max(0, l - 1);
  const out: [KindId, number][] = [[base, Math.round(AMBIENT_KINDS[base].max * baseW * d)]];
  if (lv > 0.3) {
    const w = (lv - 0.3) / 0.7;
    out.push(['ember', Math.round(AMBIENT_KINDS.ember.max * w * d)]);
    out.push(['ash', Math.round(AMBIENT_KINDS.ash.max * w * d)]);
  }
  return out.filter(([, n]) => n > 0);
}
