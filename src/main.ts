import { createInput } from './input/input';
import { CONFIG } from './logic/config';
import { createGame, retryWave, setPaused, startCountdown, stepGame, type GameEvent, type GameState } from './logic/game';
import { CHASER } from './logic/chaser';
import { DINO_IDS, SA_METER_MAX, type DinoId } from './logic/dinos';
import { dinoPortraits } from './render/preview';
import { createScene } from './render/scene';
import { isSoftwareRenderer, setLook, setPatterns } from './render/materials';

/** Nama GPU dari context WebGL sementara (null kalau nggak bisa dibaca). */
function glRendererName(): string | null {
  try {
    const gl = document.createElement('canvas').getContext('webgl2') ?? document.createElement('canvas').getContext('webgl');
    if (!gl) return null;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  } catch {
    return null;
  }
}
import { createHud } from './ui/hud';
import { createSelect } from './ui/select';
import { createStageSelect } from './ui/stageSelect';
import { nextQuality, QUALITY_LABEL, showHowTo } from './ui/howTo';
import { createTutorialPrompt, type Gesture } from './ui/tutorialPrompt';
import { isStageId, STAGES, type StageId } from './logic/stages';
import { TUTORIAL_STEPS, type TutorialStepId } from './logic/tutorial';
import { applyResult, isDinoUnlocked, loadSave, saveIsNewer, UNLOCKS, writeSave, type KV, type QualitySetting, type SaveV1 } from './logic/progress';
import { evaluateRun, type MissionStage } from './logic/missions';
import type { Egg, Obstacle } from './logic/track';
import { createResults } from './ui/results';
import { createMissionList } from './ui/missionList';
import { loadAssets } from './render/assets';
import { DINO_FILE_IDS, dinoFile, EGG_FILE, OBSTACLE_KINDS, obstacleFile } from './render/assetContract';
import type { ThemeId } from './render/themes';
import { createAudio } from './audio/engine';
import type { SfxId } from './audio/sfx';
import { countdownValue } from './logic/game';
import { createFpsSampler, nextTier, type Tier } from './render/quality';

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
// ?stage=land|dirt|forest|tutorial -> lewati layar pilih, langsung main
const debugStage: StageId | null = (() => {
  const v = params.get('stage');
  return isStageId(v) ? v : null;
})();
let retried = false;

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
// QA S2–5 L2: save dari game versi lebih baru → baca-saja, kasih tahu pemain
if (saveIsNewer(kv)) {
  const note = document.createElement('div');
  note.className = 'notice';
  note.textContent = 'Update game dulu ya, progres kamu dari versi yang lebih baru (nggak bakal ditimpa).';
  document.body.append(note);
}
let dino: DinoId = save.lastDino;
// ?eggs=all -> telur di semua tempat kosong; ?obs=0 -> tanpa rintangan (khusus tes misi/unlock)
const debugEggsAll = params.get('eggs') === 'all';
const debugNoObs = params.get('obs') === '0';
let stage: StageId = debugStage ?? 'land';

const portraits = dinoPortraits(DINO_IDS);
const selectRoot = document.querySelector<HTMLElement>('#select')!;
const select = createSelect(selectRoot, portraits);
const stageSelect = createStageSelect(selectRoot, portraits);
const prompt = createTutorialPrompt(document.querySelector('#tprompt')!);

const GESTURE: Record<TutorialStepId, Gesture> = { lane: 'swipe-lr', jump: 'swipe-up', duck: 'swipe-down', ba: 'tap', sa: 'hold', chaser: null };
const KEYS: Record<TutorialStepId, string> = {
  lane: 'PC: ← / →',
  jump: 'PC: ↑ / W',
  duck: 'PC: ↓ / S',
  ba: 'PC: Spasi',
  sa: 'PC: Shift',
  chaser: '',
};

const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
const hud = createHud(document.querySelector('#hud')!, document.querySelector('#overlay')!, document.querySelector('#countdown')!, () => pause());
// Look (art bible v0.2): ?look=toon|lite|real buat A/B; HP yang ke-save tier low pakai 'lite'.
{
  const l = params.get('look');
  // Renderer software (CI/emulator): 'lite' tanpa pola, biar nggak nge-freeze main thread. ?look= tetap menang.
  const software = isSoftwareRenderer(glRendererName());
  if (software && !l) setPatterns(false);
  setLook(l === 'toon' || l === 'lite' || l === 'real' ? l : software || save.settings.quality === 'low' || (save.settings.quality === 'auto' && save.settings.tier === 'low') ? 'lite' : 'real');
}
const view = createScene(canvas);
const input = createInput(canvas);
// ?debug=1 -> window.drView buat QA (cek kebocoran GPU saat ganti tema)
if (params.get('debug') === '1') (window as unknown as { drView: typeof view }).drView = view;

