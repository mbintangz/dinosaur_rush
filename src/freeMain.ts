/**
 * Mode bebas 360 (S12–S13, mode default sejak S13 T5). Alur: pilih stage → pilih dino → 3-2-1 → lari.
 * S13: tutorial bebas, misi + bintang ke dr.save.v1, setting gerak minim + kidal, hit-stop, danger wave 3.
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
  freeResult,
  freeTimeScale,
  type FreeEvent,
  type FreeGame,
  type FreeStageId,
} from './logic/free/freeGame';
import { createHitStop, HIT_FEEL } from './logic/free/hitStop';
import { createFreeTutorial, FREE_TUTORIAL_STEPS, type TutorialStepId } from './logic/free/tutorial';
import { evaluateRun, MISSIONS, missionProgress } from './logic/missions';
import { createMissionList } from './ui/missionList';
import { countdownValue } from './logic/common';
import { applyResult, isDinoUnlocked, loadSave, saveIsNewer, UNLOCKS, writeSave, type KV, type SaveV1 } from './logic/progress';
import { isStageId, STAGES, type StageId } from './logic/stages';
import { loadAssets } from './render/assets';
import { DINO_FILE_IDS, dinoFile, EGG_FILE, OBSTACLE_KINDS, obstacleFile } from './render/assetContract';
import { createFreeScene } from './render/free/freeScene';
import { glRendererName } from './render/glInfo';
import { isSoftwareRenderer, setLook, setPatterns } from './render/materials';
import { dinoPortraits } from './render/preview';
import { createFpsSampler, nextRung, rungOf, rungSpec, type Tier } from './render/quality';
import type { ThemeId } from './render/themes';
import { createHud } from './ui/hud';
import { nextQuality, QUALITY_LABEL, showHowTo } from './ui/howTo';
import { createResults } from './ui/results';
import { createCoinFly } from './ui/coinFly';
import { createSelect } from './ui/select';
import { createStageSelect } from './ui/stageSelect';
import { createTutorialPrompt, type Gesture } from './ui/tutorialPrompt';

const params = new URLSearchParams(location.search);
const debugLen = Number(params.get('len')) || undefined;
const fixedSeed = params.has('seed') ? Number(params.get('seed')) : null;
const showFps = params.get('fps') === '1';
const debugMeter = Math.min(SA_METER_MAX, Math.max(0, Number(params.get('meter')) || 0));
const debugStage: StageId | null = (() => {
  const v = params.get('stage');
  return isStageId(v) ? v : null;
})();
// ?obs=0 -> tanpa rintangan (khusus tes misi/save)
const debugNoObs = params.get('obs') === '0';

// Satu-satunya tempat yang nyentuh localStorage (mode privat = abaikan error).
const kv: KV = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* mode privat */
    }
  },
  remove(k) {
    try {
      localStorage.removeItem(k);
    } catch {
      /* mode privat */
    }
  },
};
let save: SaveV1 = loadSave(kv);
if (saveIsNewer(kv)) {
  const note = document.createElement('div');
  note.className = 'notice';
  note.textContent = 'Update game dulu ya, progres kamu dari versi yang lebih baru (nggak bakal ditimpa).';
  document.body.append(note);
}
let dino: DinoId = save.lastDino;
let stage: StageId = debugStage ?? 'land';

