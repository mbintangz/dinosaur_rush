import { CONFIG } from '../logic/config';
import { DINOS, SA_METER_MAX } from '../logic/dinos';
import { freeProgress, type FreeGame } from '../logic/free/freeGame';
import { countdownValue } from '../logic/common';

export interface Hud {
  update(s: FreeGame): void;
  /** Timer mode bebas (detik, m:ss, merah ≤ 10 dtk); null = sembunyi. */
  setTimer(sec: number | null): void;
  setFps(fps: number | null): void;
  showOverlay(opts: { title: string; subtitle?: string; button: string; onPress: () => void; alt?: OverlayButton | readonly OverlayButton[]; extra?: HTMLElement }): void;
  hideOverlay(): void;
  /** Meter goyang: SA ditolak karena belum penuh. */
  denied(): void;
  /** Teks besar 1.5 dtk di tengah layar ("Wave 2!"). */
  banner(text: string, danger?: boolean): void;
  /** Vinyet merah di pinggir layar: intensitas 0..1, kedip per detik. */
  setVignette(intensity: number, pulseHz: number): void;
  /** Pop kecil di sebelah telur ("x2!"). */
  pop(text: string): void;
  /** Koin yang masih terbang: counter = telur − pending (naik pas koin sampai). */
  setPending(n: number): void;
  /** Glow emas 0.6 dtk di counter (set lengkap x2). */
  glow(): void;
  /** Progres misi live (satu baris kecil); null = sembunyi. */
  setMissions(text: string | null): void;
}

export interface OverlayButton {
  readonly label: string;
  readonly onPress: () => void;
}

