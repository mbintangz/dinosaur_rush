// Penjadwalan not (pure): dipakai engine Web Audio & dites di Vitest.

export interface Note {
  /** Posisi dalam loop (step 1/16). */
  readonly step: number;
  /** Panjang (step). */
  readonly len: number;
  readonly midi: number;
  /** 0..1 */
  readonly vel: number;
}

/** Waktu (detik) step ke-n di tempo bpm; default 4 step per ketukan (1/16). */
export function stepTime(bpm: number, step: number, stepsPerBeat = 4): number {
  return (step * 60) / bpm / stepsPerBeat;
}

export const midiToHz = (m: number): number => 440 * 2 ** ((m - 69) / 12);

/** Not yang mulai di [fromSec, toSec), dengan loop berulang (waktu relatif ke awal lagu). */
export function notesInWindow(pattern: readonly Note[], loopSteps: number, bpm: number, fromSec: number, toSec: number): Array<{ at: number; note: Note }> {
  const loopLen = stepTime(bpm, loopSteps);
  const out: Array<{ at: number; note: Note }> = [];
  if (toSec <= fromSec || loopLen <= 0) return out;
  const first = Math.floor(fromSec / loopLen);
  const last = Math.floor(toSec / loopLen);
  for (let k = first; k <= last; k++)
    for (const note of pattern) {
      const at = k * loopLen + stepTime(bpm, note.step);
      if (at >= fromSec - 1e-9 && at < toSec - 1e-9) out.push({ at: Math.round(at * 1e6) / 1e6, note });
    }
  return out.sort((a, b) => a.at - b.at);
}
