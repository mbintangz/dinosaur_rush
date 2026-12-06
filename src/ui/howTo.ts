import { DINOS, DINO_IDS, type DinoId } from '../logic/dinos';
import type { QualitySetting } from '../logic/progress';

export interface HowToCard {
  readonly icon: string;
  readonly title: string;
  readonly text: string;
}

/** Kartu "Cara main" (murni). dino = null → BA/SA umum + semua dino disebut. Bahasa anak 5+: pendek, ikon dulu. */
export function howToCards(dino: DinoId | null): HowToCard[] {
  const d = dino ? DINOS[dino] : null;
  const all = DINO_IDS.map((id) => DINOS[id].name).join(', ');
  return [
    { icon: '👈👉', title: 'Geser kiri / kanan', text: 'Pindah lajur. Hindari rintangan!' },
    { icon: '👆', title: 'Geser ke atas', text: 'Lompat lewatin batu & batang.' },
    { icon: '👇', title: 'Geser ke bawah', text: 'Nunduk lewat bawah dahan.' },
    d
      ? { icon: '👊', title: `Tap = ${d.baName}`, text: `Jurus dasar ${d.name}. Bisa pecahin batu.` }
      : { icon: '👊', title: 'Tap = jurus dasar', text: `Tiap dino beda jurus (${all}).` },
    d
      ? { icon: '✋', title: `Tahan = ${d.saName}`, text: 'Jurus spesial. Isi meter dulu sampai penuh.' }
      : { icon: '✋', title: 'Tahan = jurus spesial', text: 'Isi meter dulu sampai penuh, terus tahan layar.' },
    { icon: '🥚🪨', title: 'Telur & batu', text: 'Kumpulin telur, pecahin batu buat misi & bintang ⭐.' },
  ];
}

/** Urutan tombol Grafis: Auto → Tinggi → Rendah → Auto. */
export function nextQuality(q: QualitySetting): QualitySetting {
  return q === 'auto' ? 'high' : q === 'high' ? 'low' : 'auto';
}

export const QUALITY_LABEL: Record<QualitySetting, string> = { auto: 'Auto', high: 'Tinggi', low: 'Rendah' };

/** Layar "Cara main" di atas layar lain; tutup → balik ke asal (onClose). */
export function showHowTo(dino: DinoId | null, onClose: () => void): void {
  const root = document.createElement('div');
  root.id = 'howto';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Cara main');
  const card = document.createElement('div');
  card.className = 'howto-card';
  const h = document.createElement('h2');
  h.textContent = '❓ Cara main';
  const list = document.createElement('div');
  list.className = 'howto-list';
  for (const c of howToCards(dino)) {
    const row = document.createElement('div');
    row.className = 'howto-row';
    const icon = document.createElement('span');
    icon.className = 'howto-icon';
    icon.textContent = c.icon;
    const body = document.createElement('div');
    const b = document.createElement('b');
    b.textContent = c.title;
    const p = document.createElement('small');
    p.textContent = c.text;
    body.append(b, p);
    row.append(icon, body);
    list.append(row);
  }
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'howto-close';
  close.textContent = 'Oke, ngerti!';
  const done = () => {
    root.remove();
    onClose();
  };
  close.addEventListener('click', done);
  card.append(h, list, close);
  root.append(card);
  document.body.append(root);
  close.focus();
}