document.body.classList.add('free');
const portraits = dinoPortraits(DINO_IDS);
const selectRoot = document.querySelector<HTMLElement>('#select')!;
const select = createSelect(selectRoot, portraits);
const stageSelect = createStageSelect(selectRoot, portraits);
const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
const prompt = createTutorialPrompt(document.querySelector('#tprompt')!);
const results = createResults(document.querySelector('#overlay')!);
// koin terbang ke counter telur (S15 T3); counter naik pas koin sampai
const coinFly = createCoinFly(document.body, () => {
  const r = document.querySelector('#hud .eggs')?.getBoundingClientRect();
  return r ? { x: r.left + 12, y: r.top + r.height / 2 } : { x: 24, y: 60 };
});
const wallSecs = () => performance.now() / 1000;
const hud = createHud(document.querySelector('#hud')!, document.querySelector('#overlay')!, document.querySelector('#countdown')!, () => pause());
const software = isSoftwareRenderer(glRendererName());
{
  const l = params.get('look');
  if (software && !l) setPatterns(false);
  setLook(l === 'toon' || l === 'lite' || l === 'real' ? l : software || save.settings.quality === 'low' || (save.settings.quality === 'auto' && save.settings.tier === 'low') ? 'lite' : 'real');
}
const view = createFreeScene(canvas);
const input = createAnalogInput(canvas, { leftHanded: save.settings.leftHanded === true });
view.setReduceMotion(save.settings.reduceMotion === true);
coinFly.setReduceMotion(save.settings.reduceMotion === true);
const hitStop = createHitStop();
/** Hit-stop pas pecah (S14): 45 ms. */
const BREAK_STOP = 0.045;
if (params.get('debug') === '1') (window as unknown as { drFree: unknown }).drFree = { view, get state() { return state; } };

const audio = createAudio(save.settings);
const unlockAudio = () => void audio.unlock();
window.addEventListener('pointerdown', unlockAudio, { capture: true });
window.addEventListener('keydown', unlockAudio, { capture: true });
audio.playMusic('menu');

const q = save.settings.quality;
// Renderer software (CI/emulator): langsung tier low, kamera tinggi mode bebas render banyak.
let tier: Tier = q === 'auto' ? (software ? 'low' : (save.settings.tier ?? 'high')) : q;
view.setTier(tier);
/** Anak tangga rem darurat aktif (cuma jalan di Grafis 'auto'). */
let rung = rungOf(tier);
const fpsSampler = createFpsSampler(3);
let sampling = false;

const newSeed = () => fixedSeed ?? Math.floor(Math.random() * 2 ** 31);
const newGame = (): FreeGame => {
  if (stage === 'tutorial') return createFreeTutorial(dino);
  const g = createFreeGame(newSeed(), dino, stage, debugLen);
  return debugNoObs ? { ...g, obstacles: [] } : g;
};
let state: FreeGame = pauseFree(newGame());
let started = false;

function saveSettings(patch: Partial<SaveV1['settings']>) {
  save = { ...save, settings: { ...save.settings, ...patch } };
  writeSave(kv, save);
}

/** Toggle setting (layar stage & jeda): musik, suara, gerak minim, kidal. */
function settingsToggles(): HTMLElement {
  const row = document.createElement('div');
  row.className = 'toggles';
  const mk = (key: 'music' | 'sfx' | 'reduceMotion' | 'leftHanded', on: string, off: string, apply: (v: boolean) => void) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'toggle';
    b.dataset.key = key;
    const paint = () => {
      const v = save.settings[key] === true;
      b.textContent = v ? on : off;
      b.classList.toggle('off', !v);
      b.setAttribute('aria-pressed', String(v));
    };
    b.addEventListener('click', () => {
      const v = save.settings[key] !== true;
      saveSettings({ [key]: v });
      apply(v);
      paint();
    });
    paint();
    return b;
  };
  row.append(
    mk('music', '🎵 Musik', '🔇 Musik', (v) => audio.setMusic(v)),
    mk('sfx', '🔊 Suara', '🔇 Suara', (v) => audio.setSfx(v)),
    mk('reduceMotion', '🫨 Gerak minim: on', '🫨 Gerak minim: off', (v) => {
      view.setReduceMotion(v);
      coinFly.setReduceMotion(v);
    }),
    mk('leftHanded', '🫲 Kidal: on', '🫲 Kidal: off', (v) => input.setLeftHanded(v)),
  );
  // Grafis Auto → Tinggi → Rendah, langsung kepake & diingat
  const gfx = document.createElement('button');
  gfx.type = 'button';
  gfx.className = 'toggle';
  const paintGfx = () => (gfx.textContent = `🎨 Grafis: ${QUALITY_LABEL[save.settings.quality]}`);
  gfx.addEventListener('click', () => {
    applyQuality(nextQuality(save.settings.quality));
    paintGfx();
  });
  paintGfx();
  const how = document.createElement('button');
  how.type = 'button';
  how.className = 'toggle howto-btn';
  how.textContent = '❓ Cara main';
  how.addEventListener('click', () => showHowTo(started ? dino : null, () => how.focus()));
  row.append(gfx, how);
  return row;
}

