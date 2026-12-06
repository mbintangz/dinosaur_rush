import { DINOS, type DinoId } from './dinos';
import type { StageDef } from './stages';

export type MissionKind = 'finish' | 'eggs' | 'rocks' | 'noHit' | 'useDino';
export type MissionStage = StageDef['id'];

export interface Mission {
  readonly kind: MissionKind;
  readonly target?: number;
  readonly dino?: DinoId;
  readonly label: string;
  readonly special: boolean;
}

export interface RunResult {
  readonly finished: boolean;
  readonly dino: DinoId;
  readonly eggs: number;
  readonly rocks: number;
  readonly hits: number;
}

type Five = readonly [Mission, Mission, Mission, Mission, Mission];

const five = (eggs: number, rocks: number, dino: DinoId): Five => [
  { kind: 'finish', label: 'Tamatkan stage', special: false },
  { kind: 'eggs', target: eggs, label: `Kumpulkan ${eggs} telur emas`, special: false },
  { kind: 'rocks', target: rocks, label: `Pecahkan ${rocks} batu`, special: false },
  { kind: 'noHit', label: 'Tamat tanpa tertabrak', special: true },
  { kind: 'useDino', dino, label: `Tamat pakai ${DINOS[dino].name}`, special: true },
];

/** Keputusan Rukia (Sprint 5): 3 reguler + 2 spesial per stage, 1 bintang masing-masing. */
export const MISSIONS: Record<MissionStage, Five> = {
  land: five(40, 10, 'bronto'),
  dirt: five(60, 15, 'trex'),
  forest: five(80, 12, 'stego'),
};

/** Semua misi butuh stage tamat di run itu (nggak ada nilai parsial). */
export function missionDone(m: Mission, r: RunResult): boolean {
  if (!r.finished) return false;
  switch (m.kind) {
    case 'finish':
      return true;
    case 'eggs':
      return r.eggs >= (m.target ?? 0);
    case 'rocks':
      return r.rocks >= (m.target ?? 0);
    case 'noHit':
      return r.hits === 0;
    case 'useDino':
      return r.dino === m.dino;
  }
}

export function evaluateRun(stage: MissionStage, r: RunResult): boolean[] {
  return MISSIONS[stage].map((m) => missionDone(m, r));
}

/** Teks progres live: "🥚 23/40", "🪨 4/10", atau ✓/✗ (dari kondisi run sejauh ini). */
export function missionProgress(m: Mission, r: Omit<RunResult, 'finished'> & { finished?: boolean }): string {
  switch (m.kind) {
    case 'eggs':
      return `🥚 ${Math.min(r.eggs, m.target ?? 0)}/${m.target}`;
    case 'rocks':
      return `🪨 ${Math.min(r.rocks, m.target ?? 0)}/${m.target}`;
    case 'finish':
      return r.finished ? '✓' : '…';
    case 'noHit':
      return r.hits === 0 ? '✓' : '✗';
    case 'useDino':
      return r.dino === m.dino ? '✓' : '✗';
  }
}
