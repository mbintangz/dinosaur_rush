import { DINO_IDS, DINOS, type DinoId } from '../logic/dinos';
import type { MissionStage } from '../logic/missions';
import { createMissionList } from './missionList';

/** Ringkas BA/SA per dino (mode bebas: tombol BA/SA, nggak ada jalur). */
export const BLURB: Record<DinoId, string> = {
  bronto: 'BA: Dash pecahin batu · SA: Guling x2, kebal',
  trex: 'BA: Seruduk batu di depan · SA: Kepala Raksasa, kebal',
  stego: 'BA: Dash pecahin batu · SA: Putar ekor sekeliling, kebal',
};

export interface SelectOpts {
  recommended?: DinoId;
  stageName?: string;
  onBack?: () => void;
  /** Bintang yang masih dibutuhkan per dino (null/absen = kebuka). */
  locked?: Partial<Record<DinoId, number>>;
  /** Stage + bintang yang sudah didapat, buat daftar misi. */
  missions?: { stage: MissionStage; stars: readonly boolean[] };
}

export interface Select {
  /** recommended: dino rekomendasi stage (dapat badge "Rekomendasi", pilihan tetap bebas). */
  show(current: DinoId, onGo: (id: DinoId) => void, opts?: SelectOpts): void;
  hide(): void;
}

/** Layar pilih dino (sebelum "Gas!"). Tap kartu = pilih, tombol Gas! = mulai. */
export function createSelect(root: HTMLElement, portraits: Record<DinoId, string>): Select {
  return {
    show(current, onGo, opts = {}) {
      const isLocked = (id: DinoId) => opts.locked?.[id] !== undefined;
      let picked = isLocked(current) ? (DINO_IDS.find((d) => !isLocked(d)) ?? 'bronto') : current;
      const sub = opts.stageName ? `<p class="stage-name">${opts.stageName}</p>` : '';
      root.innerHTML = `
        <h1>Pilih dino</h1>${sub}
        <p class="how">Geser kiri/kanan pindah jalur, atas lompat, bawah nunduk.<br>Tap = serangan, tahan = jurus spesial (kalau bar penuh).</p>
        <div class="cards"></div>
        <div class="mlist"></div>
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
        const need = opts.locked?.[id];
        if (need !== undefined) {
          b.classList.add('locked');
          b.disabled = true;
          b.innerHTML = `${img}<span class="txt"><b>🔒 ${DINOS[id].name}</b><small>Butuh ${need}★</small></span>${rec}`;
          cards.append(b);
          continue;
        }
        b.innerHTML = `${img}<span class="txt"><b>${DINOS[id].name}</b><small>${BLURB[id]}</small></span>${rec}`;
        b.addEventListener('click', () => {
          picked = id;
          paint();
        });
        cards.append(b);
      }
      paint();
      const ml = root.querySelector<HTMLDivElement>('.mlist')!;
      if (opts.missions) createMissionList(ml).render(opts.missions.stage, null, opts.missions.stars);
      else ml.remove();
      if (opts.missions) root.querySelector('.how')?.remove(); // layar HP pendek: misi lebih penting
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
