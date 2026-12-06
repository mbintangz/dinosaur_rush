// Lagu original Dinosaur Rush, ditulis sebagai data not (dimainkan synth Web Audio, tanpa sampel).
import type { Note } from './schedule';

export type SongId = 'menu' | 'land' | 'dirt' | 'forest';
export type VoiceId = 'lead' | 'arp' | 'bass' | 'kick' | 'snare' | 'hat';

export interface Song {
  readonly bpm: number;
  readonly loopSteps: number;
  /** Bentuk gelombang lead (warna tiap stage). */
  readonly leadWave: OscillatorType;
  readonly voices: Readonly<Partial<Record<VoiceId, readonly Note[]>>>;
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];

/** Derajat tangga nada (1 = tonika, 8 = oktaf atas, 0/-1.. = di bawah) -> MIDI. */
function deg(key: number, scale: number[], d: number): number {
  const i = d - 1;
  const oct = Math.floor(i / 7);
  return key + oct * 12 + scale[((i % 7) + 7) % 7];
}

interface Spec {
  bpm: number;
  key: number;
  scale: number[];
  leadWave: OscillatorType;
  /** Derajat akar akor per bar. */
  prog: number[];
  /** Melodi: [step, panjang, derajat]; dipakai berurutan, step absolut di loop. */
  melody: [number, number, number][];
  kick: number[];
  snare: number[];
  hat: number[];
  /** Pola arpeggio dalam satu bar: [step, nada akor 0/1/2/3]. */
  arp: [number, number][];
  bassSteps: number[];
}

function build(s: Spec): Song {
  const bars = s.prog.length;
  const loopSteps = bars * 16;
  const lead: Note[] = s.melody.map(([step, len, d]) => ({ step, len, midi: deg(s.key + 12, s.scale, d), vel: 0.55 }));
  const arp: Note[] = [];
  const bass: Note[] = [];
  const kick: Note[] = [];
  const snare: Note[] = [];
  const hat: Note[] = [];
  s.prog.forEach((root, b) => {
    const o = b * 16;
    const tones = [root, root + 2, root + 4, root + 7].map((d) => deg(s.key, s.scale, d));
    for (const [st, t] of s.arp) arp.push({ step: o + st, len: 2, midi: tones[t], vel: 0.25 });
    for (const st of s.bassSteps) bass.push({ step: o + st, len: 3, midi: deg(s.key - 24, s.scale, root), vel: 0.7 });
    for (const st of s.kick) kick.push({ step: o + st, len: 1, midi: 36, vel: 0.9 });
    for (const st of s.snare) snare.push({ step: o + st, len: 1, midi: 38, vel: 0.6 });
    for (const st of s.hat) hat.push({ step: o + st, len: 1, midi: 42, vel: st % 4 === 0 ? 0.35 : 0.2 });
  });
  return { bpm: s.bpm, loopSteps, leadWave: s.leadWave, voices: { lead, arp, bass, kick, snare, hat } };
}

/** Motif 2 bar (32 step) diulang dengan variasi; derajat relatif. */
const phrase = (start: number, notes: [number, number, number][]): [number, number, number][] =>
  notes.map(([st, len, d]) => [start + st, len, d]);

