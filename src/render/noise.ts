// Tekstur noise procedural (pure, tanpa DOM): 1 RGBA tileable buat semua permukaan.
// R = fbm (bintik kulit / tanah), G = voronoi (sisik / kerikil), B = serat (kayu), A = grain halus.

function hash(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Value noise tileable dengan periode `period` sel (pangkat 2). */
function valueNoise(x: number, y: number, period: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = smooth(x - xi);
  const fy = smooth(y - yi);
  // period selalu pangkat 2 -> wrap pakai mask (jauh lebih cepat dari %)
  const m = period - 1;
  const x0 = xi & m;
  const y0 = yi & m;
  const x1 = (xi + 1) & m;
  const y1 = (yi + 1) & m;
  const a = hash(x0, y0, seed);
  const b = hash(x1, y0, seed);
  const c = hash(x0, y1, seed);
  const d = hash(x1, y1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

function fbm(u: number, v: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let o = 0; o < 4; o++) {
    const p = 4 << o;
    sum += valueNoise(u * p, v * p, p, seed + o) * amp;
    norm += amp;
    amp *= 0.5;
  }
  return sum / norm;
}

/** Jarak ke titik sel terdekat (tileable), 0 di tengah sel, ~1 di tepi. */
function voronoi(u: number, v: number, cells: number, seed: number): number {
  const x = u * cells;
  const y = v * cells;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  let d1 = 9;
  let d2 = 9;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const cx = xi + i;
      const cy = yi + j;
      const wx = ((cx % cells) + cells) % cells;
      const wy = ((cy % cells) + cells) % cells;
      const px = cx + hash(wx, wy, seed);
      const py = cy + hash(wy, wx, seed + 7);
      const dx = px - x;
      const dy = py - y;
      const d = dx * dx + dy * dy;
      if (d < d1) {
        d2 = d1;
        d1 = d;
      } else if (d < d2) d2 = d;
    }
  }
  // tepi sel = d2 - d1 kecil -> garis gelap di antara sisik
  return Math.min(1, (Math.sqrt(d2) - Math.sqrt(d1)) * 2.2);
}

export const NOISE_SIZE = 128;

/** RGBA8, size*size*4. Deterministik per seed. */
export function generateNoise(size = NOISE_SIZE, seed = 1): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const r = fbm(u, v, seed);
      const g = voronoi(u, v, 8, seed + 31);
      // serat: noise yang direntang di satu sumbu
      const b = valueNoise(u * 4, v * 32, 4, seed + 57) * 0.6 + valueNoise(u * 8, v * 64, 8, seed + 58) * 0.4;
      const a = hash(x, y, seed + 99);
      const i = (y * size + x) * 4;
      out[i] = Math.round(r * 255);
      out[i + 1] = Math.round(g * 255);
      out[i + 2] = Math.round(b * 255);
      out[i + 3] = Math.round(a * 255);
    }
  }
  return out;
}