/** Ganti setelan grafis: 'auto' balik ngukur FPS dari tier tersimpan, selain itu tier dipaksa. */
function applyQuality(qs: SaveV1['settings']['quality']) {
  saveSettings({ quality: qs });
  tier = qs === 'auto' ? (software ? 'low' : (save.settings.tier ?? 'high')) : qs;
  view.setTier(tier);
  rung = rungOf(tier);
  fpsSampler.reset();
  sampling = qs === 'auto' && started && tier !== 'low';
}

const vibrate = (p: number | number[]) => {
  if (!save.settings.reduceMotion) navigator.vibrate?.(p);
};

/** Progres misi live: "🥚 12/70 · 🪨 3/10 · …" */
function updateMissions() {
  if (!started || state.stageId === 'tutorial') return hud.setMissions(null);
  const r = freeResult(state);
  hud.setMissions(MISSIONS[state.stageId as FreeStageId].map((m) => missionProgress(m, r)).join(' · '));
}

const GESTURE: Record<TutorialStepId, Gesture> = { steer: 'swipe-lr', jump: 'swipe-up', slide: 'swipe-down', ba: 'tap', sa: 'tap', coins: null };
const KEYS: Record<TutorialStepId, string> = { steer: 'PC: ← / →', jump: 'PC: Spasi', slide: 'PC: ↓ / S', ba: 'PC: J', sa: 'PC: K', coins: '' };

const themeFiles = (t: ThemeId) => OBSTACLE_KINDS.map((k) => obstacleFile(t, k));
const loadInBackground = (files: string[]) => void loadAssets(files).then(() => view.assetsReady());

const themeOf = (st: StageId): ThemeId => (st === 'tutorial' ? 'land' : STAGES[st].theme);

function startRun() {
  const g = newGame();
  state = startFreeCountdown({ ...g, player: { ...g.player, meter: debugMeter || g.player.meter } });
  hitStop.reset();
  coinFly.clear();
  prompt.hide();
  view.setDino(dino);
  view.setTheme(themeOf(stage));
  view.reset(state);
  input.read();
  hud.hideOverlay();
  select.hide();
  stageSelect.hide();
  started = true;
  document.body.classList.remove('menu');
  audio.duck(false);
  audio.setDanger(false);
  hud.setVignette(0, 1);
  audio.playMusic(themeOf(stage));
  updateMissions();
  fpsSampler.reset();
  sampling = save.settings.quality === 'auto' && tier !== 'low';
}

function toMenu() {
  started = false;
  document.body.classList.add('menu');
  hud.setTimer(null);
  hud.setMissions(null);
  hud.setVignette(0, 1);
  prompt.hide();
  audio.setDanger(false);
}

function pickStage() {
  toMenu();
  hud.hideOverlay();
  select.hide();
  stageSelect.show({
    save,
    onPick: (id) => {
      stage = id;
      view.setTheme(themeOf(id));
      loadInBackground(themeFiles(themeOf(id)));
      if (id === 'tutorial') startRun();
      else pickDino();
    },
  });
  selectRoot.append(settingsToggles());
  audio.playMusic('menu');
}

function pickDino() {
  toMenu();
  if (stage === 'tutorial') return pickStage();
  const def = STAGES[stage];
  const locked: Partial<Record<DinoId, number>> = {};
  for (const d of DINO_IDS) if (!isDinoUnlocked(save, d)) locked[d] = UNLOCKS.dino[d];
  select.show(
    def.recommended,
    (id) => {
      dino = id;
      save = { ...save, lastDino: id };
      writeSave(kv, save);
      startRun();
    },
    { recommended: def.recommended, stageName: def.name, onBack: pickStage, locked, missions: { stage: def.id, stars: save.stars[def.id] } },
  );
}

