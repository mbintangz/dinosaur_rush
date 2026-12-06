import { createInput } from './input/input';
import { createGame, setPaused, stepGame, type GameState } from './logic/game';
import { createScene } from './render/scene';
import { createHud } from './ui/hud';

// Param debug (khusus tes): ?len=100 stage pendek, ?seed=42 track tetap, ?fps=1 tampilkan FPS.
const params = new URLSearchParams(location.search);
const debugLen = Number(params.get('len')) || undefined;
const fixedSeed = params.has('seed') ? Number(params.get('seed')) : null;
const showFps = params.get('fps') === '1';

const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
const hud = createHud(document.querySelector('#hud')!, document.querySelector('#overlay')!);
const view = createScene(canvas);
const input = createInput(canvas);

const newSeed = () => fixedSeed ?? Math.floor(Math.random() * 2 ** 31);
let state: GameState = setPaused(createGame(newSeed(), debugLen), true);
let started = false;

function startRun() {
  state = createGame(newSeed(), debugLen);
  view.reset();
  input.drain();
  hud.hideOverlay();
  started = true;
}

hud.showOverlay({
  title: 'Dinosaur Rush',
  subtitle: 'Geser kiri/kanan pindah jalur, geser ke atas lompat, geser ke bawah nunduk. Lari sampai garis finish!',
  button: 'Gas!',
  onPress: startRun,
});

window.addEventListener('resize', () => view.resize());

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (state.status !== 'running') return;
    state = setPaused(state, true);
    hud.showOverlay({
      title: 'Jeda',
      button: 'Lanjut',
      onPress: () => {
        input.drain();
        state = setPaused(state, false);
        hud.hideOverlay();
      },
    });
  }
});

let last = performance.now();
let fpsFrames = 0;
let fpsTime = 0;

function frame(now: number) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;

  const commands = input.drain();
  const r = stepGame(state, dt, state.status === 'running' ? commands : []);
  state = r.state;

  for (const e of r.events) {
    if (e.type === 'hit') {
      view.hit();
      navigator.vibrate?.(80);
    } else if (e.type === 'gameover') {
      navigator.vibrate?.([60, 60, 120]);
      hud.showOverlay({ title: 'Coba lagi!', subtitle: 'Nyawamu habis. Ayo lari lagi!', button: 'Ulangi', onPress: startRun });
    } else if (e.type === 'finished') {
      hud.showOverlay({ title: 'Tamat!', subtitle: 'Kamu lolos dari kepunahan... untuk sekarang 🦕', button: 'Main lagi', onPress: startRun });
    }
  }

  view.render(state, started && state.status === 'running' ? dt : 0);
  hud.update(state);

  if (showFps) {
    fpsFrames++;
    fpsTime += dt;
    if (fpsTime >= 0.5) {
      hud.setFps(Math.round(fpsFrames / fpsTime));
      fpsFrames = 0;
      fpsTime = 0;
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
