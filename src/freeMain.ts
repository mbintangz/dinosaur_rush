/**
 * Mode bebas 360 (S12, ?mode=free). Alur: pilih stage → pilih dino → 3-2-1 → lari.
 * Belum nulis save (dr.save.v1 nggak berubah); tutorial disembunyikan.
 */
import { createAudio } from './audio/engine';
import type { SfxId } from './audio/sfx';
import { createAnalogInput } from './input/analog';
import { CONFIG } from './logic/config';
import { DINO_IDS, SA_METER_MAX, type DinoId } from './logic/dinos';
import {
  createFreeGame,
  pauseFree,
  resumeFree,
  retryFreeWave,
  startFreeCountdown,
  stepFree,
  type FreeEvent,
  type FreeGame,
  type FreeStageId,
} from './logic/free/freeGame';
import { countdownValue } from './logic/game';
import { isDinoUnlocked, loadSave, UNLOCKS, type KV } from './logic/progress';
import { isStageId, STAGES } from './logic/stages';
import { loadAssets } from './render/assets';
import { DINO_FILE_IDS, dinoFile, EGG_FILE, OBSTACLE_KINDS, obstacleFile } from './render/assetContract';
import { createFreeScene } from './render/free/freeScene';
import { glRendererName } from './render/glInfo';
import { isSoftwareRenderer, setLook, setPatterns } from './render/materials';
import { dinoPortraits } from './render/preview';
import { createFpsSampler, nextTier, type Tier } from './render/quality';
import type { ThemeId } from './render/themes';
import { createHud } from './ui/hud';
import { createSelect } from './ui/select';
import { createStageSelect } from './ui/stageSelect';

const params = new URLSearchParams(location.search);
const debugLen = Number(params.get('len')) || undefined;
const fixedSeed = params.has('seed') ? Number(params.get('seed')) : null;
const showFps = params.get('fps') === '1';
const debugMeter = Math.min(SA_METER_MAX, Math.max(0, Number(params.get('meter')) || 0));
const debugStage: FreeStageId | null = (() => {
  const v = params.get('stage');
  return isStageId(v) && v !== 'tutorial' ? v : null;
})();

// Baca-saja: settings + unlock. Mode bebas S12 nggak nulis save.
const kv: KV = {
  get: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: () => {},
  remove: () => {},
};
const save = loadSave(kv);
let dino: DinoId = save.lastDino;
let stage: FreeStageId = debugStage ?? 'land';

document.body.classList.add('free');
const portraits = dinoPortraits(DINO_IDS);
const selectRoot = document.querySelector<HTMLElement>('#select')!;
const select = createSelect(selectRoot, portraits);
const stageSelect = createStageSelect(selectRoot, portraits);
const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
const hud = createHud(document.querySelector('#hud')!, document.querySelector('#overlay')!, document.querySelector('#countdown')!, () => pause());
const software = isSoftwareRenderer(glRendererName());
{
  const l = params.get('look');
  if (software && !l) setPatterns(false);
  setLook(l === 'toon' || l === 'lite' || l === 'real' ? l : software || save.settings.quality === 'low' || (save.settings.quality === 'auto' && save.settings.tier === 'low') ? 'lite' : 'real');
}
const view = createFreeScene(canvas);
const input = createAnalogInput(canvas);
if (params.get('debug') === '1') (window as unknown as { drFree: unknown }).drFree = { view, get state() { return state; } };

const audio = createAudio(save.settings);
const unlockAudio = () => void audio.unlock();
window.addEventListener('pointerdown', unlockAudio, { capture: true });
window.addEventListener('keydown', unlockAudio, { capture: true });
audio.playMusic('menu');

const q = save.settings.quality;
// Renderer software (CI/emulator): langsung tier low, kamera tinggi mode bebas render jauh lebih banyak dari mode lane.
let tier: Tier = q === 'auto' ? (software ? 'low' : (save.settings.tier ?? 'high')) : q;
view.setTier(tier);
const fpsSampler = createFpsSampler(3);
let sampling = false;