/** Jeda: daftar misi + progres live (bukan tutorial), lalu toggle setting. */
function pauseExtra(): HTMLElement {
  const box = document.createElement('div');
  if (state.stageId !== 'tutorial') {
    const ml = document.createElement('div');
    const st = state.stageId as FreeStageId;
    createMissionList(ml).render(st, freeResult(state), save.stars[st]);
    box.append(ml);
  }
  box.append(settingsToggles());
  return box;
}

function pause() {
  if (!started || (state.status !== 'running' && state.status !== 'countdown')) return;
  state = pauseFree(state);
  coinFly.clear(); // counter sinkron paksa = runStats.eggs
  hud.showOverlay({
    title: 'Jeda',
    button: 'Lanjut',
    onPress: resume,
    alt: [
      { label: 'Ulangi', onPress: startRun },
      { label: 'Pilih stage', onPress: pickStage },
    ],
    extra: pauseExtra(),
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
  if (e.type === 'hit' || e.type === 'break' || e.type === 'egg' || e.type === 'setComplete') updateMissions();
  if (e.type === 'hit') {
    view.hit(state, e.obstacleId);
    hitStop.trigger(HIT_FEEL.stop);
    vibrate(HIT_FEEL.vibrateMs);
  } else if (e.type === 'break' && e.obstacleId !== undefined) {
    view.breakAt(state, e.obstacleId);
    hitStop.trigger(BREAK_STOP);
    vibrate(30);
  } else if (e.type === 'egg' && e.x !== undefined && e.z !== undefined) {
    view.eggAt(e.x, e.z, state.player.z);
    coinFly.launch(view.toScreen(e.x, 0.6, e.z, state.player.z), wallSecs());
    vibrate(10);
  } else if (e.type === 'setComplete') {
    hud.pop('x2!');
    hud.glow();
    view.setBurst(state);
    audio.sfx('star');
    vibrate([15, 30, 15]);
  } else if (e.type === 'tutorialPrompt' && e.step !== undefined) {
    const st = FREE_TUTORIAL_STEPS[e.step];
    prompt.show(st.prompt, GESTURE[st.id], KEYS[st.id] || undefined);
    vibrate(30);
  } else if (e.type === 'tutorialStepDone') {
    prompt.hide();
  } else if (e.type === 'tutorialDone') {
    save = { ...loadSave(kv), tutorialDone: true };
    writeSave(kv, save);
  } else if (e.type === 'saStart') {
    vibrate([20, 40, 20]);
  } else if (e.type === 'saDenied') {
    hud.denied();
  } else if (e.type === 'waveStart' && e.wave !== undefined) {
    if (e.wave === 2) {
      hud.banner('Wave 3! NGEBUT!', true);
      hud.setVignette(0.4, 1);
      audio.setDanger(true);
      vibrate([100, 50, 100]);
    } else if (e.wave === 1) hud.banner('Wave 2!');
  } else if (e.type === 'waveFailed') {
    vibrate([60, 60, 120]);
    hud.showOverlay({
      title: 'Coba lagi!',
      subtitle: `Mulai lagi dari Wave ${(e.wave ?? 0) + 1}`,
      button: 'Ulangi wave',
      onPress: () => {
        state = retryFreeWave(state);
        hitStop.reset();
        coinFly.clear();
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
    vibrate([60, 60, 120]);
    hud.showOverlay({
      title: 'Waktu habis!',
      subtitle: `Sampai ${Math.round((state.maxZ / state.map.length) * 100)}% jalur. Gas lagi!`,
      button: 'Ulangi',
      onPress: startRun,
      alt: { label: 'Pilih stage', onPress: pickStage },
    });
  } else if (e.type === 'finished' && state.stageId === 'tutorial') {
    finishTutorial();
  } else if (e.type === 'finished') {
    finishStage(state.stageId as FreeStageId);
  }
}

function finishTutorial() {
  prompt.hide();
  hud.showOverlay({
    title: 'Siap!',
    subtitle: 'Lo udah jago. Pilih stage pertama!',
    button: 'Pilih stage',
    onPress: pickStage,
    alt: { label: 'Ulangi tutorial', onPress: startRun },
  });
}

/** Tamat: nilai misi, simpan bintang terbaik (ambil ulang save dulu, tab lain mungkin udah nyimpen). */
function finishStage(st: FreeStageId) {
  const r = freeResult(state);
  coinFly.clear();
  audio.setDanger(false);
  hud.setVignette(0, 1);
  hud.setMissions(null);
  save = loadSave(kv);
  const res = evaluateRun(st, r);
  const hadStars = save.stars[st];
  const out = applyResult(save, st, res, r.eggs);
  save = out.save;
  writeSave(kv, save);
  out.newStars.forEach((_, k) => setTimeout(() => audio.sfx('star'), (0.4 + k * 0.3) * 1000));
  results.show({ stage: st, results: res, hadStars, newStars: out.newStars, unlocked: out.unlocked, eggs: r.eggs, rocks: r.rocks, onNext: pickStage, onReplay: startRun });
}

view.setDino(dino);
loadInBackground([...DINO_FILE_IDS.map(dinoFile), EGG_FILE, ...themeFiles(themeOf(stage))]);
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
  if (document.getElementById('howto')) return; // layar Cara main lagi kebuka (tutup lewat tombolnya)
  if (state.status === 'paused' && started) resume();
  else pause();
});

let last = performance.now();
let lastCountdown: number | null = null;
let fpsFrames = 0;
let fpsTime = 0;
/** ?stats=1: anak tangga + fps sample + draw call + tris (buat screenshot dari HP). */
const statsEl = params.get('stats') === '1' ? document.body.appendChild(document.createElement('div')) : null;
if (statsEl) statsEl.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:99;font:11px monospace;color:#fff;background:#0008;padding:2px 6px;border-radius:4px;pointer-events:none';
let statsAt = 0;
let statsFrames = 0;

function frame(now: number) {
  const rawDt = (now - last) / 1000;
  last = now;
  const frameDt = Math.min(rawDt, CONFIG.maxDt * CONFIG.maxSubsteps);
  if (sampling && state.status === 'running') {
    fpsSampler.add(rawDt);
    const avg = fpsSampler.avg();
    if (avg !== null) {
      sampling = false;
      const next = nextRung(rung, avg);
      if (next !== rung) {
        rung = next;
        view.setRung(rung);
        // sampel baru buat anak tangga berikutnya
        fpsSampler.reset();
        sampling = rung !== 'low';
        const t = rungSpec(rung).tier;
        // tier diingat (cuma turun), kecuali renderer software (CI/emulator)
        if (t !== tier) {
          tier = t;
          if (!software) saveSettings({ tier });
        }
      }
    }
  }
  if (statsEl && ++statsFrames && now - statsAt > 1000) {
    const m = view.memory();
    statsEl.textContent = `${rung} · ${Math.round((statsFrames * 1000) / (now - statsAt))} fps · ${((now - statsAt) / statsFrames).toFixed(1)} ms · ${m.calls} calls · ${(m.triangles / 1000).toFixed(1)}k tri`;
    statsAt = now;
    statsFrames = 0;
  }

  const inp = input.read();
  // hit-stop 60 ms: logika + render ditahan, aksi yang masuk di-buffer lalu dijalankan sesudahnya
  const held = hitStop.frame(frameDt, state.status === 'running' ? inp.actions : []);
  const actions = state.status === 'running' ? held.actions : [];
  const stepDt = hitStop.active ? 0 : held.dt;
  for (const a of actions) if (a === 'jump') audio.sfx('jump');
  else if (a === 'slide') audio.sfx('duck');
  const cd = countdownValue(state);
  if (cd !== lastCountdown && cd !== null) audio.sfx('countdown_tick');
  lastCountdown = cd;

  if (stepDt > 0 || state.status !== 'running') {
    const r = stepFree(state, { active: inp.active, ax: inp.ax, actions }, stepDt);
    state = r.state;
    r.events.forEach(handle);
  }

  view.update(state, started && state.status === 'running' ? stepDt * freeTimeScale(state) : 0);
  coinFly.update(now / 1000);
  hud.setPending(coinFly.pending);
  hud.update(state);
  hud.setTimer(started && state.stageId !== 'tutorial' ? state.timeLeft : null);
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
