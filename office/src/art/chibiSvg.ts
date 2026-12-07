/**
 * Set chibi anime ORIGINAL (desain sendiri, spec VO v2 "Avatar"): satu rig badan bersama,
 * variasi kepala/rambut/aksesori per role, 13 pose. Output string SVG murni (tanpa DOM) supaya
 * bisa dites & dirender jadi tekstur di browser.
 *
 * Batasan IP (spec v2): nggak meniru ciri khas karakter yang sudah ada. Yang sengaja DIHINDARI:
 * rambut oranye jabrik + pedang besar, topi bucket bergaris + bakiak, garis air mata + helm tulang,
 * kacamata + sejumput rambut di dahi, poni potong dengan rambut di antara mata,
 * rambut panjang oranye + jepit biru, shihakushō, haori, zanpakutō.
 */
import type { RoleId } from '../data/types';

export type ChibiPose =
  | 'idle'
  | 'walk'
  | 'kerja'
  | 'review'
  | 'nunggu'
  | 'wave'
  | 'kopi'
  | 'mi_instan'
  | 'main_game'
  | 'ngobrol'
  | 'baca'
  | 'peregangan'
  | 'tidur';

export const CHIBI_POSES: readonly ChibiPose[] = ['idle', 'walk', 'kerja', 'review', 'nunggu', 'wave', 'kopi', 'mi_instan', 'main_game', 'ngobrol', 'baca', 'peregangan', 'tidur'];
export const CHIBI_W = 200;
export const CHIBI_H = 250;

type HairStyle = 'sidepart' | 'ponytail' | 'messy' | 'beanie' | 'undercut' | 'braid';
export interface ChibiLook {
  readonly hair: string;
  readonly eyes: string;
  readonly skin: string;
  readonly accent: string;
  readonly style: HairStyle;
}

/** Warna & gaya dari tabel spec v2 (sama dengan chibi 3D). */
export const CHIBI_LOOKS: Record<RoleId, ChibiLook> = {
  aizen: { hair: '#4a2f23', eyes: '#5b6068', skin: '#f3d2b5', accent: '#6b4fa3', style: 'sidepart' },
  rukia: { hair: '#1f2a4d', eyes: '#7cc0e8', skin: '#f6dcc4', accent: '#7cc0e8', style: 'ponytail' },
  ichigo: { hair: '#7a1f2b', eyes: '#6b4a2b', skin: '#e9c19c', accent: '#e8453c', style: 'messy' },
  urahara: { hair: '#d9c08a', eyes: '#7b8794', skin: '#eccaa8', accent: '#7a8f3a', style: 'beanie' },
  ulqiorra: { hair: '#2f4f57', eyes: '#2c4a7a', skin: '#ecc29e', accent: '#1f8f86', style: 'undercut' },
  inoue: { hair: '#7a4a2a', eyes: '#a06a3a', skin: '#f5d0b0', accent: '#f2c230', style: 'braid' },
};

const OL = '#2b2230';
const JACKET = '#262a33';
const JACKET_SH = '#1a1d24';
const PANTS = '#5f6672';
const SHIRT = '#f4f1ea';

/** Gelapin / terangin warna hex (k < 0 gelap, k > 0 terang). */
export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k));
  return `#${ch.map((c) => Math.max(0, Math.min(255, c)).toString(16).padStart(2, '0')).join('')}`;
}

interface PoseDef {
  /** sudut lengan kiri/kanan (derajat, 0 = lurus ke bawah, + = putar searah jarum jam) */
  readonly arms: readonly [number, number];
  readonly sit: boolean;
  readonly eyes: 'open' | 'closed' | 'happy' | 'focus' | 'half';
  readonly mouth: 'smile' | 'open' | 'flat' | 'o' | 'eat' | 'grin';
  readonly tilt: number;
  readonly prop: 'role' | 'mug' | 'bowl' | 'console' | 'book' | 'keyboard' | null;
  readonly fx: 'zzz' | 'steam' | 'talk' | 'sparkle' | 'sweat' | null;
}

const P = (arms: [number, number], o: Partial<PoseDef> = {}): PoseDef => ({ arms, sit: false, eyes: 'open', mouth: 'smile', tilt: 0, prop: null, fx: null, ...o });

