// Simulasi bongkahan pecah (pure, tanpa three). Pakai dt game: ikut berhenti pas pause / hit-stop.
import { createRng } from '../../logic/rng';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Debris {
  /** Indeks potongan di set-nya. */
  readonly piece: number;
  /** Set potongan (mis. jenis bahan × bentuk). */
  readonly set: number;
  readonly pos: Vec3;
  readonly vel: Vec3;
  /** Euler (rad). */
  readonly rot: Vec3;
  /** rad/dtk. */
  readonly spin: Vec3;
  age: number;
  readonly life: number;
}

export const DEBRIS = {
  gravity: 18,
  bounce: 0.3,
  friction: 0.8,
  speed: [4, 7],
  up: [3, 6],
  life: [1.2, 1.8],
  fade: 0.3,
} as const;

/** Maks debris aktif per tier. */
export const DEBRIS_MAX = { high: 64, mid: 40, low: 16 } as const;

/** Skala tampil 0..1: fade di 0.3 dtk terakhir. */
export const debrisScale = (d: Pick<Debris, 'age' | 'life'>): number => Math.max(0, Math.min(1, (d.life - d.age) / DEBRIS.fade));

export function createDebrisSim(max: number) {
  const items: Debris[] = [];
  return {
    items: items as readonly Debris[],
    /** Potongan 0..pieces-1 dari `origin` (offset per potongan opsional), terlempar searah `dir` (dinormalisasi di xz). */
    spawn(origin: Vec3, dir: Vec3, pieces: number, seed: number, set = 0, offsets?: readonly Vec3[]): void {
      const rnd = createRng(seed >>> 0);
      const r = (a: readonly [number, number] | readonly number[]) => a[0] + (a[1] - a[0]) * rnd();
      const len = Math.hypot(dir.x, dir.z) || 1;
      const dx = dir.x / len;
      const dz = dir.z / len;
      for (let i = 0; i < pieces; i++) {
        const o = offsets?.[i] ?? { x: 0, y: 0, z: 0 };
        const sp = r(DEBRIS.speed);
        // nyebar ±35° di sekitar arah serangan + dorongan keluar dari titik potong
        const a = (rnd() - 0.5) * 1.2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const vx = (dx * ca - dz * sa) * sp + o.x * 2;
        const vz = (dz * ca + dx * sa) * sp + o.z * 2;
        items.push({
          piece: i,
          set,
          pos: { x: origin.x + o.x, y: Math.max(0, origin.y + o.y), z: origin.z + o.z },
          vel: { x: vx, y: r(DEBRIS.up), z: vz },
          rot: { x: rnd() * 6.28, y: rnd() * 6.28, z: rnd() * 6.28 },
          spin: { x: (rnd() - 0.5) * 12, y: (rnd() - 0.5) * 12, z: (rnd() - 0.5) * 12 },
          age: 0,
          life: r(DEBRIS.life),
        });
      }
      // lewat batas: buang yang paling tua (paling depan di array)
      if (items.length > max) items.splice(0, items.length - max);
    },
    step(dt: number): void {
      if (dt <= 0) return;
      for (const d of items) {
        d.age += dt;
        d.vel.y -= DEBRIS.gravity * dt;
        d.pos.x += d.vel.x * dt;
        d.pos.y += d.vel.y * dt;
        d.pos.z += d.vel.z * dt;
        d.rot.x += d.spin.x * dt;
        d.rot.y += d.spin.y * dt;
        d.rot.z += d.spin.z * dt;
        if (d.pos.y < 0) {
          d.pos.y = 0;
          d.vel.y = -d.vel.y * DEBRIS.bounce;
          d.vel.x *= DEBRIS.friction;
          d.vel.z *= DEBRIS.friction;
          d.spin.x *= DEBRIS.friction;
          d.spin.y *= DEBRIS.friction;
          d.spin.z *= DEBRIS.friction;
        }
      }
      for (let i = items.length - 1; i >= 0; i--) if (items[i].age >= items[i].life) items.splice(i, 1);
    },
    clear(): void {
      items.length = 0;
    },
  };
}