// Audio: diam sampai gesture pertama (aturan browser), musik & suara bisa dimatikan; game tetap kebaca tanpa suara.
const audio = createAudio(save.settings);
const unlockAudio = () => void audio.unlock();
window.addEventListener('pointerdown', unlockAudio, { capture: true });
window.addEventListener('keydown', unlockAudio, { capture: true });
document.addEventListener('click', (e) => {
  if ((e.target as HTMLElement | null)?.closest('button')) audio.sfx('button');
});
audio.playMusic('menu');

function saveSettings(patch: Partial<SaveV1['settings']>) {
  save = { ...save, settings: { ...save.settings, ...patch } };
  writeSave(kv, save);
}

/** Tombol Musik / Suara (layar judul & jeda). */
function soundToggles(): HTMLElement {
  const row = document.createElement('div');
  row.className = 'toggles';
  const mk = (label: string, key: 'music' | 'sfx', apply: (on: boolean) => void) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'toggle';
    const paint = () => {
      const on = save.settings[key];
      b.textContent = `${on ? (key === 'music' ? '🎵' : '🔊') : '🔇'} ${label}`;
      b.classList.toggle('off', !on);
      b.setAttribute('aria-pressed', String(on));
    };
    b.addEventListener('click', () => {
      const on = !save.settings[key];
      saveSettings({ [key]: on });
      apply(on);
      paint();
    });
    paint();
    return b;
  };
  row.append(mk('Musik', 'music', (on) => audio.setMusic(on)), mk('Suara', 'sfx', (on) => audio.setSfx(on)));
  // Sprint 7 T3: Grafis Auto → Tinggi → Rendah, langsung kepake & diingat
  const gfx = document.createElement('button');
  gfx.type = 'button';
  gfx.className = 'toggle';
  const paintGfx = () => (gfx.textContent = `🎨 Grafis: ${QUALITY_LABEL[save.settings.quality]}`);
  gfx.addEventListener('click', () => {
    applyQuality(nextQuality(save.settings.quality));
    paintGfx();
  });
  paintGfx();
  row.append(gfx);
  return row;
}

/** Tombol "❓ Cara main" (layar judul & jeda). Tutup → balik ke layar asal. */
function howToButton(dinoFor: () => DinoId | null): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'toggle howto-btn';
  b.textContent = '❓ Cara main';
  b.addEventListener('click', () => showHowTo(dinoFor(), () => b.focus()));
  return b;
}

/** Ganti setelan grafis: 'auto' balik ngukur FPS dari tier tersimpan, selain itu tier dipaksa. */
function applyQuality(qs: QualitySetting) {
  saveSettings({ quality: qs });
  tier = qs === 'auto' ? (save.settings.tier ?? 'high') : qs;
  view.setTier(tier);
  fpsSampler.reset();
  sampling = qs === 'auto' && started && tier !== 'low';
}

// Tier kualitas: 'auto' ukur FPS 3 dtk pertama tiap run (setelah 3-2-1), cuma turun, diingat di save.
const q = save.settings.quality;
let tier: Tier = q === 'auto' ? (save.settings.tier ?? 'high') : q;
view.setTier(tier);
const fpsSampler = createFpsSampler(3);
let sampling = false;

const newSeed = () => fixedSeed ?? Math.floor(Math.random() * 2 ** 31);
let state: GameState = setPaused(createGame(newSeed(), debugLen, dino, stage), true);
let started = false;

/** Mulai lari baru. Layar "Gas!" pertama langsung jalan; restart lewat hitung mundur. */
function startRun(withCountdown: boolean) {
  // Tutorial selalu pakai Bronto (keputusan Rukia), pilihan dino tersimpan nggak diubah.
  const runDino: DinoId = stage === 'tutorial' ? 'bronto' : dino;
  let g = createGame(newSeed(), stage === 'tutorial' ? undefined : debugLen, runDino, stage);
  if (debugNoObs) g = { ...g, obstacles: [] };
  if (debugEggsAll && stage !== 'tutorial') g = { ...g, eggs: denseEggs(g.obstacles, g.stageLength) };
  const fresh = { ...g, distance: Math.min(debugStart, g.stageLength - 1), player: { ...g.player, meter: debugMeter || g.player.meter, hearts: debugHearts || g.player.hearts } };
  retried = false;
  view.setDino(runDino);
  view.setTheme(stage === 'tutorial' ? 'land' : STAGES[stage].theme);
  prompt.hide();
  state = withCountdown ? startCountdown(fresh) : fresh;
  view.reset();
  input.drain();
  hud.hideOverlay();
  select.hide();
  started = true;
  document.body.classList.remove('menu');
  audio.setDanger(false);
  audio.duck(false);
  audio.playMusic(stage === 'tutorial' ? 'land' : STAGES[stage].theme);
  fpsSampler.reset();
  sampling = save.settings.quality === 'auto' && tier !== 'low';
}

