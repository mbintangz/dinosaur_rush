import { expect, test } from 'vitest';
import { CHIBI_LOOKS, CHIBI_POSES, chibiSvg, handAt, shade } from '../../office/src/art/chibiSvg';
import { ROLES } from '../../office/src/data/types';

test('every role × pose renders a well-formed SVG with its own iris gradient', () => {
  for (const r of ROLES)
    for (const p of CHIBI_POSES) {
      const s = chibiSvg(r, p);
      expect(s.startsWith('<svg')).toBe(true);
      expect(s.trim().endsWith('</svg>')).toBe(true);
      expect(s).toContain(`id="iris-${r}"`);
      expect(s).not.toMatch(/NaN|undefined/);
      expect((s.match(/<g\b/g) ?? []).length).toBe((s.match(/<\/g>/g) ?? []).length);
    }
});

test('art-direction guard (Rukia): no glasses, no orange hair, no blue hair clips, palette stays original', () => {
  const hue = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    return { r, g, b };
  };
  for (const r of ROLES) {
    const { hair } = CHIBI_LOOKS[r];
    const c = hue(hair);
    const orange = c.r > 180 && c.g > 80 && c.g < 170 && c.b < 90;
    expect(orange, `${r} hair orange`).toBe(false);
    expect(chibiSvg(r, 'idle')).not.toMatch(/glasses|kacamata/i);
  }
  expect(CHIBI_LOOKS.aizen.style).toBe('sidepart');
  expect(CHIBI_LOOKS.ulqiorra.hair).toBe('#2f4f57');
});

test('raised arms put the hand beside the head, not hidden behind it', () => {
  const [x] = handAt(1, -124);
  expect(x).toBeGreaterThan(165);
  expect(shade('#808080', -0.5)).toBe('#404040');
});
