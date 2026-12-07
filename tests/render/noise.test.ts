import { describe, expect, it } from 'vitest';
import { generateNoise } from '../../src/render/noise';

describe('generateNoise', () => {
  const size = 32;
  const a = generateNoise(size, 3);

  it('RGBA size*size', () => {
    expect(a.length).toBe(size * size * 4);
  });

  it('deterministik per seed, beda seed beda hasil', () => {
    expect(generateNoise(size, 3)).toEqual(a);
    expect(generateNoise(size, 4)).not.toEqual(a);
  });

  it('tiap channel punya variasi (bukan rata)', () => {
    for (let c = 0; c < 4; c++) {
      let min = 255;
      let max = 0;
      for (let i = c; i < a.length; i += 4) {
        min = Math.min(min, a[i]);
        max = Math.max(max, a[i]);
      }
      expect(max - min).toBeGreaterThan(80);
    }
  });

  it('fbm (R) tileable: tepi kiri ~ nyambung ke tepi kanan', () => {
    let diff = 0;
    for (let y = 0; y < size; y++) {
      const l = a[(y * size) * 4];
      const r = a[(y * size + size - 1) * 4];
      diff += Math.abs(l - r);
    }
    expect(diff / size).toBeLessThan(40);
  });
});
