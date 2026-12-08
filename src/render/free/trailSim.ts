// Jejak kaki (pasir/lumpur/basah) di trail map ukuran size², menggulung ikut dino. Pure, tanpa three.
import type { Ground } from '../vfxSim';

export type TrailKind = 'sand' | 'mud' | 'wet';
export const TRAIL_KINDS: readonly TrailKind[] = ['sand', 'mud', 'wet'];
/** Umur jejak (dtk) per jenis. */
export const TRAIL_LIFE: Record<TrailKind, number> = { sand: 2, mud: 6, wet: 3 };
/** Cap kaki: elips setengah-lebar 0.22 × setengah-panjang 0.32 (searah heading); jari T-Rex r 0.06. */
export const PRINT_W = 0.22;
export const PRINT_L = 0.32;
export const TOE_R = 0.06;

export interface Trail {
  readonly size: number;
  readonly w: number;
  readonly d: number;
  /** Pojok kiri-belakang area (koordinat peta). */
  ox: number;
  oz: number;
  /** Per piksel: jenis+1 (0 = kosong), waktu lahir, dan kuat awal 0..1 (falloff tepi cap). */
  readonly kind: Uint8Array;
  readonly born: Float32Array;
  readonly amt: Float32Array;
}

export function createTrail(size: number, worldW: number, worldD: number): Trail {
  return { size, w: worldW, d: worldD, ox: -worldW / 2, oz: -worldD / 2, kind: new Uint8Array(size * size), born: new Float32Array(size * size), amt: new Float32Array(size * size) };
}

const smooth = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** Elips lembut di (x, z) peta: `w`/`l` setengah lebar/panjang, sumbu panjang searah `heading`. */
function blot(t: Trail, x: number, z: number, w: number, l: number, heading: number, k: number, now: number): void {
  const sx = t.size / t.w;
  const sz = t.size / t.d;
  const cx = (x - t.ox) * sx;
  const cz = (z - t.oz) * sz;
  const R = Math.max(w, l);
  const s = Math.sin(heading);
  const c = Math.cos(heading);
  for (let j = Math.max(0, Math.floor(cz - R * sz)); j <= Math.min(t.size - 1, Math.ceil(cz + R * sz)); j++)
    for (let i = Math.max(0, Math.floor(cx - R * sx)); i <= Math.min(t.size - 1, Math.ceil(cx + R * sx)); i++) {
      const dx = (i + 0.5) / sx + t.ox - x;
      const dz = (j + 0.5) / sz + t.oz - z;
      // maju = (sin h, cos h), samping = (cos h, −sin h)
      const along = dx * s + dz * c;
      const side = dx * c - dz * s;
      const r = Math.hypot(side / w, along / l);
      // piksel tempat titik pusat jatuh selalu kena (cap kecil vs piksel besar)
      const home = i === Math.floor(cx) && j === Math.floor(cz);
      const a = home ? Math.max(0.6, 1 - smooth(0.6, 1, r)) : 1 - smooth(0.6, 1, r);
      const idx = j * t.size + i;
      if (a <= 0 || a < strength(t, idx, now)) continue;
      t.kind[idx] = k;
      t.born[idx] = now;
      t.amt[idx] = a;
    }
}

/** Cap kaki di (x, z) peta, sumbu panjang searah heading; `toes` = 3 titik jari di depan (T-Rex). Di luar area = diabaikan. */
export function stamp(t: Trail, x: number, z: number, kind: TrailKind, now: number, heading = 0, toes = false): void {
  const k = TRAIL_KINDS.indexOf(kind) + 1;
  blot(t, x, z, PRINT_W, PRINT_L, heading, k, now);
  if (!toes) return;
  const s = Math.sin(heading);
  const c = Math.cos(heading);
  for (const off of [-0.14, 0, 0.14]) {
    const f = PRINT_L + 0.1 - Math.abs(off) * 0.4;
    blot(t, x + s * f + c * off, z + c * f - s * off, TOE_R, TOE_R, heading, k, now);
  }
}

/** Kuat jejak 0..1 di piksel i (pudar linear sampai umur habis). */
export function strength(t: Trail, i: number, now: number): number {
  const k = t.kind[i];
  if (!k) return 0;
  const life = TRAIL_LIFE[TRAIL_KINDS[k - 1]];
  return t.amt[i] * Math.max(0, 1 - (now - t.born[i]) / life);
}

/** Hapus jejak yang umurnya habis. */
export function decay(t: Trail, now: number): void {
  for (let i = 0; i < t.kind.length; i++) if (t.kind[i] && strength(t, i, now) <= 0) t.kind[i] = 0;
}

/** Geser area biar (x, z) ada di tengah-x dan `ahead` dari depan; cuma per kelipatan 1 u (bukan tiap frame). Return true kalau geser. */
export function follow(t: Trail, x: number, z: number, ahead: number): boolean {
  const nx = Math.round(x - t.w / 2);
  const nz = Math.round(z + ahead - t.d);
  if (nx === t.ox && nz === t.oz) return false;
  const di = Math.round(((nx - t.ox) * t.size) / t.w);
  const dj = Math.round(((nz - t.oz) * t.size) / t.d);
  const n = t.size;
  const kind = t.kind.slice();
  const born = t.born.slice();
  const amt = t.amt.slice();
  t.kind.fill(0);
  for (let j = 0; j < n; j++) {
    const sj = j + dj;
    if (sj < 0 || sj >= n) continue;
    for (let i = 0; i < n; i++) {
      const si = i + di;
      if (si < 0 || si >= n) continue;
      t.kind[j * n + i] = kind[sj * n + si];
      t.born[j * n + i] = born[sj * n + si];
      t.amt[j * n + i] = amt[sj * n + si];
    }
  }
  t.ox = nx;
  t.oz = nz;
  return true;
}

export const clearTrail = (t: Trail): void => {
  t.kind.fill(0);
};

/** Langkah kaki basah: keluar air → 4, tiap kontak di tanah kering −1 (min 0). */
export function wetSteps(prev: number, ground: Ground | 'river'): number {
  if (ground === 'swamp' || ground === 'mud' || ground === 'river') return 4;
  return Math.max(0, prev - 1);
}