const newSeed = () => fixedSeed ?? Math.floor(Math.random() * 2 ** 31);
let state: FreeGame = pauseFree(createFreeGame(newSeed(), dino, stage, debugLen));
let started = false;

const themeFiles = (t: ThemeId) => OBSTACLE_KINDS.map((k) => obstacleFile(t, k));
const loadInBackground = (files: string[]) => void loadAssets(files).then(() => view.assetsReady());

function startRun() {
  const g = createFreeGame(newSeed(), dino, stage, debugLen);
  state = startFreeCountdown({ ...g, player: { ...g.player, meter: debugMeter || g.player.meter } });
  view.setDino(dino);
  view.setTheme(STAGES[stage].theme);
  view.reset(state);
  input.read();
  hud.hideOverlay();
  select.hide();
  stageSelect.hide();
  started = true;
  document.body.classList.remove('menu');
  audio.duck(false);
  audio.playMusic(STAGES[stage].theme);
  fpsSampler.reset();
  sampling = save.settings.quality === 'auto' && tier !== 'low';
}

function toMenu() {
  started = false;
  document.body.classList.add('menu');
  hud.setTimer(null);
}

function pickStage() {
  toMenu();
  hud.hideOverlay();
  select.hide();
  stageSelect.show({
    save,
    onPick: (id) => {
      if (id === 'tutorial') return;
      stage = id;
      view.setTheme(STAGES[id].theme);
      loadInBackground(themeFiles(STAGES[id].theme));
      pickDino();
    },
  });
  // tutorial lama (lane) nggak cocok buat mode bebas
  selectRoot.querySelector('.card.stage[data-id=tutorial]')?.remove();
  const note = document.createElement('p');
  note.className = 'total';
  note.textContent = '🧪 Mode bebas 360 (uji coba)';
  selectRoot.querySelector('h1')?.after(note);
  audio.playMusic('menu');
}

function pickDino() {
  toMenu();
  const def = STAGES[stage];
  const locked: Partial<Record<DinoId, number>> = {};
  for (const d of DINO_IDS) if (!isDinoUnlocked(save, d)) locked[d] = UNLOCKS.dino[d];
  select.show(
    def.recommended,
    (id) => {
      dino = id;
      startRun();
    },
    { recommended: def.recommended, stageName: def.name, onBack: pickStage, locked },
  );
}

function pause() {
  if (!started || (state.status !== 'running' && state.status !== 'countdown')) return;
  state = pauseFree(state);
  hud.showOverlay({
    title: 'Jeda',
    button: 'Lanjut',
    onPress: resume,
    alt: [
      { label: 'Ulangi', onPress: startRun },
      { label: 'Pilih stage', onPress: pickStage },
    ],
  });
  audio.duck(true);
}

function resume() {
  input.read();
  state = resumeFree(state);
  hud.hideOverlay();
  audio.duck(false);
}

const BA_SFX: Record<DinoId, SfxId> = { bronto: 'ba_dash', trex: 'ba_headbutt', stego: 'ba_dash' };
const SA_SFX: Record<DinoId, SfxId> = { bronto: 'sa_roll', trex: 'sa_bite', stego: 'sa_spin' };
const EVENT_SFX: Partial<Record<FreeEvent['type'], SfxId>> = { hit: 'hit', break: 'break', egg: 'egg', waveStart: 'wave_start' };

