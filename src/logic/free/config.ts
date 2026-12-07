/** Angka mode bebas (S12). Semua tuning di sini. */
export const FREE = {
  /** Setengah lebar jalur (u). Lebar 14 u. */
  halfWidth: 7,
  runSpeed: 10,
  /** Faktor kecepatan di wave index 2. */
  finalWaveFactor: 1.5,
  /** Detik dari 0 ke kecepatan penuh. */
  accelTime: 0.2,
  /** Habis jempol dilepas, dino lari terus segini (dtk) di speed & heading terakhir. */
  coastTime: 1.0,
  /** Sesudah coast, melambat sampai 0 dalam segini (dtk). */
  stopTime: 0.5,
  /** rad/dtk saat |ax| = 1. */
  turnRate: 2.4,
  deadzone: 0.15,
  playerRadius: 0.6,
  slideDuration: 0.8,
  /** Batas gerak per substep (u). */
  maxStep: 0.5,
  maxSubsteps: 8,
  /** Celah lolos minimal per baris (interval posisi pusat pemain, u). */
  minGap: 2.4,
  /** Jarak baris minimal dalam detik di kecepatan wave itu. */
  minRowTime: 0.6,
  startClear: 30,
  endClear: 30,
  breather: 20,
} as const;

export interface FreeWaveSpec {
  readonly gapMin: number;
  readonly gapMax: number;
  readonly countMin: number;
  readonly countMax: number;
  readonly speedFactor: number;
}

export const FREE_WAVES: readonly [FreeWaveSpec, FreeWaveSpec, FreeWaveSpec] = [
  { gapMin: 12, gapMax: 16, countMin: 2, countMax: 3, speedFactor: 1 },
  { gapMin: 9, gapMax: 12, countMin: 3, countMax: 4, speedFactor: 1 },
  { gapMin: 10, gapMax: 13, countMin: 3, countMax: 5, speedFactor: FREE.finalWaveFactor },
];

/** Setengah ukuran kotak rintangan: hw = x, hd = z. */
export const FREE_SIZE = {
  rock: { hw: 0.9, hd: 0.9 },
  block: { hw: 1.0, hd: 1.0 },
  low: { hw: 2.5, hd: 0.4 },
  high: { hw: 2.5, hd: 0.4 },
} as const;