const POSES: Record<ChibiPose, PoseDef> = {
  idle: P([12, -12]),
  walk: P([22, 18], { mouth: 'grin' }),
  kerja: P([-42, 42], { sit: true, eyes: 'focus', mouth: 'flat', prop: 'keyboard' }),
  review: P([8, 38], { eyes: 'focus', mouth: 'flat', prop: 'role', tilt: -4 }),
  nunggu: P([10, -138], { mouth: 'open', fx: 'sweat' }),
  wave: P([10, -124], { eyes: 'happy', mouth: 'open', tilt: 4 }),
  kopi: P([10, 26], { eyes: 'half', mouth: 'smile', prop: 'mug', fx: 'steam' }),
  mi_instan: P([-38, 44], { eyes: 'happy', mouth: 'eat', prop: 'bowl', fx: 'steam' }),
  main_game: P([-40, 40], { eyes: 'focus', mouth: 'grin', prop: 'console', fx: 'sparkle', tilt: -3 }),
  ngobrol: P([10, -70], { mouth: 'open', fx: 'talk', tilt: 5 }),
  baca: P([-38, 38], { eyes: 'focus', mouth: 'smile', prop: 'book', tilt: 4 }),
  peregangan: P([140, -140], { eyes: 'happy', mouth: 'o' }),
  tidur: P([6, -6], { sit: true, eyes: 'closed', mouth: 'o', tilt: 12, fx: 'zzz' }),
};

const ARM_LEN = 40;
const SHOULDER: readonly [[number, number], [number, number]] = [
  [69, 150],
  [131, 150],
];
const rad = (d: number) => (d * Math.PI) / 180;
/** Titik tangan setelah lengan diputar. */
/** Lengan yang ngangkat (> 100°) lebih panjang biar tangannya nongol di samping kepala yang gede. */
export const armLen = (deg: number) => (Math.abs(deg) > 100 ? 56 : ARM_LEN);
export function handAt(side: 0 | 1, deg: number, dy = 0): [number, number] {
  const [sx, sy] = SHOULDER[side];
  const len = armLen(deg);
  return [sx - Math.sin(rad(deg)) * len, sy + dy + Math.cos(rad(deg)) * len];
}

const f = (n: number) => Math.round(n * 10) / 10;

// ---------- bagian badan ----------

function legs(sit: boolean): string {
  if (sit)
    return `<g stroke="${OL}" stroke-width="3.5" stroke-linejoin="round">
  <path d="M70,206 h28 v18 q0,8 -8,8 h-12 q-8,0 -8,-8z" fill="${PANTS}"/>
  <path d="M102,206 h28 v18 q0,8 -8,8 h-12 q-8,0 -8,-8z" fill="${PANTS}"/>
  <ellipse cx="82" cy="238" rx="15" ry="8" fill="#fbfbfb"/><ellipse cx="118" cy="238" rx="15" ry="8" fill="#fbfbfb"/>
</g>`;
  return `<g stroke="${OL}" stroke-width="3.5" stroke-linejoin="round">
  <path d="M73,200 h24 v30 q0,5 -5,5 h-14 q-5,0 -5,-5z" fill="${PANTS}"/>
  <path d="M103,200 h24 v30 q0,5 -5,5 h-14 q-5,0 -5,-5z" fill="${PANTS}"/>
  <path d="M70,236 q0,-9 14,-9 q14,0 14,9 q0,7 -14,7 q-14,0 -14,-7z" fill="#fbfbfb"/>
  <path d="M102,236 q0,-9 14,-9 q14,0 14,9 q0,7 -14,7 q-14,0 -14,-7z" fill="#fbfbfb"/>
</g>`;
}

function torso(l: ChibiLook, role: RoleId): string {
  const tie = role === 'aizen' ? `<path d="M100,142 l-5,7 l5,24 l5,-24z" fill="${l.accent}" stroke="${OL}" stroke-width="2"/>` : '';
  return `<g stroke-linejoin="round">
  <path d="M66,142 C60,156 59,180 62,206 L138,206 C141,180 140,156 134,142 C122,135 78,135 66,142Z" fill="${JACKET}" stroke="${OL}" stroke-width="3.5"/>
  <path d="M66,142 C61,156 60,180 62,206 L74,206 C71,182 70,160 74,146Z" fill="${JACKET_SH}"/>
  <path d="M87,139 L100,166 L113,139 Z" fill="${SHIRT}" stroke="${OL}" stroke-width="2.5"/>
  ${tie}
  <path d="M87,139 L99,168 L99,206" fill="none" stroke="${l.accent}" stroke-width="3"/>
  <path d="M113,139 L101,168" fill="none" stroke="${l.accent}" stroke-width="3"/>
  <rect x="62" y="198" width="76" height="8" rx="3" fill="${l.accent}" stroke="${OL}" stroke-width="2.5"/>
  <circle cx="81" cy="176" r="8" fill="#ffd23f" stroke="${OL}" stroke-width="1.8"/>
  <path d="M76,179 q1,-6 6,-6 q2,-3 4,-1 q-1,2 -2,2 q1,3 -1,5 l0,2 h-2 l0,-2 h-3 l0,2 h-2z" fill="#3c9a3c"/>
</g>`;
}