function handle(e: FreeEvent) {
  const fx = e.type === 'baStart' ? BA_SFX[state.player.dino] : e.type === 'saStart' ? SA_SFX[state.player.dino] : EVENT_SFX[e.type];
  if (fx && !(e.type === 'waveStart' && e.wave === 0)) audio.sfx(fx);
  if (e.type === 'hit') {
    view.hit();
    navigator.vibrate?.(80);
  } else if (e.type === 'break' && e.x !== undefined && e.z !== undefined) {
    view.breakAt(e.x, e.z, state.player.z);
    navigator.vibrate?.(30);
  } else if (e.type === 'egg' && e.x !== undefined && e.z !== undefined) {
    view.eggAt(e.x, e.z, state.player.z);
    navigator.vibrate?.(10);
  } else if (e.type === 'saStart') {
    navigator.vibrate?.([20, 40, 20]);
  } else if (e.type === 'saDenied') {
    hud.denied();
  } else if (e.type === 'waveStart' && e.wave !== undefined) {
    if (e.wave === 2) {
      hud.banner('Wave 3! NGEBUT!', true);
      navigator.vibrate?.([100, 50, 100]);
    } else if (e.wave === 1) hud.banner('Wave 2!');
  } else if (e.type === 'waveFailed') {
    navigator.vibrate?.([60, 60, 120]);
    hud.showOverlay({
      title: 'Coba lagi!',
      subtitle: `Mulai lagi dari Wave ${(e.wave ?? 0) + 1}`,
      button: 'Ulangi wave',
      onPress: () => {
        state = retryFreeWave(state);
        view.reset(state);
        input.read();
        hud.hideOverlay();
      },
      alt: [
        { label: 'Ulangi stage', onPress: startRun },
        { label: 'Pilih stage', onPress: pickStage },
      ],
    });
  } else if (e.type === 'timeUp') {
    navigator.vibrate?.([60, 60, 120]);
    hud.showOverlay({
      title: 'Waktu habis!',
      subtitle: `Sampai ${Math.round((state.maxZ / state.map.length) * 100)}% jalur. Gas lagi!`,
      button: 'Ulangi',
      onPress: startRun,
      alt: { label: 'Pilih stage', onPress: pickStage },
    });
  } else if (e.type === 'finished') {
    const left = Math.ceil(state.timeLeft);
    hud.showOverlay({
      title: 'Finish! 🏁',
      subtitle: `Sisa waktu ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} · 🥚 ${state.runStats.eggs} · kena ${state.runStats.hits}x`,
      button: 'Main lagi',
      onPress: startRun,
      alt: { label: 'Pilih stage', onPress: pickStage },
    });
  }
}

view.setDino(dino);
loadInBackground([...DINO_FILE_IDS.map(dinoFile), EGG_FILE, ...themeFiles(STAGES[stage].theme)]);
if (debugStage) startRun();
else pickStage();

window.addEventListener('resize', () => view.resize());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
  audio.suspend(document.hidden);
});
window.addEventListener('blur', pause);
window.addEventListener('pagehide', pause);
window.addEventListener('keydown', (e) => {
  if (e.repeat || (e.key !== 'p' && e.key !== 'P' && e.key !== 'Escape')) return;
  if (state.status === 'paused' && started) resume();
  else pause();
});

let last = performance.now();
let lastCountdown: number | null = null;
let fpsFrames = 0;
let fpsTime = 0;

function frame(now: number) {
  const rawDt = (now - last) / 1000;
  last = now;
  const frameDt = Math.min(rawDt, CONFIG.maxDt * CONFIG.maxSubsteps);
  if (sampling && state.status === 'running') {
    fpsSampler.add(rawDt);
    const avg = fpsSampler.avg();
    if (avg !== null) {
      sampling = false;
      const next = nextTier(tier, avg);
      if (next !== tier) {
        tier = next;
        view.setTier(tier);
      }
    }
  }

  const inp = input.read();
  const actions = state.status === 'running' ? inp.actions : [];
  for (const a of actions) if (a === 'jump') audio.sfx('jump');
  else if (a === 'slide') audio.sfx('duck');
  const cd = countdownValue(state);
  if (cd !== lastCountdown && cd !== null) audio.sfx('countdown_tick');
  lastCountdown = cd;

  const r = stepFree(state, { active: inp.active, ax: inp.ax, actions }, frameDt);
  state = r.state;
  r.events.forEach(handle);

  view.update(state, started && state.status === 'running' ? frameDt : 0);
  hud.update(state);
  hud.setTimer(started ? state.timeLeft : null);
  input.setMeter(state.player.meter / SA_METER_MAX);

  if (showFps) {
    fpsFrames++;
    fpsTime += frameDt;
    if (fpsTime >= 0.5) {
      hud.setFps(Math.round(fpsFrames / fpsTime));
      fpsFrames = 0;
      fpsTime = 0;
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
