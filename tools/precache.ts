/** Daftar file buat cache offline (murni, dites). Dipakai plugin Vite pas build. */
export interface Precache {
  /** build id = hash daftar file; berubah tiap deploy yang ganti isi */
  readonly id: string;
  readonly urls: string[];
}

const EXCLUDE = [/^office\//, /(^|\/)office-[^/]*$/, /\.map$/, /^sw\.js$/, /^precache\.json$/, /(^|\/)\.[^/]*$/];

/** FNV-1a 32 bit → 8 hex. */
function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/**
 * files = path relatif ke folder build (pakai '/'). Halaman /office/ (sekarang cuma redirect ke repo virtual-office) Halaman /office/ (realtime) & source map nggak ikut. source map nggak ikut.
 * `./` (halaman utama) selalu ada biar navigasi offline jalan. `digest(file)` = hash isi file (dari plugin).
 */
export function precacheList(files: readonly string[], digest: (file: string) => string = () => ''): Precache {
  const kept = [...new Set(files.map((f) => f.replace(/^\.?\//, '')))].filter((f) => !EXCLUDE.some((re) => re.test(f))).sort();
  // id dari nama + ISI tiap file: GLB/ikon/index.html bisa berubah isi tanpa ganti nama (review Rukia PR 42)
  return { id: hash(kept.map((f) => `${f}:${digest(f)}`).join('\n')), urls: ['./', ...kept.map((f) => `./${f}`)] };
}