function arm(side: 0 | 1, deg: number, dy: number, l: ChibiLook): string {
  const [sx, sy] = SHOULDER[side];
  const len = armLen(deg);
  return `<g transform="rotate(${f(deg)} ${sx} ${sy + dy})">
  <rect x="${sx - 9}" y="${sy + dy - 6}" width="18" height="${len}" rx="9" fill="${JACKET}" stroke="${OL}" stroke-width="3.5"/>
  <rect x="${sx - 9.5}" y="${sy + dy + len - 14}" width="19" height="6" rx="2" fill="${l.accent}" stroke="${OL}" stroke-width="2"/>
</g>`;
}

const hand = (x: number, y: number, l: ChibiLook) => `<circle cx="${f(x)}" cy="${f(y)}" r="8.5" fill="${l.skin}" stroke="${OL}" stroke-width="3"/>`;

// ---------- kepala ----------

const FACE = 'M42,86 C42,42 158,42 158,86 C158,120 132,142 100,143 C68,142 42,120 42,86Z';

function eyes(l: ChibiLook, mode: PoseDef['eyes'], role: RoleId): string {
  const out: string[] = [];
  const brow = shade(l.hair, -0.25);
  for (const [i, x] of [76, 124].entries()) {
    const s = i === 0 ? -1 : 1;
    const y = 96;
    // alis
    const browY = mode === 'focus' ? y - 23 : y - 26;
    out.push(`<path d="M${x - 11 * s},${browY + (mode === 'focus' ? 3 : 1)} Q${x},${browY - 4} ${x + 10 * s},${browY + 1}" fill="none" stroke="${brow}" stroke-width="3.2" stroke-linecap="round"/>`);
    if (mode === 'closed') {
      out.push(`<path d="M${x - 13},${y} Q${x},${y + 8} ${x + 13},${y}" fill="none" stroke="${OL}" stroke-width="3.5" stroke-linecap="round"/>`);
      continue;
    }
    if (mode === 'happy') {
      out.push(`<path d="M${x - 13},${y + 4} Q${x},${y - 11} ${x + 13},${y + 4}" fill="none" stroke="${OL}" stroke-width="4" stroke-linecap="round"/>`);
      continue;
    }
    const ry = mode === 'half' ? 9 : 14;
    const cy = mode === 'half' ? y + 4 : y;
    out.push(`<ellipse cx="${x}" cy="${cy}" rx="11.5" ry="${ry}" fill="url(#iris-${role})" stroke="${OL}" stroke-width="2"/>`);
    out.push(`<ellipse cx="${x}" cy="${cy + 2}" rx="5" ry="${ry * 0.5}" fill="${shade(l.eyes, -0.65)}"/>`);
    out.push(`<circle cx="${x + 4 * s}" cy="${cy - ry * 0.45}" r="4.2" fill="#fff"/>`);
    out.push(`<circle cx="${x - 4 * s}" cy="${cy + ry * 0.45}" r="2" fill="#fff" opacity=".9"/>`);
    // garis bulu mata atas (tebal) + ujung
    const top = cy - ry + (mode === 'half' ? 1 : 0);
    out.push(`<path d="M${x - 14 * s},${top + 5} Q${x - 2 * s},${top - 5} ${x + 13 * s},${top + 1} l${3 * s},-3" fill="none" stroke="${OL}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>`);
    if (mode === 'half') out.push(`<path d="M${x - 12},${top + 2} Q${x},${top - 2} ${x + 12},${top + 2}" fill="none" stroke="${OL}" stroke-width="2"/>`);
  }
  return out.join('\n');
}

