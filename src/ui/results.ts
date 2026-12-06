import { DINOS, isDinoId } from '../logic/dinos';
import { MISSIONS, type MissionStage } from '../logic/missions';
import type { Unlock } from '../logic/progress';
import { STAGES } from '../logic/stages';

export interface ResultsParams {
  stage: MissionStage;
  results: readonly boolean[];
  /** Bintang yang sudah dimiliki sebelum run ini. */
  hadStars: readonly boolean[];
  newStars: readonly number[];
  unlocked: readonly Unlock[];
  eggs: number;
  rocks: number;
  onNext(): void;
  onReplay(): void;
}

const STAR_STEP = 0.3;

function unlockText(u: Unlock): string {
  if (u.type === 'dino' && isDinoId(u.id)) return `${DINOS[u.id].name} terbuka!`;
  const st = STAGES[u.id as MissionStage];
  return `${st ? st.name.split(' · ')[0] : u.id} terbuka!`;
}

/** Layar hasil setelah Tamat: misi ✓/✗, bintang baru muncul satu-satu, lalu banner unlock. */
export function createResults(root: HTMLElement) {
  let timers: number[] = [];
  return {
    show(p: ResultsParams) {
      timers.forEach(clearTimeout);
      timers = [];
      root.innerHTML = '';
      const h = document.createElement('h1');
      h.textContent = 'Tamat!';
      const counts = document.createElement('p');
      counts.className = 'counts';
      counts.textContent = `🥚 ${p.eggs}   🪨 ${p.rocks}`;
      const list = document.createElement('div');
      list.className = 'missions results';
      MISSIONS[p.stage].forEach((m, i) => {
        const row = document.createElement('div');
        const isNew = p.newStars.includes(i);
        row.className = `m${m.special ? ' special' : ''}${p.results[i] ? ' ok' : ' no'}`;
        const star = document.createElement('span');
        star.className = `st${isNew ? ' pop' : ''}`;
        star.textContent = p.hadStars[i] || isNew ? '⭐' : '☆';
        if (isNew) star.style.animationDelay = `${0.4 + p.newStars.indexOf(i) * STAR_STEP}s`;
        const label = document.createElement('span');
        label.className = 'lb';
        label.textContent = m.label;
        const mark = document.createElement('span');
        mark.className = 'pg';
        mark.textContent = p.results[i] ? '✓' : '✗';
        row.append(star, label, mark);
        list.append(row);
      });
      root.append(h, counts, list);
      p.newStars.forEach((_, k) => timers.push(window.setTimeout(() => navigator.vibrate?.(20), (0.4 + k * STAR_STEP) * 1000)));
      const unlockDelay = 0.5 + p.newStars.length * STAR_STEP;
      for (const u of p.unlocked) {
        const b = document.createElement('div');
        b.className = 'unlock';
        b.style.animationDelay = `${unlockDelay}s`;
        b.textContent = `🔓 ${unlockText(u)}`;
        root.append(b);
      }
      const row = document.createElement('div');
      row.className = 'alts';
      const next = document.createElement('button');
      next.textContent = 'Lanjut';
      next.addEventListener('click', p.onNext, { once: true });
      const again = document.createElement('button');
      again.className = 'alt';
      again.textContent = 'Main lagi';
      again.addEventListener('click', p.onReplay, { once: true });
      row.append(next, again);
      root.append(row);
      root.classList.add('show', 'results');
    },
  };
}