export function createHud(root: HTMLElement, overlay: HTMLElement, countdown: HTMLElement, onPause: () => void): Hud {
  root.innerHTML = `
    <div class="top">
      <div class="col"><div class="hearts" aria-label="nyawa"></div><div class="eggs" aria-label="telur">🥚 0<b class="x2"></b></div><div class="mprog" hidden></div></div>
      <div class="bar"><div class="seg"><div></div></div><div class="seg"><div></div></div><div class="seg w3"><div></div></div></div>
      <div class="timer" hidden></div>
      <button class="pause" type="button" aria-label="Jeda">⏸</button>
    </div>
    <div class="sa">
      <div class="meter"><div class="fill"></div><span class="hint">SA!</span></div>
      <div class="cd"><div></div></div>
    </div>
    <div class="banner"></div>
    <div class="fps"></div>`;
  const segs = [...root.querySelectorAll<HTMLDivElement>('.seg')];
  const segFills = segs.map((x) => x.firstElementChild as HTMLDivElement);
  const bannerEl = root.querySelector<HTMLDivElement>('.banner')!;
  const vignette = document.querySelector<HTMLDivElement>('#vignette');
  let lastWave = -1;
  let lastEggs = -1;
  const eggsEl = root.querySelector<HTMLDivElement>('.eggs')!;
  const x2 = eggsEl.querySelector<HTMLElement>('.x2')!;
  let pending = 0;
  const mprog = root.querySelector<HTMLDivElement>('.mprog')!;
  let lastMprog = '';
  let lastVig = '';
  const meter = root.querySelector<HTMLDivElement>('.meter')!;
  const fill = root.querySelector<HTMLDivElement>('.meter .fill')!;
  const cd = root.querySelector<HTMLDivElement>('.cd > div')!;
  let lastMeter = -1;
  let lastCd = -1;
  const hearts = root.querySelector<HTMLDivElement>('.hearts')!;
  const fps = root.querySelector<HTMLDivElement>('.fps')!;
  const pauseBtn = root.querySelector<HTMLButtonElement>('.pause')!;
  // Ketukan di tombol jangan sampai kebaca jadi tap/swipe game.
  for (const ev of ['pointerdown', 'pointerup', 'pointermove'] as const) pauseBtn.addEventListener(ev, (e) => e.stopPropagation());
  pauseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    onPause();
  });

  const timer = root.querySelector<HTMLDivElement>('.timer')!;
  let lastTimer = '';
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
      const shown = Math.max(0, s.runStats.eggs - pending);
      if (shown !== lastEggs) {
        if (shown > lastEggs && lastEggs >= 0) {
          eggsEl.classList.remove('bump');
          void eggsEl.offsetWidth;
          eggsEl.classList.add('bump');
        }
        lastEggs = shown;
        eggsEl.firstChild!.textContent = `🥚 ${lastEggs}`;
      }
      eggsEl.hidden = s.eggs.length === 0;
      const prog = freeProgress(s);
      const pct = Math.round(prog * 1000) / 10;
      if (pct !== lastPct) {
        lastPct = pct;
        const p3 = prog * 3;
        segFills.forEach((f, i) => (f.style.width = `${Math.min(1, Math.max(0, p3 - i)) * 100}%`));
      }
      if (s.wave !== lastWave) {
        lastWave = s.wave;
        segs.forEach((x, i) => x.classList.toggle('on', i === s.wave));
      }
      pauseBtn.hidden = !(s.status === 'running' || s.status === 'countdown');
      if (s.player.meter !== lastMeter) {
        lastMeter = s.player.meter;
        fill.style.width = `${(s.player.meter / SA_METER_MAX) * 100}%`;
        meter.classList.toggle('full', s.player.meter >= SA_METER_MAX);
      }
      const cdMax = DINOS[s.player.dino].ba.cooldown;
      const cdPct = Math.round((1 - s.player.baCooldown / cdMax) * 50) * 2;
      if (cdPct !== lastCd) {
        lastCd = cdPct;
        cd.style.width = `${cdPct}%`;
      }
      const c = countdownValue(s);
      if (c !== lastCount) {
        lastCount = c;
        // elemen baru tiap angka biar animasi pop keulang
        countdown.innerHTML = c === null ? '' : `<span>${c}</span>`;
      }
    },
    setTimer(sec) {
      const t = sec === null ? '' : `${Math.floor(Math.ceil(sec) / 60)}:${String(Math.ceil(sec) % 60).padStart(2, '0')}${sec <= 10 ? '!' : ''}`;
      if (t === lastTimer) return;
      lastTimer = t;
      timer.hidden = sec === null;
      timer.textContent = t.replace('!', '');
      timer.classList.toggle('low', t.endsWith('!'));
    },
    setPending(n) {
      pending = n;
    },
    glow() {
      eggsEl.classList.remove('glow');
      void eggsEl.offsetWidth;
      eggsEl.classList.add('glow');
    },
    pop(text) {
      x2.textContent = text;
      x2.classList.remove('show');
      void x2.offsetWidth;
      x2.classList.add('show');
    },
    setMissions(text) {
      if (text === lastMprog) return;
      lastMprog = text ?? '';
      mprog.hidden = text === null;
      mprog.textContent = text ?? '';
    },
    setFps(v) {
      fps.textContent = v === null ? '' : `${v} fps`;
    },
    banner(text, danger = false) {
      bannerEl.textContent = text;
      bannerEl.classList.toggle('danger', danger);
      bannerEl.classList.remove('show');
      void bannerEl.offsetWidth;
      bannerEl.classList.add('show');
    },
    setVignette(intensity, hz) {
      if (!vignette) return;
      const key = `${Math.round(intensity * 20)}|${hz}`;
      if (key === lastVig) return;
      lastVig = key;
      vignette.style.opacity = String(Math.round(intensity * 20) / 20);
      vignette.style.animationDuration = `${1 / hz / 2}s`;
    },
    denied() {
      meter.classList.remove('denied');
      void meter.offsetWidth; // restart animasi
      meter.classList.add('denied');
    },
    showOverlay({ title, subtitle, button, onPress, alt, extra }) {
      overlay.classList.remove('results');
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
      if (extra) overlay.append(extra);
      const b = document.createElement('button');
      b.textContent = button;
      b.addEventListener('click', onPress, { once: true });
      overlay.append(b);
      const alts = alt === undefined ? [] : Array.isArray(alt) ? alt : [alt as OverlayButton];
      if (alts.length) {
        const row = document.createElement('div');
        row.className = 'alts';
        for (const x of alts) {
          const a = document.createElement('button');
          a.className = 'alt';
          a.textContent = x.label;
          a.addEventListener('click', x.onPress, { once: true });
          row.append(a);
        }
        overlay.append(row);
      }
      overlay.classList.add('show');
    },
    hideOverlay() {
      overlay.classList.remove('show', 'results');
      overlay.innerHTML = '';
    },
  };
}