function denseEggs(obs: readonly Obstacle[], length: number): Egg[] {
  const eggs: Egg[] = [];
  for (let z = 20; z < length - 10; z += 2)
    for (const lane of [0, 1, 2] as const)
      if (obs.every((o) => o.lane !== lane || Math.abs(o.z - z) >= 1.5)) eggs.push({ id: eggs.length + 1, lane, z });
  return eggs;
}

/** Aset glTF dimuat di belakang layar (nggak pernah nahan game); begitu siap, model kode diganti. */
function loadInBackground(files: string[]) {
  void loadAssets(files).then(() => view.assetsReady());
}
const themeFiles = (t: ThemeId) => OBSTACLE_KINDS.map((k) => obstacleFile(t, k));

/** Keluar ke menu: run lama berhenti (P/Esc & blur nggak bisa "ngelanjutin"), HUD disembunyiin (QA L6). */
function toMenu() {
  started = false;
  document.body.classList.add('menu');
  audio.setDanger(false);
}

/** Layar pilih stage (layar pertama). Tutorial langsung main; stage lain lewat pilih dino. */
function pickStage() {
  toMenu();
  hud.hideOverlay();
  prompt.hide();
  select.hide();
  stageSelect.show({
    save,
    onPick: (id) => {
      stage = id;
      const th = id === 'tutorial' ? 'land' : STAGES[id].theme;
      view.setTheme(th);
      loadInBackground(themeFiles(th));
      if (id === 'tutorial') {
        stageSelect.hide();
        startRun(true);
      } else pickDino(true);
    },
  });
  selectRoot.append(soundToggles());
  const h1 = selectRoot.querySelector('h1');
  if (h1) h1.after(howToButton(() => null));
  audio.setDanger(false);
  audio.duck(false);
  audio.playMusic('menu');
}

/** Layar pilih dino: dino rekomendasi stage dipilih duluan (pilihan tetap bebas). */
function pickDino(withCountdown: boolean) {
  toMenu();
  hud.hideOverlay();
  prompt.hide();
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
      startRun(withCountdown);
    },
    { recommended: def.recommended, stageName: def.name, onBack: pickStage, locked, missions: { stage: def.id, stars: save.stars[def.id] } },
  );
}

function pause() {
  if (!started || (state.status !== 'running' && state.status !== 'countdown')) return;
  state = setPaused(state, true);
  let extra: HTMLElement | undefined;
  if (state.stageId !== 'tutorial') {
    extra = document.createElement('div');
    const r = state.runStats;
    createMissionList(extra).render(state.stageId, { dino: state.player.dino, eggs: r.eggs, rocks: r.rocks, hits: r.hits }, save.stars[state.stageId]);
  }
  const box = document.createElement('div');
  box.className = 'pause-extra';
  if (extra) box.append(extra);
  box.append(soundToggles());
  const help = document.createElement('div');
  help.className = 'toggles';
  help.append(howToButton(() => (state.stageId === 'tutorial' ? null : state.player.dino)));
  box.append(help);
  // QA S2–5 M4: bisa keluar dari Jeda
  const tut = state.stageId === 'tutorial';
  hud.showOverlay({
    title: 'Jeda',
    button: 'Lanjut',
    onPress: resume,
    extra: box,
    alt: [
      { label: tut ? 'Ulangi tutorial' : 'Ulangi', onPress: () => startRun(true) },
      { label: 'Pilih stage', onPress: pickStage },
    ],
  });
  audio.duck(true);
}

function resume() {
  input.drain();
  state = setPaused(state, false); // -> hitung mundur 3-2-1
  hud.hideOverlay();
  audio.duck(false);
}

view.setDino(dino);
loadInBackground([...DINO_FILE_IDS.map(dinoFile), EGG_FILE, ...themeFiles(debugStage && debugStage !== 'tutorial' ? STAGES[debugStage].theme : 'land')]);
if (debugStage) startRun(false);
else pickStage();

window.addEventListener('resize', () => view.resize());

// Auto-pause: tab disembunyikan, notifikasi ditarik / app lain di depan (blur), atau halaman ditinggal.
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

const BA_SFX: Record<DinoId, SfxId> = { bronto: 'ba_dash', trex: 'ba_headbutt', stego: 'ba_dash' };
const SA_SFX: Record<DinoId, SfxId> = { bronto: 'sa_roll', trex: 'sa_bite', stego: 'sa_spin' };
const EVENT_SFX: Partial<Record<GameEvent['type'], SfxId>> = { hit: 'hit', break: 'break', egg: 'egg', caught: 'caught', waveStart: 'wave_start' };

