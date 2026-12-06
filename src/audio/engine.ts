// Mesin audio Web Audio: musik prosedural (scheduler lookahead) + SFX. Diam total sampai unlock()
// dari gesture pertama; error apa pun ditelan supaya game nggak pernah berhenti gara-gara audio.
import { midiToHz, notesInWindow, type Note } from './schedule';
import { DANGER, SONGS, type SongId, type VoiceId } from './songs';
import { SFX, type SfxId, type SynthKit } from './sfx';

const TICK_MS = 25;
const LOOKAHEAD = 0.12;
const MUSIC_VOL = 0.5;
const SFX_VOL = 0.8;

export interface Audio {
  unlock(): Promise<void>;
  playMusic(id: SongId): void;
  setDanger(on: boolean): void;
  sfx(id: SfxId): void;
  setMusic(on: boolean): void;
  setSfx(on: boolean): void;
  duck(on: boolean): void;
  /** Tab disembunyikan: suspend context; balik: resume. */
  suspend(on: boolean): void;
  /** Buat tes: jumlah not yang sudah dijadwalkan. */
  scheduled(): number;
}

type Ctor = typeof AudioContext;

export function createAudio(opts: { music: boolean; sfx: boolean }, Ctx: Ctor | undefined = globalThis.AudioContext): Audio {
  let ctx: AudioContext | null = null;
  let musicGain: GainNode | null = null;
  let duckGain: GainNode | null = null;
  let sfxGain: GainNode | null = null;
  let kit: SynthKit | null = null;
  let musicOn = opts.music;
  let sfxOn = opts.sfx;
  let song: SongId | null = null;
  let songStart = 0;
  let scheduledUntil = 0;
  let danger = false;
  let count = 0;

  const playNote = (voice: VoiceId, n: Note, at: number, bpm: number, wave: OscillatorType) => {
    if (!ctx || !kit || !musicGain) return;
    count++;
    const dur = (n.len * 60) / bpm / 4;
    const sub: SynthKit = { ...kit, out: musicGain };
    if (voice === 'kick') {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.setValueAtTime(150, at);
      o.frequency.exponentialRampToValueAtTime(40, at + 0.14);
      g.gain.setValueAtTime(n.vel * 0.9, at);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
      o.connect(g).connect(musicGain);
      o.start(at);
      o.stop(at + 0.18);
      return;
    }
    if (voice === 'snare' || voice === 'hat') {
      const s = ctx.createBufferSource();
      s.buffer = sub.noise;
      const f = ctx.createBiquadFilter();
      f.type = voice === 'hat' ? 'highpass' : 'bandpass';
      f.frequency.value = voice === 'hat' ? 7000 : 1800;
      const g = ctx.createGain();
      const len = voice === 'hat' ? 0.04 : 0.14;
      g.gain.setValueAtTime(n.vel * 0.5, at);
      g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      s.connect(f).connect(g).connect(musicGain);
      s.start(at);
      s.stop(at + len + 0.02);
      return;
    }
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = voice === 'bass' ? 'sine' : voice === 'arp' ? 'triangle' : wave;
    o.frequency.value = midiToHz(n.midi);
    const peak = n.vel * (voice === 'lead' ? 0.16 : voice === 'bass' ? 0.35 : 0.12);
    const release = wave === 'triangle' && voice === 'lead' ? Math.min(dur, 0.18) : dur; // marimba = pendek
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(0.05, release));
    o.connect(g).connect(musicGain);
    o.start(at);
    o.stop(at + release + 0.05);
  };

  const tick = () => {
    if (!ctx || !song || ctx.state !== 'running') return;
    const s = SONGS[song];
    const from = Math.max(scheduledUntil, ctx.currentTime - songStart);
    const to = ctx.currentTime - songStart + LOOKAHEAD;
    if (to <= from) return;
    for (const [voice, pattern] of Object.entries(s.voices) as [VoiceId, Note[]][])
      for (const { at, note } of notesInWindow(pattern, s.loopSteps, s.bpm, from, to)) playNote(voice, note, songStart + at, s.bpm, s.leadWave);
    if (danger)
      for (const [voice, pattern] of Object.entries(DANGER.voices) as [VoiceId, Note[]][])
        for (const { at, note } of notesInWindow(pattern, DANGER.loopSteps, s.bpm, from, to)) playNote(voice, note, songStart + at, s.bpm, 'square');
    scheduledUntil = to;
  };

  const ramp = (g: GainNode | null, v: number, secs = 0.2) => {
    if (!ctx || !g) return;
    g.gain.cancelScheduledValues(ctx.currentTime);
    g.gain.setValueAtTime(g.gain.value, ctx.currentTime);
    g.gain.linearRampToValueAtTime(v, ctx.currentTime + secs);
  };

  const safe = (f: () => void) => {
    try {
      f();
    } catch (e) {
      console.warn('[audio]', e);
    }
  };

  return {
    async unlock() {
      if (!Ctx) return;
      try {
        if (!ctx) {
          ctx = new Ctx();
          duckGain = ctx.createGain();
          duckGain.connect(ctx.destination);
          musicGain = ctx.createGain();
          musicGain.gain.value = musicOn ? MUSIC_VOL : 0;
          musicGain.connect(duckGain);
          sfxGain = ctx.createGain();
          sfxGain.gain.value = sfxOn ? SFX_VOL : 0;
          sfxGain.connect(ctx.destination);
          const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
          const d = noise.getChannelData(0);
          for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
          kit = { ctx, out: sfxGain, noise };
          setInterval(tick, TICK_MS);
        }
        if (ctx.state === 'suspended') await ctx.resume();
      } catch (e) {
        console.warn('[audio] nggak bisa mulai:', e);
      }
    },
    playMusic(id) {
      if (song === id) return;
      song = id;
      if (ctx) {
        songStart = ctx.currentTime + 0.05;
        scheduledUntil = 0;
      }
    },
    setDanger(on) {
      danger = on;
    },
    sfx(id) {
      if (!ctx || !kit || !sfxOn || ctx.state !== 'running') return;
      safe(() => SFX[id](kit!, ctx!.currentTime + 0.005));
    },
    setMusic(on) {
      musicOn = on;
      ramp(musicGain, on ? MUSIC_VOL : 0);
    },
    setSfx(on) {
      sfxOn = on;
      ramp(sfxGain, on ? SFX_VOL : 0, 0.05);
    },
    duck(on) {
      ramp(duckGain, on ? 0 : 1);
    },
    suspend(on) {
      if (!ctx) return;
      void (on ? ctx.suspend() : ctx.resume()).catch(() => {});
    },
    scheduled: () => count,
  };
}

