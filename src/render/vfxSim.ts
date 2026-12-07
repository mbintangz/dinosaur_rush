// Simulasi partikel VFX (pure, tanpa Three): ring buffer struct-of-arrays, nol alokasi per frame.

/** Permukaan di bawah kaki dino. */
export type Ground = 'ground' | 'bridge' | 'mud' | 'swamp';
export type StripKind = 'river' | 'mud' | 'swamp';

/** Setengah kedalaman strip sungai/lumpur/rawa (sama dengan STRIP_DEPTH / 2 di decor.ts). */
export const STRIP_HALF = 2.5;

/** Strip ke-k ada di jarak 0.6·every + k·every (sama dengan decor.ts). Dino di z = 0. */
export function groundAt(distance: number, every: number, strip: StripKind): Ground {
  const first = every * 0.6;
  const rel = distance - first;
  if (rel < -STRIP_HALF) return 'ground';
  const k = Math.round(rel / every);
  if (Math.abs(rel - k * every) > STRIP_HALF) return 'ground';
  return strip === 'river' ? 'bridge' : strip;
}

/** Bentuk partikel; semua digambar procedural di fragment shader (1 draw call). */
export const SHAPE = { puff: 0, ring: 1, shard: 2, drop: 3, star: 4 } as const;
export type Shape = (typeof SHAPE)[keyof typeof SHAPE];

export interface Spawn {
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  life: number;
  /** ukuran awal -> akhir */
  size: number;
  size1?: number;
  /** warna 0xRRGGBB (sRGB) */
  color: number;
  alpha?: number;
  gravity?: number;
  /** redaman kecepatan per detik (0 = nggak ada) */
  drag?: number;
  /** bentuk procedural (lihat SHAPE) */
  shape?: Shape;
  /** sudut awal + putaran (rad/dtk), buat serpihan */
  rot?: number;
  spin?: number;
  /** berhenti di tanah (y = 0) */
  floor?: boolean;
}

/** Pool partikel ukuran tetap; partikel paling tua ditimpa kalau penuh. */
export class ParticlePool {
  readonly cap: number;
  limit: number;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly z: Float32Array;
  readonly vx: Float32Array;
  readonly vy: Float32Array;
  readonly vz: Float32Array;
  readonly life: Float32Array;
  readonly max: Float32Array;
  readonly s0: Float32Array;
  readonly s1: Float32Array;
  readonly color: Uint32Array;
  readonly a0: Float32Array;
  readonly grav: Float32Array;
  readonly drag: Float32Array;
  readonly shape: Uint8Array;
  readonly rot: Float32Array;
  readonly spin: Float32Array;
  readonly floor: Uint8Array;
  private cursor = 0;

  constructor(cap: number) {
    this.cap = cap;
    this.limit = cap;
    const f = () => new Float32Array(cap);
    this.x = f();
    this.y = f();
    this.z = f();
    this.vx = f();
    this.vy = f();
    this.vz = f();
    this.life = f();
    this.max = f();
    this.s0 = f();
    this.s1 = f();
    this.a0 = f();
    this.grav = f();
    this.drag = f();
    this.color = new Uint32Array(cap);
    this.shape = new Uint8Array(cap);
    this.rot = f();
    this.spin = f();
    this.floor = new Uint8Array(cap);
  }

  spawn(p: Spawn): void {
    const n = Math.max(1, Math.min(this.cap, this.limit));
    const i = this.cursor % n;
    this.cursor = (i + 1) % n;
    this.x[i] = p.x;
    this.y[i] = p.y;
    this.z[i] = p.z;
    this.vx[i] = p.vx ?? 0;
    this.vy[i] = p.vy ?? 0;
    this.vz[i] = p.vz ?? 0;
    this.life[i] = p.life;
    this.max[i] = p.life;
    this.s0[i] = p.size;
    this.s1[i] = p.size1 ?? p.size;
    this.color[i] = p.color;
    this.a0[i] = p.alpha ?? 1;
    this.grav[i] = p.gravity ?? 0;
    this.drag[i] = p.drag ?? 0;
    this.shape[i] = p.shape ?? SHAPE.puff;
    this.rot[i] = p.rot ?? 0;
    this.spin[i] = p.spin ?? 0;
    this.floor[i] = p.floor ? 1 : 0;
  }

  /** worldSpeed: dunia gerak ke +z (ke arah kamera) segini unit/detik. */
  step(dt: number, worldSpeed: number): void {
    for (let i = 0; i < this.cap; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (i >= this.limit) this.life[i] = 0;
      if (this.life[i] <= 0) continue;
      const d = this.drag[i] > 0 ? Math.exp(-this.drag[i] * dt) : 1;
      this.vx[i] *= d;
      this.vz[i] *= d;
      this.vy[i] = this.vy[i] * d - this.grav[i] * dt;
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      this.z[i] += (this.vz[i] + worldSpeed) * dt;
      this.rot[i] += this.spin[i] * dt;
      if (this.floor[i] && this.y[i] < 0) {
        this.y[i] = 0;
        this.vy[i] = 0;
        // jatuh ke genangan/tanah = cepat hilang
        this.life[i] = Math.min(this.life[i], 0.08);
      }
    }
  }

  /** 0..1 dari lahir ke mati. */
  age(i: number): number {
    return 1 - this.life[i] / this.max[i];
  }

  size(i: number): number {
    return this.s0[i] + (this.s1[i] - this.s0[i]) * this.age(i);
  }

  /** Alpha: muncul cepat, lalu memudar. */
  alpha(i: number): number {
    const a = this.age(i);
    return this.a0[i] * Math.min(1, a * 8) * (1 - a) ** 1.3;
  }

  active(): number {
    let n = 0;
    for (let i = 0; i < this.cap; i++) if (this.life[i] > 0) n++;
    return n;
  }

  clear(): void {
    this.life.fill(0);
  }
}

/** Deteksi langkah dari fase lari (sin(t·14) ganti tanda = satu telapak napak). */
export function stepCrossed(prevT: number, t: number, rate = 14): boolean {
  return Math.sign(Math.sin(prevT * rate)) !== Math.sign(Math.sin(t * rate)) && t > prevT;
}
