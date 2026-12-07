// Suasana per wave (art bible v0.2 bagian 12), pure + dites. Render cuma baca hasilnya.
// Wave 1 pagi cerah -> wave 2 sore emas -> wave 3 senja bahaya. Identitas warna dino nggak berubah,
// yang berubah cahaya, langit, kabut, dan rim light.

export interface MoodBase {
  /** Langit atas (warna tema). */
  readonly sky: number;
  /** Horizon / kabut (warna tema). */
  readonly fog: number;
  readonly fogFar: number;
}

export interface Mood {
  readonly skyTop: number;
  readonly horizon: number;
  readonly fog: number;
  readonly fogFar: number;
  readonly sunColor: number;
  /** Pengali intensitas matahari (1 = wave 1). */
  readonly sun: number;
  /** Elevasi matahari (derajat). */
  readonly sunElev: number;
  /** Pengali hemisphere + env. */
  readonly fill: number;
  readonly rimColor: number;
  readonly rimStrength: number;
  /** 0..1, glow lava gunung berapi. */
  readonly lava: number;
}

interface WaveDef {
  /** Seberapa jauh langit atas ditarik ke `top` (0 = warna tema). */
  readonly topMix: number;
  readonly top: number;
  readonly horizonMix: number;
  readonly horizon: number;
  readonly fogMix: number;
  readonly fog: number;
  readonly fogFar: number;
  readonly sunColor: number;
  readonly sun: number;
  readonly sunElev: number;
  readonly fill: number;
  readonly rimColor: number;
  readonly rimStrength: number;
  readonly lava: number;
}

export const WAVES: readonly [WaveDef, WaveDef, WaveDef] = [
  // 1 pagi cerah: warna tema apa adanya
  { topMix: 0, top: 0, horizonMix: 0, horizon: 0, fogMix: 0, fog: 0, fogFar: 1, sunColor: 0xfff4e0, sun: 1, sunElev: 55, fill: 1, rimColor: 0xffffff, rimStrength: 0.15, lava: 0 },
  // 2 sore emas
  { topMix: 0.55, top: 0xf2c27a, horizonMix: 0.5, horizon: 0xffd9a0, fogMix: 0.45, fog: 0xffd9a0, fogFar: 0.85, sunColor: 0xffd08a, sun: 0.9, sunElev: 30, fill: 0.85, rimColor: 0xffe8c0, rimStrength: 0.2, lava: 0.25 },
  // 3 senja bahaya: rim biru dingin biar dino lepas dari langit oranye
  { topMix: 0.85, top: 0x5a4a7a, horizonMix: 0.75, horizon: 0xff9a5c, fogMix: 0.7, fog: 0xe0a080, fogFar: 0.7, sunColor: 0xffb47a, sun: 0.8, sunElev: 15, fill: 0.72, rimColor: 0xbfd9ff, rimStrength: 0.32, lava: 1 },
];

/** Lerp warna hex per channel sRGB. */
export function lerpHex(a: number, b: number, t: number): number {
  const k = Math.min(1, Math.max(0, t));
  const ch = (s: number) => {
    const x = (a >> s) & 255;
    const y = (b >> s) & 255;
    return Math.round(x + (y - x) * k) << s;
  };
  return ch(16) | ch(8) | ch(0);
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function resolve(base: MoodBase, w: WaveDef): Mood {
  return {
    skyTop: lerpHex(base.sky, w.top, w.topMix),
    horizon: lerpHex(base.fog, w.horizon, w.horizonMix),
    fog: lerpHex(base.fog, w.fog, w.fogMix),
    fogFar: base.fogFar * w.fogFar,
    sunColor: w.sunColor,
    sun: w.sun,
    sunElev: w.sunElev,
    fill: w.fill,
    rimColor: w.rimColor,
    rimStrength: w.rimStrength,
    lava: w.lava,
  };
}

/** level kontinu 0..2 (0 = wave 1, 2 = wave 3), di-clamp. */
export function moodAt(base: MoodBase, level: number): Mood {
  const l = Math.min(2, Math.max(0, level));
  const i = Math.min(1, Math.floor(l));
  const t = l - i;
  const a = resolve(base, WAVES[i]);
  const b = resolve(base, WAVES[i + 1]);
  return {
    skyTop: lerpHex(a.skyTop, b.skyTop, t),
    horizon: lerpHex(a.horizon, b.horizon, t),
    fog: lerpHex(a.fog, b.fog, t),
    fogFar: lerp(a.fogFar, b.fogFar, t),
    sunColor: lerpHex(a.sunColor, b.sunColor, t),
    sun: lerp(a.sun, b.sun, t),
    sunElev: lerp(a.sunElev, b.sunElev, t),
    fill: lerp(a.fill, b.fill, t),
    rimColor: lerpHex(a.rimColor, b.rimColor, t),
    rimStrength: lerp(a.rimStrength, b.rimStrength, t),
    lava: lerp(a.lava, b.lava, t),
  };
}

/** Transisi antar wave (detik). */
export const MOOD_FADE_SECS = 2;

/** Gerakin level ke target dengan kecepatan 1 level / MOOD_FADE_SECS. */
export function stepLevel(level: number, target: number, dt: number): number {
  const step = Math.max(0, dt) / MOOD_FADE_SECS;
  return level < target ? Math.min(target, level + step) : Math.max(target, level - step);
}
