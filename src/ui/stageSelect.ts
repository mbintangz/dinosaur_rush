import { DINOS, type DinoId } from '../logic/dinos';
import { STAGE_ORDER, STAGES, type StageId } from '../logic/stages';
import { isStageUnlocked, stageStars, totalStars, UNLOCKS, type SaveV1 } from '../logic/progress';

/** 120 → "2:00" (batas waktu stage). */
export const mmss = (sec: number): string => `${Math.floor(sec / 60)}:${String(Math.round(sec) % 60).padStart(2, '0')}`;

export interface StageSelect {
  show(opts: { save: SaveV1; onPick: (id: StageId) => void }): void;
  hide(): void;
}

const ICON: Record<StageId, string> = { tutorial: '🎓', land: '🌿', dirt: '🏜️', forest: '🌲' };

/** Peta stage: jalur vertikal Tutorial → Land → Dirt → Forest, bintang & kunci per stage. */
export function createStageSelect(root: HTMLElement, portraits: Record<DinoId, string>): StageSelect {
  return {
    show({ save, onPick }) {
      root.innerHTML = `
        <h1>Dinosaur Rush</h1>
        <p class="total">⭐ ${totalStars(save)} / 15</p>
        <div class="cards map"></div>`;
      const cards = root.querySelector<HTMLDivElement>('.cards')!;
      for (const id of STAGE_ORDER) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'card stage';
        b.dataset.id = id;
        const open = isStageUnlocked(save, id);
        let title: string;
        let info: string;
        let side = '';
        if (id === 'tutorial') {
          title = 'Tutorial';
          info = 'Belajar belok, lompat, sliding & jurus · ±1 menit';
          if (!save.tutorialDone) {
            side = '<span class="badge">Mulai di sini!</span>';
            b.classList.add('on');
          }
        } else {
          const def = STAGES[id];
          title = def.name;
          if (open) {
            const n = stageStars(save, id);
            info = `${'⭐'.repeat(n)}${'☆'.repeat(5 - n)} · ⏱️ ${mmss(def.timeLimit)}`;
            const img = portraits[def.recommended];
            side = img ? `<img class="rec" alt="Rekomendasi ${DINOS[def.recommended].name}" src="${img}">` : '';
          } else {
            info = `🔒 Butuh ${UNLOCKS.stage[id]}★`;
            b.classList.add('locked');
            b.disabled = true;
          }
        }
        b.innerHTML = `<span class="ph">${open ? ICON[id] : '🔒'}</span><span class="txt"><b>${title}</b><small>${info}</small></span>${side}`;
        if (open) b.addEventListener('click', () => onPick(id), { once: true });
        cards.append(b);
      }
      root.classList.add('show');
    },
    hide() {
      root.classList.remove('show');
      root.innerHTML = '';
    },
  };
}
