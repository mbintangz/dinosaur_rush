import type { Command, Lane } from './player';
import type { Obstacle, ObstacleKind } from './track';

export type TutorialStepId = 'lane' | 'jump' | 'duck' | 'ba' | 'sa' | 'chaser';

export interface TutorialObstacle {
  readonly lane: Lane;
  readonly kind: ObstacleKind;
}

export interface TutorialStep {
  readonly id: TutorialStepId;
  readonly prompt: string;
  /** Command yang menyelesaikan step; null = selesai sendiri setelah AUTO_STEP_TIME. */
  readonly expects: readonly Command[] | null;
  readonly obstacles: readonly TutorialObstacle[];
  readonly setMeter?: number;
}

export interface TutorialState {
  readonly step: number;
  readonly timeScale: number;
  readonly done: boolean;
  /** Prompt step sekarang sudah muncul. */
  readonly prompted: boolean;
  /** Input yang benar sudah diterima di step sekarang. */
  readonly satisfied: boolean;
  /** Waktu game (detik) sejak prompt, buat step tanpa input. */
  readonly stepT: number;
  /**
   * Input benar yang ditahan dulu sampai dino di titik tahan, biar timing-nya pasti pas
   * (anak 5 th biasanya langsung swipe begitu prompt muncul, masih 12 u dari rintangan).
   */
  readonly pending: Command | null;
}

const ALL: readonly Lane[] = [0, 1, 2];
const row = (kind: ObstacleKind): TutorialObstacle[] => ALL.map((lane) => ({ lane, kind }));

/**
 * Keputusan Rukia (Sprint 4). Rintangan jump/duck/ba dipasang di 3 lajur, jadi lajur mana pun
 * yang dipilih di step 1 tetap kena pelajarannya.
 */
export const TUTORIAL_STEPS: readonly TutorialStep[] = [
  { id: 'lane', prompt: 'Geser ke kiri atau kanan!', expects: ['left', 'right'], obstacles: [{ lane: 1, kind: 'block' }] },
  { id: 'jump', prompt: 'Geser ke atas buat lompat!', expects: ['jump'], obstacles: row('low') },
  { id: 'duck', prompt: 'Geser ke bawah buat nunduk!', expects: ['duck'], obstacles: row('high') },
  { id: 'ba', prompt: 'Tap buat serang & pecahin batu!', expects: ['ba'], obstacles: row('rock') },
  {
    id: 'sa',
    prompt: 'Bar penuh! Tahan layar buat jurus spesial!',
    expects: ['sa'],
    obstacles: [{ lane: 0, kind: 'low' }, { lane: 1, kind: 'block' }, { lane: 2, kind: 'low' }],
    setMeter: 100,
  },
  { id: 'chaser', prompt: 'Di Wave 3 awan meteor ngejar. Jangan sampai nabrak!', expects: null, obstacles: [] },
];

export const TUTORIAL = {
  firstZ: 40,
  spacing: 25,
  /** Prompt muncul & waktu melambat saat rintangan step tinggal segini. */
  promptAhead: 12,
  slowScale: 0.25,
  /** Selama input benar belum masuk, dino berhenti segini sebelum rintangan (nggak bisa kelewat). */
  holdAhead: 3,
  autoStepTime: 3,
  /** Jarak awan debu yang ditampilkan saat step 'chaser'. */
  chaserShowGap: 7,
  endMargin: 40,
} as const;

export function tutorialTrack(): { obstacles: Obstacle[]; stepZ: number[]; length: number } {
  const stepZ = TUTORIAL_STEPS.map((_, k) => TUTORIAL.firstZ + TUTORIAL.spacing * k);
  let id = 0;
  const obstacles: Obstacle[] = TUTORIAL_STEPS.flatMap((step, k) =>
    step.obstacles.map((o) => ({ id: id++, lane: o.lane, kind: o.kind, z: stepZ[k], wave: 0 as const })),
  );
  return { obstacles, stepZ, length: stepZ[stepZ.length - 1] + TUTORIAL.endMargin };
}

export const createTutorialState = (): TutorialState => ({
  step: 0,
  timeScale: 1,
  done: false,
  prompted: false,
  satisfied: false,
  stepT: 0,
  pending: null,
});

export const tutorialStepZ = (k: number): number => TUTORIAL.firstZ + TUTORIAL.spacing * k;