function mouth(mode: PoseDef['mouth']): string {
  switch (mode) {
    case 'smile':
      return `<path d="M93,121 Q100,127 107,121" fill="none" stroke="${OL}" stroke-width="2.8" stroke-linecap="round"/>`;
    case 'grin':
      return `<path d="M91,119 Q100,130 109,119 Z" fill="#fff" stroke="${OL}" stroke-width="2.5" stroke-linejoin="round"/>`;
    case 'open':
      return `<path d="M92,118 Q100,133 108,118 Z" fill="#b5434f" stroke="${OL}" stroke-width="2.5" stroke-linejoin="round"/><path d="M96,126 q4,-3 8,0" fill="#f28b95"/>`;
    case 'flat':
      return `<path d="M95,123 h10" stroke="${OL}" stroke-width="2.8" stroke-linecap="round"/>`;
    case 'o':
      return `<ellipse cx="100" cy="123" rx="3.5" ry="4" fill="#b5434f" stroke="${OL}" stroke-width="2.2"/>`;
    case 'eat':
      return `<path d="M93,118 Q100,129 107,118 Z" fill="#b5434f" stroke="${OL}" stroke-width="2.5"/><path d="M99,124 q-2,8 -6,12 M102,124 q1,8 -1,13" stroke="#f2c94c" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
  }
}

/** Rambut belakang (di belakang badan & kepala). */
function hairBack(l: ChibiLook): string {
  const h = l.hair;
  const d = shade(h, -0.3);
  switch (l.style) {
    case 'ponytail':
      // kuncir kuda tinggi, ujungnya ngayun ke kanan
      return `<path d="M128,40 C168,30 186,70 176,118 C172,140 160,150 152,152 C162,128 164,96 146,70 Z" fill="${h}" stroke="${OL}" stroke-width="3.5" stroke-linejoin="round"/>
<path d="M150,70 C164,92 166,120 158,140" fill="none" stroke="${d}" stroke-width="3" stroke-linecap="round"/>`;
    case 'braid':
      return `<path d="M44,90 C38,120 46,140 58,150 L70,146 C58,130 54,110 56,92 Z" fill="${h}" stroke="${OL}" stroke-width="3" stroke-linejoin="round"/>`;
    default:
      return '';
  }
}

/** Topi / rambut depan + aksesori kepala. */
function hairFront(l: ChibiLook, role: RoleId): string {
  const h = l.hair;
  const d = shade(h, -0.32);
  const hi = shade(h, 0.35);
  const st = `stroke="${OL}" stroke-width="3.5" stroke-linejoin="round"`;
  switch (l.style) {
    case 'sidepart':
      // belah samping kiri, poni pendek lembut nyapu ke kanan di dahi (tanpa kacamata)
      return `<path d="M38,98 C30,40 72,18 104,20 C140,22 172,46 162,98 C158,84 152,74 146,68 C134,76 116,78 100,74 C88,70 78,62 72,54 C64,62 56,70 50,74 C44,82 40,90 38,98Z" fill="${h}" ${st}/>
<path d="M72,40 C92,54 120,64 152,68 C140,80 118,84 98,78 C86,74 76,64 72,52Z" fill="${h}" ${st}/>
<path d="M74,24 C70,32 70,42 72,50" fill="none" stroke="${d}" stroke-width="3" stroke-linecap="round"/>
<path d="M84,60 C100,70 122,74 142,72" fill="none" stroke="${d}" stroke-width="2.5" stroke-linecap="round"/>
<path d="M86,30 C104,24 124,26 138,34" fill="none" stroke="${hi}" stroke-width="5" stroke-linecap="round" opacity=".65"/>`;
    case 'ponytail':
      // poni samping menyapu ke kanan (dahi kiri terbuka), ikat rambut aksen di belakang
      return `<path d="M38,100 C30,42 72,18 104,20 C140,22 172,48 162,104 C158,90 154,80 148,74 C130,82 96,74 70,56 C60,64 50,78 38,100Z" fill="${h}" ${st}/>
<path d="M66,54 C92,74 128,80 156,82 C150,96 148,104 150,112 C136,98 120,90 100,86 C92,76 78,66 66,54Z" fill="${h}" ${st}/>
<path d="M84,64 C104,78 128,84 148,86" fill="none" stroke="${d}" stroke-width="2.5" stroke-linecap="round"/>
<path d="M78,30 C96,24 118,26 134,34" fill="none" stroke="${hi}" stroke-width="5" stroke-linecap="round" opacity=".6"/>
<rect x="136" y="34" width="14" height="10" rx="3" transform="rotate(25 143 39)" fill="${l.accent}" stroke="${OL}" stroke-width="2.5"/>`;
    case 'messy':
      // pendek acak: jambul-jambul bulat (bukan runcing), poni gumpal
      return `<path d="M36,100 C26,60 44,24 74,20 C80,10 98,8 106,16 C118,8 138,12 142,24 C164,30 176,62 164,100 C160,86 156,76 150,70 L148,84 C142,74 136,70 128,68 L124,80 C116,70 106,68 96,70 L90,82 C84,72 74,70 66,72 L60,86 C54,80 50,76 48,72 C42,80 38,90 36,100Z" fill="${h}" ${st}/>
<path d="M58,44 C66,34 76,30 84,32 M108,26 C118,24 128,28 134,36 M146,48 C152,54 156,62 156,70" fill="none" stroke="${d}" stroke-width="3" stroke-linecap="round"/>
<path d="M76,26 C90,20 108,20 120,24" fill="none" stroke="${hi}" stroke-width="5" stroke-linecap="round" opacity=".6"/>`;
    case 'beanie': {
      // kupluk rajut mustard (polos, nggak bergaris), rambut pasir nyembul di samping
      const knit = '#d9a62b';
      const kd = shade(knit, -0.25);
      const ribs = Array.from({ length: 11 }, (_, i) => `M${46 + i * 10.8},62 v14`).join(' ');
      return `<path d="M38,100 C34,86 36,76 42,70 L158,70 C164,76 166,86 162,100 C156,92 150,86 144,82 C132,92 118,86 112,80 C104,90 86,90 80,82 C70,88 58,88 52,82 C46,88 42,94 38,100Z" fill="${h}" ${st}/>
<path d="M40,70 C36,30 70,10 100,10 C132,10 166,30 160,70 Z" fill="${knit}" ${st}/>
<path d="M60,30 C70,22 86,18 100,18" fill="none" stroke="${shade(knit, 0.35)}" stroke-width="5" stroke-linecap="round"/>
<rect x="38" y="60" width="124" height="18" rx="8" fill="${knit}" ${st}/>
<path d="${ribs}" stroke="${kd}" stroke-width="2.2"/>
<circle cx="100" cy="10" r="9" fill="${shade(knit, 0.15)}" ${st}/>`;
    }
    case 'undercut': {
      // samping dicukur (bayangan pendek), atas disapu ke kiri, dahi kanan terbuka
      return `<path d="M42,92 C40,70 44,58 52,52 L58,92Z M158,92 C160,70 156,58 148,52 L142,92Z" fill="${h}" opacity=".45"/>
<path d="M46,62 C42,30 76,14 108,16 C142,18 166,36 158,62 C150,54 132,50 116,52 C100,54 78,62 66,80 C60,72 52,66 46,62Z" fill="${h}" ${st}/>
<path d="M66,80 C76,62 94,54 112,54 C98,62 88,74 84,90 C78,84 72,82 66,80Z" fill="${h}" ${st}/>
<path d="M70,40 C90,28 118,26 140,36 M78,58 C92,46 112,42 130,44" fill="none" stroke="${shade(h, 0.3)}" stroke-width="3" stroke-linecap="round"/>`;
    }
    case 'braid':
      // belah tengah, poni tirai ke samping (dahi tengah terbuka)
      return `<path d="M36,104 C26,48 68,18 100,18 C132,18 174,48 164,104 C160,88 154,76 146,70 C132,68 112,56 102,40 C92,58 70,68 54,70 C46,78 40,90 36,104Z" fill="${h}" ${st}/>
<path d="M102,40 C110,58 126,70 150,72 M100,40 C90,58 74,68 50,74" fill="none" stroke="${d}" stroke-width="2.6" stroke-linecap="round"/>
<path d="M66,30 C80,22 96,20 108,22" fill="none" stroke="${hi}" stroke-width="5" stroke-linecap="round" opacity=".6"/>`;
  }
  void role;
}

/** Kepang panjang satu di depan bahu (Inoue) — digambar di depan badan. */
function braidFront(l: ChibiLook): string {
  const h = l.hair;
  const links = [0, 1, 2, 3, 4]
    .map((i) => `<ellipse cx="${f(52 + i * 1.5)}" cy="${f(132 + i * 15)}" rx="11" ry="9.5" fill="${h}" stroke="${OL}" stroke-width="3"/><path d="M${f(45 + i * 1.5)},${f(132 + i * 15)} q7,4 14,0" fill="none" stroke="${shade(h, -0.3)}" stroke-width="2"/>`)
    .join('');
  return `${links}<rect x="50" y="203" width="16" height="7" rx="3" fill="${l.accent}" stroke="${OL}" stroke-width="2.5"/><path d="M52,210 q6,14 12,0z" fill="${h}" stroke="${OL}" stroke-width="2.5" stroke-linejoin="round"/>`;
}

/** Aksesori leher (di depan badan, di belakang kepala). */
function neckAcc(role: RoleId, l: ChibiLook): string {
  switch (role) {
    case 'rukia':
      // syal tipis
      return `<path d="M70,138 C86,148 114,148 130,138 L130,146 C114,156 86,156 70,146Z" fill="${l.accent}" stroke="${OL}" stroke-width="3"/>
<path d="M78,146 l-6,30 l10,-2 l4,-26z" fill="${l.accent}" stroke="${OL}" stroke-width="3" stroke-linejoin="round"/>`;
    case 'ichigo':
      // headphone di leher
      return `<path d="M72,146 C76,160 124,160 128,146" fill="none" stroke="${OL}" stroke-width="7" stroke-linecap="round"/>
<path d="M72,146 C76,160 124,160 128,146" fill="none" stroke="#3a3f4a" stroke-width="3.5" stroke-linecap="round"/>
<rect x="62" y="136" width="16" height="20" rx="7" fill="${l.accent}" stroke="${OL}" stroke-width="3"/>
<rect x="122" y="136" width="16" height="20" rx="7" fill="${l.accent}" stroke="${OL}" stroke-width="3"/>`;
    default:
      return '';
  }
}

/** Aksesori kepala paling depan. */
function headAcc(role: RoleId, l: ChibiLook): string {
  switch (role) {
    case 'ulqiorra':
      // earbud teal + kabel
      return `<circle cx="44" cy="100" r="5" fill="${l.accent}" stroke="${OL}" stroke-width="2.2"/><circle cx="156" cy="100" r="5" fill="${l.accent}" stroke="${OL}" stroke-width="2.2"/>
<path d="M44,105 C46,124 60,136 72,140 M156,105 C154,124 140,136 128,140" fill="none" stroke="#e8e8e8" stroke-width="1.8"/>`;
    case 'inoue':
      // pensil diselipin di telinga kanan
      return `<g transform="rotate(-35 152 70)"><rect x="140" y="66" width="34" height="8" rx="2" fill="#ffd23f" stroke="${OL}" stroke-width="2.2"/><rect x="170" y="66" width="7" height="8" rx="2" fill="#f28b95" stroke="${OL}" stroke-width="2.2"/><path d="M140,66 l-8,4 l8,4z" fill="#f3d6a8" stroke="${OL}" stroke-width="2" stroke-linejoin="round"/></g>`;
    default:
      return '';
  }
}

function head(l: ChibiLook, role: RoleId, p: PoseDef): string {
  return `<g transform="rotate(${p.tilt} 100 136)">
  <ellipse cx="42" cy="100" rx="9" ry="12" fill="${l.skin}" stroke="${OL}" stroke-width="3"/>
  <ellipse cx="158" cy="100" rx="9" ry="12" fill="${l.skin}" stroke="${OL}" stroke-width="3"/>
  <path d="${FACE}" fill="${l.skin}" stroke="${OL}" stroke-width="3.5"/>
  <path d="M44,96 C50,124 74,140 100,141 C80,134 60,120 54,96Z" fill="${shade(l.skin, -0.1)}" opacity=".6"/>
  <ellipse cx="66" cy="116" rx="9" ry="5" fill="#ff8f9c" opacity=".45"/>
  <ellipse cx="134" cy="116" rx="9" ry="5" fill="#ff8f9c" opacity=".45"/>
  <path d="M99,108 q2,2 4,0" fill="none" stroke="${shade(l.skin, -0.35)}" stroke-width="2" stroke-linecap="round"/>
  ${eyes(l, p.eyes, role)}
  ${mouth(p.mouth)}
  ${hairFront(l, role)}
  ${headAcc(role, l)}
</g>`;
}

// ---------- properti ----------

function roleProp(role: RoleId, l: ChibiLook, x: number, y: number): string {
  const t = (s: string) => `<g transform="translate(${f(x)} ${f(y)})">${s}</g>`;
  switch (role) {
    case 'aizen': // papan klip
      return t(`<rect x="-14" y="-24" width="28" height="34" rx="3" fill="#a9784a" stroke="${OL}" stroke-width="2.8"/><rect x="-10" y="-18" width="20" height="24" fill="#fff"/><rect x="-6" y="-27" width="12" height="6" rx="2" fill="#9aa0a6" stroke="${OL}" stroke-width="2"/><path d="M-6,-11 h12 M-6,-5 h12 M-6,1 h8" stroke="${l.accent}" stroke-width="2"/>`);
    case 'rukia': // gulungan blueprint
      return t(`<g transform="rotate(-30)"><rect x="-20" y="-7" width="40" height="14" rx="7" fill="#3b78c4" stroke="${OL}" stroke-width="2.8"/><ellipse cx="20" cy="0" rx="3.5" ry="7" fill="#cfe6ff" stroke="${OL}" stroke-width="2"/><path d="M-12,-3 h18 M-12,2 h14" stroke="#cfe6ff" stroke-width="1.6"/></g>`);
    case 'ichigo': // laptop pakai stiker dino
      return t(`<path d="M-26,-26 h52 v30 h-52z" fill="#c9ced6" stroke="${OL}" stroke-width="2.8" stroke-linejoin="round"/><path d="M-30,4 h60 l-4,7 h-52z" fill="#9aa0a8" stroke="${OL}" stroke-width="2.8" stroke-linejoin="round"/><circle cx="0" cy="-11" r="7" fill="#ffd23f"/><path d="M-4,-8 q1,-5 5,-5 q2,-2 3,0 l-1,6z" fill="#3c9a3c"/>`);
    case 'urahara': // kaca pembesar
      return t(`<rect x="-3" y="-2" width="6" height="22" rx="3" fill="#7a4a2a" stroke="${OL}" stroke-width="2.5" transform="rotate(-25)"/><circle cx="-8" cy="-14" r="13" fill="#d8f0ff" fill-opacity=".7" stroke="#c9a227" stroke-width="4"/><circle cx="-8" cy="-14" r="13" fill="none" stroke="${OL}" stroke-width="1.5"/><path d="M-14,-20 q3,-3 7,-3" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/>`);
    case 'ulqiorra': // tablet + lampu CI
      return t(`<rect x="-16" y="-24" width="32" height="40" rx="4" fill="#2b2e36" stroke="${OL}" stroke-width="2.8"/><rect x="-12" y="-20" width="24" height="30" rx="2" fill="#1b2b2a"/><circle cx="-5" cy="-12" r="3" fill="#3ddc84"/><circle cx="4" cy="-12" r="3" fill="#3ddc84"/><path d="M-8,-3 h16 M-8,2 h12" stroke="#3ddc84" stroke-width="2"/>`);
    case 'inoue': // buku catatan
      return t(`<rect x="-15" y="-22" width="30" height="36" rx="3" fill="${l.accent}" stroke="${OL}" stroke-width="2.8"/><rect x="-11" y="-18" width="22" height="28" fill="#fffbe9"/><path d="M-7,-12 h14 M-7,-6 h14 M-7,0 h10" stroke="#c7b98a" stroke-width="1.6"/><path d="M-15,-22 v36" stroke="${shade(l.accent, -0.35)}" stroke-width="3"/>`);
  }
}

function prop(kind: PoseDef['prop'], role: RoleId, l: ChibiLook, hands: [[number, number], [number, number]]): string {
  const [[lx, ly], [rx, ry]] = hands;
  const mx = (lx + rx) / 2;
  const my = (ly + ry) / 2;
  switch (kind) {
    case 'role':
      return role === 'ichigo' ? roleProp(role, l, mx, my) : roleProp(role, l, rx - 4, ry - 6);
    case 'mug':
      return `<g transform="translate(${f(rx - 4)} ${f(ry - 10)})"><rect x="-10" y="-10" width="20" height="22" rx="4" fill="#fff" stroke="${OL}" stroke-width="2.8"/><path d="M10,-4 q9,0 9,7 q0,7 -9,7" fill="none" stroke="${OL}" stroke-width="2.8"/><rect x="-10" y="-2" width="20" height="5" fill="${l.accent}"/><ellipse cx="0" cy="-9" rx="8" ry="2.5" fill="#6b3e1e"/></g>`;
    case 'bowl':
      return `<g transform="translate(${f(mx)} ${f(my - 6)})"><path d="M-22,-6 h44 q0,22 -22,22 q-22,0 -22,-22z" fill="#f7f1e3" stroke="${OL}" stroke-width="2.8" stroke-linejoin="round"/><path d="M-22,0 h44" stroke="#e8453c" stroke-width="3"/><ellipse cx="0" cy="-6" rx="22" ry="5" fill="#f2c94c" stroke="${OL}" stroke-width="2.4"/><path d="M-10,-7 q4,-3 8,0 q4,3 8,0" fill="none" stroke="#d9a62b" stroke-width="2"/><path d="M8,-30 l-10,26 M14,-29 l-8,26" stroke="#a9784a" stroke-width="3" stroke-linecap="round"/></g>`;
    case 'console':
      return `<g transform="translate(${f(mx)} ${f(my - 4)})"><rect x="-26" y="-12" width="52" height="24" rx="11" fill="#3a3f4a" stroke="${OL}" stroke-width="2.8"/><rect x="-10" y="-7" width="20" height="14" rx="2" fill="#7ce0ff"/><circle cx="-18" cy="0" r="4" fill="#e8453c"/><circle cx="18" cy="-3" r="3" fill="#f2c230"/><circle cx="18" cy="4" r="3" fill="#3ddc84"/></g>`;
    case 'book':
      return `<g transform="translate(${f(mx)} ${f(my - 8)})"><path d="M0,-14 C-10,-18 -22,-18 -28,-14 v28 C-22,10 -10,10 0,14 C10,10 22,10 28,14 v-28 C22,-18 10,-18 0,-14Z" fill="#fffbe9" stroke="${OL}" stroke-width="2.8" stroke-linejoin="round"/><path d="M0,-14 v28" stroke="${OL}" stroke-width="2"/><path d="M-22,-8 h16 M-22,-2 h16 M6,-8 h16 M6,-2 h12" stroke="#c7b98a" stroke-width="1.6"/><path d="M-28,14 C-22,10 -10,10 0,14 C10,10 22,10 28,14 v4 C22,14 10,14 0,18 C-10,14 -22,14 -28,18z" fill="${l.accent}" stroke="${OL}" stroke-width="2.2"/></g>`;
    case 'keyboard':
      return `<g transform="translate(${f(mx)} ${f(my + 4)})"><rect x="-30" y="-6" width="60" height="12" rx="3" fill="#e4e4e4" stroke="${OL}" stroke-width="2.6"/><path d="M-24,-1 h48 M-24,3 h48" stroke="#b9b9b9" stroke-width="1.6" stroke-dasharray="4 2"/></g>`;
    default:
      return '';
  }
}

function fx(kind: PoseDef['fx'], hands: [[number, number], [number, number]]): string {
  switch (kind) {
    case 'zzz':
      return `<g font-family="system-ui,sans-serif" font-weight="900" fill="#5b6bb0" stroke="#fff" stroke-width="3" paint-order="stroke"><text x="146" y="40" font-size="22">z</text><text x="162" y="24" font-size="17">z</text><text x="174" y="12" font-size="13">z</text></g>`;
    case 'steam': {
      const [x, y] = hands[1];
      const d = `M${f(x + 10)},${f(y - 24)} q6,-6 0,-12 q-6,-6 2,-12 M${f(x + 20)},${f(y - 20)} q5,-5 0,-10`;
      return `<path d="${d}" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".95"/><path d="${d}" fill="none" stroke="#9aa4b5" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>`;
    }
    case 'talk':
      return `<path d="M30,112 l-12,-4 M28,124 h-14 M30,136 l-12,4" stroke="${OL}" stroke-width="3" stroke-linecap="round"/>`;
    case 'sparkle':
      return `<path d="M164,52 l3,-9 l3,9 l9,3 l-9,3 l-3,9 l-3,-9 l-9,-3z" fill="#ffd23f" stroke="${OL}" stroke-width="1.6"/><path d="M34,48 l2,-6 l2,6 l6,2 l-6,2 l-2,6 l-2,-6 l-6,-2z" fill="#7ce0ff" stroke="${OL}" stroke-width="1.4"/>`;
    case 'sweat':
      return `<path d="M160,64 q6,10 0,14 q-6,-4 0,-14z" fill="#9fd8ff" stroke="${OL}" stroke-width="2"/>`;
    default:
      return '';
  }
}

/** SVG lengkap satu karakter dalam satu pose. */
export function chibiSvg(role: RoleId, pose: ChibiPose): string {
  const l = CHIBI_LOOKS[role];
  const p = POSES[pose];
  const dy = p.sit ? 12 : 0;
  const hands: [[number, number], [number, number]] = [handAt(0, p.arms[0], dy), handAt(1, p.arms[1], dy)];
  // lengan yang naik ke atas digambar di belakang kepala biar nggak nutup muka
  const up = (deg: number) => Math.abs(deg) > 100;
  const armL = arm(0, p.arms[0], dy, l);
  const armR = arm(1, p.arms[1], dy, l);
  const handL = hand(hands[0][0], hands[0][1], l);
  const handR = hand(hands[1][0], hands[1][1], l);
  const behind = [up(p.arms[0]) ? armL : '', up(p.arms[1]) ? armR : ''].join('');
  const raisedHands = [up(p.arms[0]) ? handL : '', up(p.arms[1]) ? handR : ''].join('');
  const front = [up(p.arms[0]) ? '' : armL, up(p.arms[1]) ? '' : armR].join('');
  const frontHands = [up(p.arms[0]) ? '' : handL, up(p.arms[1]) ? '' : handR].join('');
  const iris = `<linearGradient id="iris-${role}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(l.eyes, -0.55)}"/><stop offset=".55" stop-color="${l.eyes}"/><stop offset="1" stop-color="${shade(l.eyes, 0.45)}"/></linearGradient>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CHIBI_W} ${CHIBI_H}" width="${CHIBI_W}" height="${CHIBI_H}" data-role="${role}" data-pose="${pose}">
<defs>${iris}</defs>
<ellipse cx="100" cy="244" rx="46" ry="5" fill="#000" opacity=".12"/>
${legs(p.sit)}
<g transform="translate(0 ${dy})">
${hairBack(l)}
${behind}
${torso(l, role)}
${neckAcc(role, l)}
${l.style === 'braid' ? braidFront(l) : ''}
</g>
${front}
${prop(p.prop, role, l, hands)}
${frontHands}
<g transform="translate(0 ${dy})">${head(l, role, p)}</g>
${raisedHands}
${fx(p.fx, hands)}
</svg>`;
}
