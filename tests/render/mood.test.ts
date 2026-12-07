import { describe, expect, it } from 'vitest';
import { lerpHex, moodAt, stepLevel, WAVES, MOOD_FADE_SECS } from '../../src/render/mood';

const base = { sky: 0x7ec8f0, fog: 0xcfefff, fogFar: 75 };
const lum = (h: number) => 0.2126 * ((h >> 16) & 255) + 0.7152 * ((h >> 8) & 255) + 0.0722 * (h & 255);

describe('mood per wave', () => {
  it('wave 1 = warna tema apa adanya', () => {
    const m = moodAt(base, 0);
    expect(m.skyTop).toBe(base.sky);
    expect(m.horizon).toBe(base.fog);
    expect(m.fogFar).toBe(75);
    expect(m.lava).toBe(0);
  });

  it('t=1 dan t=2 pas di definisi wave, di luar range di-clamp', () => {
    expect(moodAt(base, 1).sunElev).toBe(WAVES[1].sunElev);
    expect(moodAt(base, 2).sunElev).toBe(WAVES[2].sunElev);
    expect(moodAt(base, 9)).toEqual(moodAt(base, 2));
    expect(moodAt(base, -3)).toEqual(moodAt(base, 0));
  });

  it('makin genting: matahari turun, cahaya isi turun, kabut makin dekat, rim makin kuat', () => {
    const [a, b, c] = [0, 1, 2].map((l) => moodAt(base, l));
    expect(a.sunElev > b.sunElev && b.sunElev > c.sunElev).toBe(true);
    expect(a.fill > b.fill && b.fill > c.fill).toBe(true);
    expect(a.fogFar > b.fogFar && b.fogFar > c.fogFar).toBe(true);
    expect(a.rimStrength < b.rimStrength && b.rimStrength < c.rimStrength).toBe(true);
  });

  it('tengah transisi ada di antara dua wave', () => {
    const m = moodAt(base, 1.5);
    expect(m.sunElev).toBeCloseTo((WAVES[1].sunElev + WAVES[2].sunElev) / 2);
  });

  it('senja: langit atas lebih gelap dari horizon (gradient kebaca)', () => {
    const m = moodAt(base, 2);
    expect(lum(m.skyTop)).toBeLessThan(lum(m.horizon) - 40);
  });

  it('lerpHex & stepLevel', () => {
    expect(lerpHex(0x000000, 0xffffff, 0.5)).toBe(0x808080);
    expect(lerpHex(0x102030, 0x405060, 2)).toBe(0x405060);
    expect(stepLevel(0, 1, MOOD_FADE_SECS / 2)).toBeCloseTo(0.5);
    expect(stepLevel(0.9, 1, 5)).toBe(1);
    expect(stepLevel(1, 0, 5)).toBe(0);
  });
});
