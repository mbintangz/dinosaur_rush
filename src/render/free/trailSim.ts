// Jejak kaki (pasir/lumpur/basah) di trail map ukuran size², menggulung ikut dino. Pure, tanpa three.
import type { Ground } from '../vfxSim';

export type TrailKind = 'sand' | 'mud' | 'wet';
export const TRAIL_KINDS: readonly TrailKind[] = ['sand', 'mud', 'wet'];
/** Umur jejak (dtk) per jenis. */
export const TRAIL_LIFE: Record<TrailKind, number> = { sand: 2, mud: 6, wet: 3 };
/** Radius cap kaki (u). */
export const PRINT_R = 0.22;

export interface Trail {
  readonly size: number;
  readonly w: number;
  readonly d: number;
  /** Pojok kiri-belakang area (koordinat peta). */
  ox: number;
  oz: number;
  /** Per piksel: jenis+1 (0 = kosong) dan waktu lahir. */
  readonly kind: Uint8Array;
  readonly born: Float32Array;
}

export function createTrail(size: number, worldW: number, worldD: number): Trail {
  return { size, w: worldW, d: worldD, ox: -worldW / 2, oz: -worldD / 2, kind: new Uint8Array(size * size), born: new Float32Array(size * size) };
}

/** Cap kaki bulat di (x, z) peta. Di luar area = diabaikan. */
export function stamp(t: Trail, x: number, z: number, kind: TrailKind, now: number): void {
  const sx = t.size / t.w;
  const sz = t.size / t.d;
  const cx = (x - t.ox) * sx;
  const cz = (z - t.oz) * sz;
  const rx = PRINT_R * sx;
  const rz = PRINT_R * sz;
  const k = TRAIL_KINDS.indexOf(kind) + 1;
  for (let j = Math.max(0, Math.floor(cz - rz)); j <= Math.min(t.size - 1, Math.ceil(cz + rz)); j++)
    for (let i = Math.max(0, Math.floor(cx - rx)); i <= Math.min(t.size - 1, Math.ceil(cx + rx)); i++) {
      const u = (i + 0.5 - cx) / rx;
      const v = (j + 0.5 - cz) / rz;
      // piksel tempat titik pusat jatuh selalu kena (cap kecil vs piksel besar)
      const home = i === Math.floor(cx) && j === Math.floor(cz);
      if (!home && u * u + v * v > 1) continue;
      t.kind[j * t.size + i] = k;
      t.born[j * t.size + i] = now;
    }
}

/** Kuat jejak 0..1 di piksel i (pudar linear sampai umur habis). */
export function strength(t: Trail, i: number, now: number): number {
  const k = t.kind[i];
  if (!k) return 0;
  const life = TRAIL_LIFE[TRAIL_KINDS[k - 1]];
  return Math.max(0, 1 - (now - t.born[i]) / life);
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
  t.kind.fill(0);
  for (let j = 0; j < n; j++) {
    const sj = j + dj;
    if (sj < 0 || sj >= n) continue;
    for (let i = 0; i < n; i++) {
      const si = i + di;
      if (si < 0 || si >= n) continue;
      t.kind[j * n + i] = kind[sj * n + si];
      t.born[j * n + i] = born[sj * n + si];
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
