/** Data serangan tiap dino (keputusan Rukia, Sprint 2). Serangan = data, bukan kode. */
export type DinoId = 'bronto' | 'trex' | 'stego';

/** Area serangan mode bebas, di frame pemain (maju = heading). box: maju reachMin..reachAhead × ±halfWidth. circle: radius di sekeliling dino. */
export type AttackArea = { readonly kind: 'box'; readonly halfWidth: number } | { readonly kind: 'circle'; readonly radius: number };

export interface AttackDef {
  /** Lama serangan aktif (detik). */
  readonly duration: number;
  /** Cooldown setelah mulai (khusus BA; SA dibatasi meter). */
  readonly cooldown: number;
  readonly speedFactor: number;
  readonly invulnerable: boolean;
  /** Mode lane (dihapus di S13 Task 5). */
  readonly lanes: 'self' | 'self+adjacent';
  /** Mode bebas. */
  readonly area: AttackArea;
  /** Jangkauan ke depan (unit) dari posisi dino. */
  readonly reachAhead: number;
  /** Jarak minimum ke depan supaya kena (default 0). */
  readonly reachMin?: number;
  readonly breaks: 'rock' | 'all';
  /** Momen serangan kena (detik sejak mulai), atau 'continuous' = selama aktif. */
  readonly strikes: readonly number[] | 'continuous';
}

export interface DinoDef {
  readonly id: DinoId;
  readonly name: string;
  readonly baName: string;
  readonly saName: string;
  readonly ba: AttackDef;
  readonly sa: AttackDef;
}

const DASH: AttackDef = {
  duration: 0.5,
  cooldown: 1.5,
  speedFactor: 1.6,
  invulnerable: false,
  lanes: 'self',
  area: { kind: 'box', halfWidth: 1.0 },
  reachAhead: 0.8,
  breaks: 'rock',
  strikes: 'continuous',
};

export const DINOS: Record<DinoId, DinoDef> = {
  bronto: {
    id: 'bronto',
    name: 'Bronto',
    baName: 'Dash',
    saName: 'Guling x2',
    ba: DASH,
    sa: { duration: 1.6, cooldown: 0, speedFactor: 1, invulnerable: true, lanes: 'self', area: { kind: 'box', halfWidth: 1.2 }, reachAhead: 0.8, breaks: 'all', strikes: 'continuous' },
  },
  trex: {
    id: 'trex',
    name: 'T-Rex',
    baName: 'Seruduk',
    saName: 'Kepala Raksasa',
    // QA S2–5 M2: aktif terus 0,35 dtk, jangkauan 0,5–5 u → jendela efektif ≈0,8 dtk di speed 10.
    ba: { duration: 0.35, cooldown: 1.0, speedFactor: 1, invulnerable: false, lanes: 'self', area: { kind: 'box', halfWidth: 1.0 }, reachAhead: 5, reachMin: 0.5, breaks: 'rock', strikes: 'continuous' },
    // S13: Kepala Raksasa 1.2 dtk, box lebar 4.4 u (render: kepala skala 2.2).
    sa: { duration: 1.2, cooldown: 0, speedFactor: 1, invulnerable: true, lanes: 'self', area: { kind: 'box', halfWidth: 2.2 }, reachAhead: 4.5, breaks: 'all', strikes: 'continuous' },
  },
  stego: {
    id: 'stego',
    name: 'Stego',
    baName: 'Dash',
    saName: 'Putar ekor',
    ba: DASH,
    sa: { duration: 0.8, cooldown: 0, speedFactor: 1, invulnerable: true, lanes: 'self+adjacent', area: { kind: 'circle', radius: 3 }, reachAhead: 3, breaks: 'all', strikes: 'continuous' },
  },
};

export const DINO_IDS: readonly DinoId[] = ['bronto', 'trex', 'stego'];
export const isDinoId = (x: unknown): x is DinoId => typeof x === 'string' && (DINO_IDS as readonly string[]).includes(x);

export const SA_METER_MAX = 100;
export const METER_PER_ROCK = 20;
export const METER_PER_PASS = 4;
