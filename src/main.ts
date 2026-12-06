import { createInput } from './input/input';
import { CONFIG } from './logic/config';
import { createGame, retryWave, setPaused, startCountdown, stepGame, type GameEvent, type GameState } from './logic/game';
import { CHASER } from './logic/chaser';
import { DINO_IDS, isDinoId, SA_METER_MAX, type DinoId } from './logic/dinos';
import { dinoPortraits } from './render/preview';
import { createScene } from './render/scene';
import { createHud } from './ui/hud';
import { createSelect } from './ui/select';

// Param debug (khusus tes): ?len=100 stage pendek, ?seed=42 track tetap, ?fps=1 tampilkan FPS.
const params = new URLSearchParams(location.search);
const debugLen = Number(params.get('len')) || undefined;
const fixedSeed = params.has('seed') ? Number(params.get('seed')) : null;
const showFps = params.get('fps') === '1';
// ?meter=100 -> mulai dengan meter SA penuh (buat ngetes jurus spesial)
const debugMeter = Math.min(SA_METER_MAX, Math.max(0, Number(params.get('meter')) || 0));
// ?hearts=1 -> mulai dengan 1 nyawa (buat ngetes "Coba lagi dari wave")
const debugHearts = Math.min(3, Math.max(0, Math.floor(Number(params.get('hearts')) || 0)));
// ?start=200 -> mulai di jarak tertentu (buat ngetes wave 3 langsung)
const debugStart = Math.max(0, Number(params.get('start')) || 0);
let retried = false;

const DINO_KEY = 'dr.dino';
let dino: DinoId = (() => {
  try {
    const v = localStorage.getItem(DINO_KEY);
    return isDinoId(v) ? v : 'bronto';
  } catch {
    return 'bronto';
  }
})();
const select = createSelect(document.querySelector('#select')!, dinoPortraits(DINO_IDS));

const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
const hud = createHud(document.querySelector('#hud')!, document.querySelector('#overlay')!, document.querySelector('#countdown')!, () => pause());
const view = createScene(canvas);
const input = createInput(canvas);

const newSeed = () => fixedSeed ?? Math.floor(Math.random() * 2 ** 31);
let state: GameState = setPaused(createGame(newSeed(), debugLen), true);
let started = false;

/** Mulai lari baru. Layar "Gas!" pertama langsung jalan; restart lewat hitung mundur. */
function startRun(withCountdown: boolean) {
  const g = createGame(newSeed(), debugLen, dino);
  const fresh = { ...g, distance: Math.min(debugStart, g.stageLength - 1), player: { ...g.player, meter: debugMeter || g.player.meter, hearts: debugHearts || g.player.hearts } };
  retried = false;
  view.setDino(dino);
  state = withCountdown ? startCountdown(fresh) : fresh;
  view.reset();
  input.drain();
  hud.hideOverlay();
  select.hide();
  started = true;
}

/** Layar pilih dino; withCountdown = dari layar Coba lagi/Tamat. */
function pickDino(withCountdown: boolean) {
  hud.hideOverlay();
  select.show(dino, (id) => {
    dino = id;
    try {
      localStorage.setItem(DINO_KEY, id);
    } catch {
      /* mode privat: abaikan */
    }
    startRun(withCountdown);
  });
}

function pause() {
  if (!started || (state.status !== 'running' && state.status !== 'countdown')) return;
  state = setPaused(state, true);
  hud.showOverlay({ title: 'Jeda', button: 'Lanjut', onPress: resume });
}

function resume() {
  input.drain();
  state = setPaused(state, false); // -> hitung mundur 3-2-1
  hud.hideOverlay();
}

view.setDino(dino);
pickDino(false);

window.addEventListener('resize', () => view.resize());

// Auto-pause: tab disembunyikan, notifikasi ditarik / app lain di depan (blur), atau halaman ditinggal.
document.addEventListener('visibilitychange', () => document.hidden && pause());
window.addEventListener('blur', pause);
window.addEventListener('pagehide', pause);
window.addEventListener('keydown', (e) => {
  if (e.repeat || (e.key !== 'p' && e.key !== 'P' && e.key !== 'Escape')) return;
  if (state.status === 'paused' && started) resume();
  else pause();
});

let last = performance.now();
let fpsFrames = 0;
let fpsTime = 0;

function handle(e: GameEvent) {
  if (e.type === 'hit') {
    view.hit();
    navigator.vibrate?.(80);
  } else if (e.type === 'break' && e.lane !== undefined && e.z !== undefined) {
    view.breakAt(e.lane, e.z, state.distance);
    navigator.vibrate?.(30);
  } else if (e.type === 'saStart') {
    navigator.vibrate?.([20, 40, 20]);
  } else if (e.type === 'saDenied') {
    hud.denied();
  } else if (e.type === 'waveStart' && e.wave !== undefined) {
    if (e.wave === 2) {
      hud.banner('Wave 3! AWAS METEOR!', true);
      view.shake(0.4);
      navigator.vibrate?.([100, 50, 100]);
    } else if (e.wave === 1) hud.banner('Wave 2!');
    else if (retried) hud.banner('Wave 1!');
  } else if (e.type === 'caught') {
    navigator.vibrate?.([100, 50, 100]);
  } else if (e.type === 'waveFailed') {
    navigator.vibrate?.([60, 60, 120]);
    const n = (e.wave ?? 0) + 1;
    hud.showOverlay({
      title: 'Coba lagi!',
      subtitle: `Mulai lagi dari Wave ${n}`,
      button: 'Ulangi wave',
      onPress: () => {
        state = retryWave(state);
        retried = true;
        view.resetTo(state);
        input.drain();
        hud.hideOverlay();
      },
      alt: { label: 'Ganti dino', onPress: () => pickDino(true) },
    });
  } else if (e.type === 'gameover') {
    navigator.vibrate?.([60, 60, 120]);
    hud.showOverlay({
      title: 'Coba lagi!',
      subtitle: 'Nyawamu habis. Ayo lari lagi!',
      button: 'Ulangi',
      onPress: () => startRun(true),
      alt: { label: 'Ganti dino', onPress: () => pickDino(true) },
    });
  } else if (e.type === 'finished') {
    hud.showOverlay({
      title: 'Tamat!',
      subtitle: 'Kamu lolos dari kepunahan... untuk sekarang 🦕',
      button: 'Main lagi',
      onPress: () => startRun(true),
      alt: { label: 'Ganti dino', onPress: () => pickDino(true) },
    });
  }
}

function frame(now: number) {
  // Substep: di FPS rendah game tetap jalan dengan kecepatan asli (maks 4 x maxDt per frame).
  const frameDt = Math.min((now - last) / 1000, CONFIG.maxDt * CONFIG.maxSubsteps);
  last = now;

  let commands = input.drain();
  if (state.status !== 'running') commands = [];
  let remaining = frameDt;
  for (let i = 0; i < CONFIG.maxSubsteps && remaining > 1e-6; i++) {
    const dt = Math.min(remaining, CONFIG.maxDt);
    remaining -= dt;
    const r = stepGame(state, dt, commands);
    commands = [];
    state = r.state;
    r.events.forEach(handle);
  }

  view.render(state, started && state.status === 'running' ? frameDt : 0);
  hud.update(state);
  const gap = state.chaserGap;
  hud.setVignette(gap === null || !started ? 0 : Math.max(0, 1 - gap / CHASER.maxGap), gap !== null && gap < 5 ? 3 : 1);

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
