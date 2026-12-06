import { CONFIG } from '../logic/config';
import { countdownValue, progress, type GameState } from '../logic/game';

export interface Hud {
  update(s: GameState): void;
  setFps(fps: number | null): void;
  showOverlay(opts: { title: string; subtitle?: string; button: string; onPress: () => void }): void;
  hideOverlay(): void;
}

export function createHud(root: HTMLElement, overlay: HTMLElement, countdown: HTMLElement, onPause: () => void): Hud {
  root.innerHTML = `
    <div class="top">
      <div class="hearts" aria-label="nyawa"></div>
      <div class="bar"><div></div></div>
      <button class="pause" type="button" aria-label="Jeda">⏸</button>
    </div>
    <div class="fps"></div>`;
  const bar = root.querySelector<HTMLDivElement>('.bar > div')!;
  const hearts = root.querySelector<HTMLDivElement>('.hearts')!;
  const fps = root.querySelector<HTMLDivElement>('.fps')!;
  const pauseBtn = root.querySelector<HTMLButtonElement>('.pause')!;
  // Ketukan di tombol jangan sampai kebaca jadi tap/swipe game.
  for (const ev of ['pointerdown', 'pointerup', 'pointermove'] as const) pauseBtn.addEventListener(ev, (e) => e.stopPropagation());
  pauseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    onPause();
  });

  let lastHearts = -1;
  let lastPct = -1;
  let lastCount: number | null = null;

  return {
    update(s) {
      if (s.player.hearts !== lastHearts) {
        lastHearts = s.player.hearts;
        const h = Math.max(0, s.player.hearts);
        hearts.textContent = '❤️'.repeat(h) + '🤍'.repeat(CONFIG.maxHearts - h);
      }
      const pct = Math.round(progress(s) * 1000) / 10;
      if (pct !== lastPct) {
        lastPct = pct;
        bar.style.width = `${pct}%`;
      }
      pauseBtn.hidden = !(s.status === 'running' || s.status === 'countdown');
      const c = countdownValue(s);
      if (c !== lastCount) {
        lastCount = c;
        // elemen baru tiap angka biar animasi pop keulang
        countdown.innerHTML = c === null ? '' : `<span>${c}</span>`;
      }
    },
    setFps(v) {
      fps.textContent = v === null ? '' : `${v} fps`;
    },
    showOverlay({ title, subtitle, button, onPress }) {
      overlay.innerHTML = '';
      const h = document.createElement('h1');
      h.textContent = title;
      overlay.append(h);
      if (subtitle) {
        const p = document.createElement('p');
        p.textContent = subtitle;
        p.style.cssText = 'margin:0;max-width:300px;font-size:17px;line-height:1.5;opacity:.95';
        overlay.append(p);
      }
      const b = document.createElement('button');
      b.textContent = button;
      b.addEventListener('click', onPress, { once: true });
      overlay.append(b);
      overlay.classList.add('show');
    },
    hideOverlay() {
      overlay.classList.remove('show');
      overlay.innerHTML = '';
    },
  };
}
