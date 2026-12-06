import { DINO_IDS, DINOS, type DinoId } from '../logic/dinos';

const BLURB: Record<DinoId, string> = {
  bronto: 'Tap: Dash pecahin batu · Tahan: Guling x2, kebal',
  trex: 'Tap: Sundul batu di depan · Tahan: Gigit x2, kebal',
  stego: 'Tap: Dash pecahin batu · Tahan: Putar ekor 3 jalur',
};

export interface Select {
  /** recommended: dino rekomendasi stage (dapat badge "Rekomendasi", pilihan tetap bebas). */
  show(current: DinoId, onGo: (id: DinoId) => void, opts?: { recommended?: DinoId; stageName?: string; onBack?: () => void }): void;
  hide(): void;
}

/** Layar pilih dino (sebelum "Gas!"). Tap kartu = pilih, tombol Gas! = mulai. */
export function createSelect(root: HTMLElement, portraits: Record<DinoId, string>): Select {
  return {
    show(current, onGo, opts = {}) {
      let picked = current;
      const sub = opts.stageName ? `<p class="stage-name">${opts.stageName}</p>` : '';
      root.innerHTML = `
        <h1>Pilih dino</h1>${sub}
        <p class="how">Geser kiri/kanan pindah jalur, atas lompat, bawah nunduk.<br>Tap = serangan, tahan = jurus spesial (kalau bar penuh).</p>
        <div class="cards"></div>
        <button class="go" type="button">Gas!</button>
        ${opts.onBack ? '<button class="back" type="button">← Ganti stage</button>' : ''}`;
      const cards = root.querySelector<HTMLDivElement>('.cards')!;
      const paint = () => cards.querySelectorAll<HTMLButtonElement>('.card').forEach((c) => c.classList.toggle('on', c.dataset.id === picked));
      for (const id of DINO_IDS) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'card';
        b.dataset.id = id;
        const img = portraits[id] ? `<img alt="" src="${portraits[id]}">` : '<span class="ph">🦕</span>';
        const rec = opts.recommended === id ? '<span class="badge">Rekomendasi</span>' : '';
        b.innerHTML = `${img}<span class="txt"><b>${DINOS[id].name}</b><small>${BLURB[id]}</small></span>${rec}`;
        b.addEventListener('click', () => {
          picked = id;
          paint();
        });
        cards.append(b);
      }
      paint();
      root.querySelector<HTMLButtonElement>('.go')!.addEventListener('click', () => onGo(picked), { once: true });
      if (opts.onBack) root.querySelector<HTMLButtonElement>('.back')!.addEventListener('click', opts.onBack, { once: true });
      root.classList.add('show');
    },
    hide() {
      root.classList.remove('show');
      root.innerHTML = '';
    },
  };
}
