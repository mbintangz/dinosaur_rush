import { expect, test } from 'vitest';
import { contentBounds, edgeStats, guessRole, needsCutout, padBox, removeBackground, type Img } from '../../office/src/data/cutout';

/** Gambar sintetis: latar putih, lingkaran garis gelap berisi putih (kayak mata/baju putih) di tengah. */
function figure(w = 40, h = 60, bg = [255, 255, 255, 255]): Img {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const d = Math.hypot(x - 20, y - 30);
      const px = d < 10 ? [250, 250, 250, 255] : d < 13 ? [20, 20, 30, 255] : bg;
      data.set(px, i);
    }
  return { data, width: w, height: h };
}
const alpha = (img: Img, x: number, y: number) => img.data[(y * img.width + x) * 4 + 3];

test('detects plain white background, skips already transparent images', () => {
  expect(needsCutout(figure())).toBe(true);
  expect(edgeStats(figure()).bg).toEqual([255, 255, 255]);
  expect(needsCutout(figure(40, 60, [0, 0, 0, 0]))).toBe(false);
});

test('flood fill clears background but keeps white inside the outline', () => {
  const out = removeBackground(figure());
  expect(alpha(out, 0, 0)).toBe(0);
  expect(alpha(out, 39, 59)).toBe(0);
  expect(alpha(out, 20, 30)).toBe(255); // putih di dalam garis aman
  expect(alpha(out, 20, 18)).toBe(255); // garis
});

test('off-white / slightly noisy background within tolerance is removed', () => {
  const img = figure(40, 60, [246, 248, 244, 255]);
  const out = removeBackground(img);
  expect(alpha(out, 2, 2)).toBe(0);
  expect(alpha(out, 20, 30)).toBe(255);
});

test('content bounds after cutout = the figure, padded box clamps to image', () => {
  const b = contentBounds(removeBackground(figure()))!;
  expect(b.x).toBeGreaterThanOrEqual(7);
  expect(b.x + b.w).toBeLessThanOrEqual(34);
  expect(b.y).toBeGreaterThanOrEqual(17);
  expect(b.h).toBeLessThanOrEqual(27);
  expect(padBox(b, 100, 40, 60)).toEqual({ x: 0, y: 0, w: 40, h: 60 });
  expect(contentBounds({ data: new Uint8ClampedArray(400), width: 10, height: 10 })).toBeNull();
});

test('guessRole from file name', () => {
  const roles = ['aizen', 'rukia', 'ichigo'] as const;
  expect(guessRole('Rukia_chibi.PNG', roles)).toBe('rukia');
  expect(guessRole('IMG_0012.png', roles)).toBeNull();
});