export const SONGS: Record<SongId, Song> = {
  // Tenang, 96 BPM: akor I-vi-IV-V, melodi panjang.
  menu: build({
    bpm: 96,
    key: 60,
    scale: MAJOR,
    leadWave: 'triangle',
    prog: [1, 6, 4, 5, 1, 6, 4, 5],
    melody: [
      ...phrase(0, [[0, 6, 5], [8, 4, 6], [12, 4, 5], [16, 8, 3], [28, 4, 2]]),
      ...phrase(32, [[0, 6, 4], [8, 4, 5], [12, 4, 6], [16, 12, 5]]),
      ...phrase(64, [[0, 6, 5], [8, 4, 8], [12, 4, 7], [16, 8, 6], [28, 4, 5]]),
      ...phrase(96, [[0, 4, 4], [4, 4, 3], [8, 4, 2], [16, 14, 1]]),
    ],
    kick: [0, 10],
    snare: [8],
    hat: [4, 12],
    arp: [[0, 0], [4, 1], [8, 2], [12, 1]],
    bassSteps: [0, 8],
  }),
  // Cerah, 120 BPM: lari di padang hijau.
  land: build({
    bpm: 120,
    key: 62,
    scale: MAJOR,
    leadWave: 'square',
    prog: [1, 5, 6, 4, 1, 5, 4, 5],
    melody: [
      ...phrase(0, [[0, 2, 1], [2, 2, 3], [4, 2, 5], [6, 2, 6], [8, 4, 5], [12, 2, 3], [16, 2, 2], [18, 2, 3], [20, 4, 5], [24, 6, 2]]),
      ...phrase(32, [[0, 2, 6], [2, 2, 5], [4, 2, 3], [6, 2, 5], [8, 4, 6], [12, 4, 8], [16, 2, 6], [18, 2, 5], [20, 4, 4], [24, 6, 5]]),
      ...phrase(64, [[0, 2, 1], [2, 2, 3], [4, 2, 5], [6, 2, 8], [8, 4, 7], [12, 2, 5], [16, 2, 4], [18, 2, 5], [20, 4, 6], [24, 6, 5]]),
      ...phrase(96, [[0, 3, 4], [3, 3, 5], [6, 2, 6], [8, 4, 5], [12, 4, 2], [16, 4, 3], [20, 4, 2], [24, 8, 1]]),
    ],
    kick: [0, 6, 8],
    snare: [4, 12],
    hat: [0, 2, 4, 6, 8, 10, 12, 14],
    arp: [[0, 0], [2, 1], [4, 2], [6, 1], [8, 0], [10, 1], [12, 2], [14, 3]],
    bassSteps: [0, 4, 8, 12],
  }),
  // "Twangy", 112 BPM, minor: danau lumpur & gurun.
  dirt: build({
    bpm: 112,
    key: 57,
    scale: MINOR,
    leadWave: 'sawtooth',
    prog: [1, 1, 6, 7, 1, 4, 6, 5],
    melody: [
      ...phrase(0, [[0, 3, 5], [3, 1, 4], [4, 4, 3], [10, 2, 1], [12, 4, 3], [16, 3, 4], [19, 1, 3], [20, 6, 1]]),
      ...phrase(32, [[0, 3, 6], [3, 1, 5], [4, 4, 4], [10, 2, 3], [12, 4, 4], [16, 8, 5], [26, 2, 4], [28, 4, 2]]),
      ...phrase(64, [[0, 3, 5], [3, 1, 6], [4, 4, 8], [10, 2, 7], [12, 4, 6], [16, 3, 4], [19, 1, 5], [20, 6, 6]]),
      ...phrase(96, [[0, 4, 5], [4, 4, 4], [8, 4, 3], [12, 4, 2], [16, 12, 1]]),
    ],
    kick: [0, 3, 8, 11],
    snare: [4, 12],
    hat: [2, 6, 10, 14],
    arp: [[0, 0], [3, 2], [6, 1], [8, 0], [11, 2], [14, 3]],
    bassSteps: [0, 3, 8, 11],
  }),
  // Kayak marimba (triangle pendek), 116 BPM: rawa & hutan.
  forest: build({
    bpm: 116,
    key: 64,
    scale: MINOR,
    leadWave: 'triangle',
    prog: [1, 3, 4, 3, 6, 4, 5, 5],
    melody: [
      ...phrase(0, [[0, 1, 1], [2, 1, 3], [4, 1, 5], [6, 1, 3], [8, 1, 8], [10, 1, 5], [12, 2, 3], [16, 1, 3], [18, 1, 5], [20, 1, 7], [22, 1, 5], [24, 4, 3]]),
      ...phrase(32, [[0, 1, 4], [2, 1, 6], [4, 1, 8], [6, 1, 6], [8, 2, 5], [12, 2, 3], [16, 1, 3], [18, 1, 5], [20, 2, 7], [24, 6, 5]]),
      ...phrase(64, [[0, 1, 6], [2, 1, 8], [4, 1, 10], [6, 1, 8], [8, 2, 6], [12, 2, 4], [16, 1, 4], [18, 1, 6], [20, 2, 8], [24, 4, 6]]),
      ...phrase(96, [[0, 1, 5], [2, 1, 7], [4, 1, 9], [6, 1, 7], [8, 2, 5], [12, 2, 2], [16, 8, 5], [26, 4, 2]]),
    ],
    kick: [0, 7, 10],
    snare: [4, 12],
    hat: [0, 3, 6, 8, 11, 14],
    arp: [[0, 0], [3, 1], [6, 2], [9, 3], [12, 2]],
    bassSteps: [0, 7, 10],
  }),
};

/** Lapisan bahaya wave 3: denyut bass rendah + hat 1/16 + kick rapat; ikut tempo lagu stage. */
export const DANGER: { loopSteps: number; voices: Partial<Record<VoiceId, Note[]>> } = {
  loopSteps: 16,
  voices: {
    bass: [0, 2, 4, 6, 8, 10, 12, 14].map((step) => ({ step, len: 1, midi: 33, vel: 0.5 })),
    hat: Array.from({ length: 16 }, (_, step) => ({ step, len: 1, midi: 42, vel: step % 2 ? 0.15 : 0.28 })),
    kick: [0, 4, 8, 10, 12].map((step) => ({ step, len: 1, midi: 36, vel: 0.8 })),
  },
};
