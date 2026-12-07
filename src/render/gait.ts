// Gait prosedural (art book v0.3 §9 + riset gerak S14). Pure, tanpa three:
// fase per kaki, bob badan, condong saat belok, ayun ekor (lag), kepala stabil, pincang, event kontak kaki.
// Kecepatan & hitbox nggak pernah diubah di sini: pincang cuma ubah pose, frekuensi langkah tetap.
import type { DinoId } from '../logic/dinos';

export type GaitKind = 'biped' | 'quad';

export interface GaitDef {
  readonly kind: GaitKind;
  /** Langkah per detik di speed referensi 10 (satu siklus penuh semua kaki). */
  readonly baseFreq: number;
  /** Porsi siklus kaki napak tanah (lari < 0.5). */
  readonly duty: number;
  /** Naik-turun badan (u), 2x per siklus di biped. */
  readonly bob: number;
  /** Amplitudo ayun ekor (rad). */
  readonly tailSway: number;
  /** Kekuatan splash/riak tiap kontak (Bronto berat). */
  readonly weight: number;
}

export const GAITS: Record<DinoId, GaitDef> = {
  trex: { kind: 'biped', baseFreq: 1.9, duty: 0.35, bob: 0.08, tailSway: 0.18, weight: 1 },
  bronto: { kind: 'quad', baseFreq: 1.2, duty: 0.5, bob: 0.05, tailSway: 0.12, weight: 1.4 },
  stego: { kind: 'quad', baseFreq: 1.5, duty: 0.45, bob: 0.06, tailSway: 0.15, weight: 1.1 },
};

/** Offset fase per kaki. Biped [kanan, kiri]; quad trot diagonal [depan-ka, depan-ki, belakang-ka, belakang-ki]. */
const OFFSETS: Record<GaitKind, readonly number[]> = {
  biped: [0, 0.5],
  quad: [0, 0.5, 0.5, 0],
};

/** Kaki yang sakit pas pincang (indeks 0 = kanan depan / kanan). */
export const HURT_LEG = 0;
export const MAX_LEAN = (15 * Math.PI) / 180;
export const TAIL_LAG = 0.15;
export const LIMP_TAU = 0.4 / 3; // ~95% dalam 0.4 dtk

/** Frekuensi naik sublinear (langkah juga makin panjang), 0 kalau diam. */
export function gaitFreq(def: GaitDef, speed: number): number {
  if (speed <= 0.05) return 0;
  return def.baseFreq * Math.pow(speed / 10, 0.6);
}

export interface LegPose {
  /** Fase lokal 0..1: [0, duty) napak, [duty, 1) ayun. */
  readonly phase: number;
  readonly stance: boolean;
  /** Tinggi angkat kaki 0..1 (0 saat napak). */
  readonly lift: number;
  /** Maju-mundur kaki relatif pinggul, -1..1 (1 = paling depan). */
  readonly swing: number;
}

export interface GaitPose {
  readonly legs: readonly LegPose[];
  /** Offset tinggi badan (u). */
  readonly bodyY: number;
  /** Condong samping (rad, + = ke kanan). */
  readonly roll: number;
  /** Angguk badan (rad). */
  readonly pitch: number;
  /** Ayun ekor (rad). */
  readonly tailYaw: number;
  /** Turun ekor tambahan pas pincang (rad). */
  readonly tailDrop: number;
  /** Bob kepala kompensasi (u), kecil = kepala stabil. */
  readonly headY: number;
  /** Nilai pincang aktual 0..1 (sudah di-smooth). */
  readonly limp: number;
}

export interface Contact {
  readonly leg: number;
  /** 0..1+ buat skala splash/debu (berat dino, landing dikali di luar). */
  readonly strength: number;
}

export interface GaitInput {
  /** Kecepatan maju (u/dtk). */
  readonly speed: number;
  /** Kecepatan belok (rad/dtk, + = kanan). */
  readonly turnRate: number;
  /** Target pincang 0..1 (1 = nyawa tinggal 1). */
  readonly limp: number;
  /** Lagi di udara: kaki dilipat, nggak ada kontak. */
  readonly airborne?: boolean;
}

const TAU = Math.PI * 2;
const frac = (v: number) => v - Math.floor(v);

export function createGait(def: GaitDef) {
  const offs = OFFSETS[def.kind];
  let phase = 0;
  let limp = 0;
  let lean = 0;
  const legPhase = (p: number, i: number) => frac(p + offs[i]);
  return {
    get phase() {
      return phase;
    },
    step(dt: number, inp: GaitInput): { pose: GaitPose; contacts: Contact[] } {
      const freq = gaitFreq(def, inp.speed);
      const prev = phase;
      phase += freq * dt;
      limp += (Math.min(Math.max(inp.limp, 0), 1) - limp) * (1 - Math.exp(-dt / LIMP_TAU));
      const targetLean = Math.max(-MAX_LEAN, Math.min(MAX_LEAN, inp.turnRate * inp.speed * 0.02));
      lean += (targetLean - lean) * (1 - Math.exp(-dt / 0.12));

      const contacts: Contact[] = [];
      const legs: LegPose[] = offs.map((_, i) => {
        // Kaki sakit: napaknya lebih pendek (cepet-cepet diangkat), frekuensi tetap.
        const duty = i === HURT_LEG ? def.duty * (1 - 0.3 * limp) : def.duty;
        const p = legPhase(phase, i);
        if (!inp.airborne && freq > 0 && Math.floor(prev + offs[i]) !== Math.floor(phase + offs[i])) {
          contacts.push({ leg: i, strength: def.weight * (i === HURT_LEG ? 1 - 0.4 * limp : 1) });
        }
        const stance = !inp.airborne && p < duty;
        const sw = stance ? 1 - (2 * p) / duty : -1 + (2 * (p - duty)) / (1 - duty);
        const lift = inp.airborne ? 0.6 : stance ? 0 : Math.sin(((p - duty) / (1 - duty)) * Math.PI);
        return { phase: p, stance, lift, swing: freq > 0 ? sw : 0 };
      });

      const moving = freq > 0 ? 1 : 0;
      const hurtStance = legs[HURT_LEG].stance ? 1 : 0;
      const bobWave = def.kind === 'biped' ? Math.cos(phase * TAU * 2) : Math.cos(phase * TAU * 2) * 0.7;
      const bodyY = moving * (def.bob * bobWave - limp * 0.06 * hurtStance);
      const side = HURT_LEG % 2 === 0 ? 1 : -1;
      const roll = lean + moving * limp * 0.08 * hurtStance * side;
      const pitch = moving * (def.bob * 0.6 * Math.sin(phase * TAU * 2) + limp * 0.04 * hurtStance);
      const tailYaw = moving * def.tailSway * Math.sin((phase - TAIL_LAG * freq) * TAU) - lean * 0.5;
      const headY = -bodyY * (0.7 - 0.4 * limp);
      return {
        pose: { legs, bodyY, roll, pitch, tailYaw, tailDrop: limp * 0.25, headY, limp },
        contacts,
      };
    },
  };
}
