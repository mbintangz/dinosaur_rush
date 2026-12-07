import type { DinoId } from '../dinos';
import { SA_METER_MAX } from '../dinos';
import type { FreeObstacle } from './collide';
import { FREE, FREE_SIZE } from './config';
import { FREE_EGG_SET, FREE_EGG_SPACING, type FreeEgg } from './field';
import { createFreeGame, type FreeGame, type FreeTutorialRow } from './freeGame';
import type { RallyMap } from './map';

export type TutorialStepId = 'steer' | 'jump' | 'slide' | 'ba' | 'sa' | 'coins';

export interface FreeTutorialStep {
  readonly id: TutorialStepId;
  readonly prompt: string;
  /** Isi baris: rintangan (x relatif tengah) atau 1 set telur. */
  readonly row: readonly { readonly kind: FreeObstacle['kind']; readonly x: number; readonly hw?: number }[] | 'coins';
  readonly meter?: number;
}

const W = FREE.halfWidth;
const across = (kind: 'rock' | 'block'): { kind: typeof kind; x: number }[] => {
  const step = FREE_SIZE[kind].hw * 2;
  const n = Math.ceil((W * 2) / step);
  return Array.from({ length: n }, (_, i) => ({ kind, x: -W + FREE_SIZE[kind].hw + i * step }));
};

export const FREE_TUTORIAL_STEPS: readonly FreeTutorialStep[] = [
  { id: 'steer', prompt: 'Geser jempol kiri/kanan buat belok!', row: [{ kind: 'block', x: 0 }] },
  { id: 'jump', prompt: 'Flick ke atas buat lompat!', row: [{ kind: 'low', x: 0, hw: W }] },
  { id: 'slide', prompt: 'Flick ke bawah buat sliding!', row: [{ kind: 'high', x: 0, hw: W }] },
  { id: 'ba', prompt: 'Pencet BA buat pecahin batu!', row: across('rock') },
  { id: 'sa', prompt: 'Meter penuh! Pencet SA!', row: across('block'), meter: SA_METER_MAX },
  { id: 'coins', prompt: 'Ambil 5 telur sekaligus = x2!', row: 'coins' },
];

/** Baris pertama di z ini, jarak antar baris segini (u). */
const FIRST = 40;
const GAP = 45;
/** Prompt muncul pas baris tinggal segini (u). */
const PROMPT_AT = 24;

const straight = (length: number): RallyMap => ({
  length,
  centerX: () => 0,
  clamp: (x, z, r) => ({ x: Math.min(W - r, Math.max(-W + r, x)), z: Math.max(0, z) }),
});

/** Tutorial bebas: jalur lurus, 6 baris berurutan, tanpa timer kalah, nyawa nggak berkurang. */
export function createFreeTutorial(dino: DinoId): FreeGame {
  const obstacles: FreeObstacle[] = [];
  const eggs: FreeEgg[] = [];
  const rows: FreeTutorialRow[] = FREE_TUTORIAL_STEPS.map((st, i) => {
    const z = FIRST + i * GAP;
    if (st.row === 'coins') {
      for (let k = 0; k < FREE_EGG_SET; k++) eggs.push({ id: eggs.length + 1, x: 0, z: z + k * FREE_EGG_SPACING, set: 0 });
      return { id: st.id, z, end: z + (FREE_EGG_SET - 1) * FREE_EGG_SPACING + 1, ids: [], set: 0 };
    }
    const ids = st.row.map((o) => {
      const id = obstacles.length + 1;
      obstacles.push({ id, x: o.x, z, hw: o.hw ?? FREE_SIZE[o.kind].hw, hd: FREE_SIZE[o.kind].hd, kind: o.kind, wave: 0 });
      return id;
    });
    const hd = Math.max(...st.row.map((o) => FREE_SIZE[o.kind].hd));
    return { id: st.id, z, end: z + hd + FREE.playerRadius, ids, meter: st.meter };
  });
  const length = FIRST + FREE_TUTORIAL_STEPS.length * GAP;
  const base = createFreeGame(1, dino, 'land', length);
  return {
    ...base,
    stageId: 'tutorial',
    map: straight(length),
    obstacles,
    eggs,
    tutorial: { step: 0, prompted: false, done: false, rows, promptAt: PROMPT_AT },
  };
}
