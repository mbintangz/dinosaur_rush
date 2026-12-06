import { DINOS, type DinoId } from '../logic/dinos';
import { STAGE_ORDER, STAGES, type StageId } from '../logic/stages';
import { CONFIG } from '../logic/config';

export interface StageSelect {
  show(opts: { tutorialDone: boolean; onPick: (id: StageId) => void }): void;
  hide(): void;
}

const ICON: Record<StageId, string> = { tutorial: '🎓', land: '🌿', dirt: '🏜️', forest: '🌲' };

/** Layar pilih stage: Tutorial + 3 stage, kartu ≥ 72 px ditumpuk vertikal (satu jempol). */
export function createStageSelect(root: HTMLElement, portraits: Record<DinoId, string>): StageSelect {
  return {
    show({ tutorialDone, onPick }) {
      root.innerHTML = `
        <h1>Dinosaur Rush</h1>
        <p class="how">Pilih stage. Kabur dari kepunahan!</p>
        <div class="cards"></div>`;
      const cards = root.querySelector<HTMLDivElement>('.cards')!;
      for (const id of STAGE_ORDER) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'card stage';
        b.dataset.id = id;
        let title: string;
        let info: string;
        let side: string;
        if (id === 'tutorial') {
          title = 'Tutorial';
          info = 'Belajar geser, lompat, nunduk & jurus · ±45 dtk';
          side = tutorialDone ? '' : '<span class="badge">Mulai di sini!</span>';
          if (!tutorialDone) b.classList.add('on');
        } else {
          const def = STAGES[id];
          title = def.name;
          info = `${Math.round(def.length / CONFIG.runSpeed)} dtk · Rekomendasi: ${DINOS[def.recommended].name}`;
          const img = portraits[def.recommended];
          side = img ? `<img class="rec" alt="${DINOS[def.recommended].name}" src="${img}">` : '';
        }
        b.innerHTML = `<span class="ph">${ICON[id]}</span><span class="txt"><b>${title}</b><small>${info}</small></span>${side}`;
        b.addEventListener('click', () => onPick(id), { once: true });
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