function handle(e: GameEvent) {
  const fx = e.type === 'baStart' ? BA_SFX[state.player.dino] : e.type === 'saStart' ? SA_SFX[state.player.dino] : EVENT_SFX[e.type];
  if (fx && !(e.type === 'waveStart' && e.wave === 0 && !retried)) audio.sfx(fx);
  if (e.type === 'waveStart') audio.setDanger(e.wave === 2);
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
        audio.setDanger(state.wave === 2);
        retried = true;
        view.resetTo(state);
        input.drain();
        hud.hideOverlay();
      },
      alt: [
        { label: 'Ganti dino (ulang stage)', onPress: () => pickDino(true) },
        { label: 'Pilih stage', onPress: pickStage },
      ],
    });
  } else if (e.type === 'gameover') {
    navigator.vibrate?.([60, 60, 120]);
    hud.showOverlay({
      title: 'Coba lagi!',
      subtitle: 'Nyawamu habis. Ayo lari lagi!',
      button: 'Ulangi',
      onPress: () => startRun(true),
      alt: { label: 'Pilih stage', onPress: pickStage },
    });
  } else if (e.type === 'tutorialPrompt' && e.step !== undefined) {
    const st = TUTORIAL_STEPS[e.step];
    prompt.show(st.prompt, GESTURE[st.id], KEYS[st.id] || undefined);
    navigator.vibrate?.(30);
  } else if (e.type === 'tutorialStepDone') {
    prompt.hide();
  } else if (e.type === 'tutorialDone') {
    save = { ...save, tutorialDone: true };
    writeSave(kv, save);
  } else if (e.type === 'egg') {
    const egg = state.eggs.find((x) => x.id === e.eggId);
    if (egg) view.eggAt(egg.lane, egg.z, state.distance);
    navigator.vibrate?.(10);
  } else if (e.type === 'finished' && state.stageId === 'tutorial') {
    hud.showOverlay({
      title: 'Siap!',
      subtitle: 'Kamu udah jago. Pilih stage pertamamu!',
      button: 'Pilih stage',
      onPress: pickStage,
      alt: { label: 'Ulangi tutorial', onPress: () => startRun(true) },
    });
  } else if (e.type === 'finished' && state.stageId !== 'tutorial') {
    finishStage(state.stageId);
  }
}

const results = createResults(document.querySelector('#overlay')!);

/** Tamat: nilai misi, simpan bintang terbaik, tampilkan hasil (nggak disimpan kalau gagal wave). */
function finishStage(st: MissionStage) {
  const r = state.runStats;
  save = loadSave(kv); // QA S2–5 L4: ambil ulang (tab lain mungkin udah nyimpen bintang)
  const res = evaluateRun(st, { finished: true, dino: state.player.dino, eggs: r.eggs, rocks: r.rocks, hits: r.hits });
  const hadStars = save.stars[st];
  const out = applyResult(save, st, res, r.eggs);
  save = out.save;
  writeSave(kv, save);
  out.newStars.forEach((_, k) => setTimeout(() => audio.sfx('star'), (0.4 + k * 0.3) * 1000));
  audio.setDanger(false);
  results.show({
    stage: st,
    results: res,
    hadStars,
    newStars: out.newStars,
    unlocked: out.unlocked,
    eggs: r.eggs,
    rocks: r.rocks,
    onNext: pickStage,
    onReplay: () => startRun(true),
  });
}

function frame(now: number) {
  // Substep: di FPS rendah game tetap jalan dengan kecepatan asli (maks 4 x maxDt per frame).
  const rawDt = (now - last) / 1000;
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
        saveSettings({ tier });
        console.info(`[quality] rata-rata ${avg.toFixed(0)} fps -> tier ${tier}`);
      }
    }
  }
  last = now;

  let commands = input.drain();
  if (state.status !== 'running') commands = [];
  for (const c of commands) if (c === 'left' || c === 'right') audio.sfx('lane');
  else if (c === 'jump' || c === 'duck') audio.sfx(c);
  const cd = countdownValue(state);
  if (cd !== lastCountdown && cd !== null) audio.sfx('countdown_tick');
  lastCountdown = cd;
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

// ---- Sprint 7 T4: main offline (service worker cuma di build produksi) ----
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  const showUpdate = (w: ServiceWorker) => {
    if (document.getElementById('sw-toast')) return;
    const t = document.createElement('button');
    t.id = 'sw-toast';
    t.type = 'button';
    t.textContent = '✨ Versi baru siap, ketuk buat muat ulang';
    t.addEventListener('click', () => w.postMessage('skipWaiting'));
    document.body.append(t);
  };
  navigator.serviceWorker
    .register('./sw.js', { scope: './' })
    .then((reg) => {
      if (reg.waiting && hadController) showUpdate(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        w?.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdate(w);
        });
      });
    })
    .catch(() => {
      /* SW gagal (mis. mode privat): game tetap jalan online */
    });
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    location.reload();
  });
}
