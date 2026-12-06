/**
 * Olah gambar avatar di browser (murni, tanpa DOM): hapus latar polos (putih) lewat flood fill
 * dari tepi, lalu cari kotak isi buat auto-crop. Semua jalan lokal, gambar nggak dikirim ke mana pun.
 */
export interface Img {
  readonly data: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
}

export const CUTOUT_TOLERANCE = 32;

const dist = (d: Uint8ClampedArray, i: number, bg: readonly number[]) =>
  Math.max(Math.abs(d[i] - bg[0]), Math.abs(d[i + 1] - bg[1]), Math.abs(d[i + 2] - bg[2]));

function edgeIndices(w: number, h: number): number[] {
  const out: number[] = [];
  for (let x = 0; x < w; x++) out.push(x, (h - 1) * w + x);
  for (let y = 1; y < h - 1; y++) out.push(y * w, y * w + w - 1);
  return out;
}

export interface EdgeStats {
  /** porsi piksel tepi yang udah transparan */
  readonly transparent: number;
  /** warna latar tebakan (median tiap kanal piksel tepi yang opak) */
  readonly bg: readonly [number, number, number];
  /** porsi piksel tepi opak yang mirip warna latar */
  readonly uniform: number;
}

export function edgeStats(img: Img, tol = CUTOUT_TOLERANCE): EdgeStats {
  const { data, width: w, height: h } = img;
  const idx = edgeIndices(w, h);
  const opaque = idx.filter((p) => data[p * 4 + 3] >= 10);
  const transparent = idx.length ? 1 - opaque.length / idx.length : 0;
  const med = (k: number) => {
    const v = opaque.map((p) => data[p * 4 + k]).sort((a, b) => a - b);
    return v.length ? v[v.length >> 1] : 255;
  };
  const bg = [med(0), med(1), med(2)] as const;
  const near = opaque.filter((p) => dist(data, p * 4, bg) <= tol).length;
  return { transparent, bg, uniform: opaque.length ? near / opaque.length : 0 };
}

/** Latar perlu dihapus? (tepinya belum transparan & warnanya seragam, mis. putih polos) */
export function needsCutout(img: Img): boolean {
  const s = edgeStats(img);
  return s.transparent < 0.5 && s.uniform >= 0.6;
}

/**
 * Hapus latar yang nyambung ke tepi gambar (flood fill 4 arah, toleransi per kanal).
 * Putih di dalam karakter yang dikelilingi garis (mata, baju) aman karena nggak nyambung ke tepi.
 * Piksel batas dapat alpha halus biar nggak ada pinggiran putih kasar.
 */
export function removeBackground(img: Img, tol = CUTOUT_TOLERANCE): Img {
  const { width: w, height: h } = img;
  const data = new Uint8ClampedArray(img.data);
  const { bg } = edgeStats(img, tol);
  const cleared = new Uint8Array(w * h);
  const stack: number[] = [];
  const isBg = (p: number) => data[p * 4 + 3] < 10 || dist(data, p * 4, bg) <= tol;
  for (const p of edgeIndices(w, h)) {
    if (!cleared[p] && isBg(p)) {
      cleared[p] = 1;
      stack.push(p);
    }
  }
  while (stack.length) {
    const p = stack.pop()!;
    const x = p % w;
    const y = (p - x) / w;
    const visit = (q: number) => {
      if (!cleared[q] && isBg(q)) {
        cleared[q] = 1;
        stack.push(q);
      }
    };
    if (x > 0) visit(p - 1);
    if (x < w - 1) visit(p + 1);
    if (y > 0) visit(p - w);
    if (y < h - 1) visit(p + w);
  }
  for (let p = 0; p < w * h; p++) if (cleared[p]) data[p * 4 + 3] = 0;
  // pinggiran halus: piksel di sebelah latar yang masih mirip latar jadi setengah tembus
  for (let p = 0; p < w * h; p++) {
    if (cleared[p]) continue;
    const x = p % w;
    const touches = (x > 0 && cleared[p - 1]) || (x < w - 1 && cleared[p + 1]) || (p >= w && cleared[p - w]) || (p < w * (h - 1) && cleared[p + w]);
    if (!touches) continue;
    const a = Math.min(1, Math.max(0, (dist(data, p * 4, bg) - tol) / (tol * 2)));
    data[p * 4 + 3] = Math.round(data[p * 4 + 3] * a);
  }
  return { data, width: w, height: h };
}

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Kotak terkecil yang berisi piksel kelihatan (alpha ≥ minAlpha). null kalau kosong. */
export function contentBounds(img: Img, minAlpha = 24): Box | null {
  const { data, width: w, height: h } = img;
  let x0 = w;
  let y0 = h;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (data[(y * w + x) * 4 + 3] >= minAlpha) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** Kotak + padding, dijepit ke ukuran gambar. */
export function padBox(b: Box, pad: number, w: number, h: number): Box {
  const x = Math.max(0, b.x - pad);
  const y = Math.max(0, b.y - pad);
  return { x, y, w: Math.min(w, b.x + b.w + pad) - x, h: Math.min(h, b.y + b.h + pad) - y };
}

/** Tebak role dari nama file (mis. "rukia.png"), null kalau nggak ketemu. */
export function guessRole<R extends string>(fileName: string, roles: readonly R[]): R | null {
  const n = fileName.toLowerCase();
  return roles.find((r) => n.includes(r)) ?? null;
}
