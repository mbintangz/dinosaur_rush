// Efek suara sintetis (original), masing-masing ≤ 0.6 dtk.

export type SfxId =
  | 'jump'
  | 'duck'
  | 'lane'
  | 'ba_dash'
  | 'ba_headbutt'
  | 'sa_roll'
  | 'sa_bite'
  | 'sa_spin'
  | 'break'
  | 'egg'
  | 'hit'
  | 'caught'
  | 'wave_start'
  | 'star'
  | 'countdown_tick'
  | 'button';

export const SFX_IDS: readonly SfxId[] = [
  'jump', 'duck', 'lane', 'ba_dash', 'ba_headbutt', 'sa_roll', 'sa_bite', 'sa_spin',
  'break', 'egg', 'hit', 'caught', 'wave_start', 'star', 'countdown_tick', 'button',
];

export interface SynthKit {
  ctx: BaseAudioContext;
  out: AudioNode;
  noise: AudioBuffer;
}

/** Nada dengan sapuan frekuensi + envelope cepat. */
function tone(k: SynthKit, t: number, type: OscillatorType, f0: number, f1: number, dur: number, vol: number) {
  const o = k.ctx.createOscillator();
  const g = k.ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(k.out);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/** Desis noise lewat filter. */
function hiss(k: SynthKit, t: number, filter: BiquadFilterType, freq: number, dur: number, vol: number) {
  const s = k.ctx.createBufferSource();
  s.buffer = k.noise;
  const f = k.ctx.createBiquadFilter();
  f.type = filter;
  f.frequency.value = freq;
  const g = k.ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(k.out);
  s.start(t);
  s.stop(t + dur + 0.02);
}

export const SFX: Record<SfxId, (k: SynthKit, t: number) => void> = {
  jump: (k, t) => tone(k, t, 'square', 260, 620, 0.18, 0.25),
  duck: (k, t) => tone(k, t, 'square', 420, 160, 0.14, 0.2),
  lane: (k, t) => hiss(k, t, 'bandpass', 1800, 0.08, 0.25),
  ba_dash: (k, t) => {
    hiss(k, t, 'lowpass', 900, 0.25, 0.45);
    tone(k, t, 'sawtooth', 120, 220, 0.2, 0.12);
  },
  ba_headbutt: (k, t) => {
    tone(k, t, 'sine', 180, 60, 0.18, 0.6);
    hiss(k, t, 'lowpass', 600, 0.1, 0.3);
  },
  sa_roll: (k, t) => {
    tone(k, t, 'triangle', 90, 300, 0.5, 0.35);
    hiss(k, t, 'lowpass', 500, 0.5, 0.3);
  },
  sa_bite: (k, t) => {
    tone(k, t, 'square', 700, 120, 0.09, 0.3);
    tone(k, t + 0.4, 'square', 700, 120, 0.09, 0.3);
  },
  sa_spin: (k, t) => {
    hiss(k, t, 'bandpass', 1200, 0.5, 0.35);
    tone(k, t, 'triangle', 300, 900, 0.5, 0.15);
  },
  break: (k, t) => {
    hiss(k, t, 'lowpass', 1400, 0.3, 0.6);
    tone(k, t, 'sine', 140, 50, 0.25, 0.5);
  },
  egg: (k, t) => {
    tone(k, t, 'square', 1320, 1320, 0.06, 0.15);
    tone(k, t + 0.06, 'square', 1760, 1760, 0.1, 0.15);
  },
  hit: (k, t) => {
    tone(k, t, 'sawtooth', 220, 70, 0.3, 0.4);
    hiss(k, t, 'lowpass', 800, 0.2, 0.4);
  },
  caught: (k, t) => {
    hiss(k, t, 'lowpass', 300, 0.55, 0.6);
    tone(k, t, 'sawtooth', 110, 55, 0.5, 0.3);
  },
  wave_start: (k, t) => {
    tone(k, t, 'square', 523, 523, 0.12, 0.2);
    tone(k, t + 0.12, 'square', 659, 659, 0.12, 0.2);
    tone(k, t + 0.24, 'square', 784, 784, 0.25, 0.22);
  },
  star: (k, t) => {
    tone(k, t, 'triangle', 988, 1976, 0.25, 0.3);
    hiss(k, t, 'highpass', 6000, 0.2, 0.08);
  },
  countdown_tick: (k, t) => tone(k, t, 'sine', 880, 880, 0.08, 0.3),
  button: (k, t) => tone(k, t, 'triangle', 660, 990, 0.06, 0.2),
};
