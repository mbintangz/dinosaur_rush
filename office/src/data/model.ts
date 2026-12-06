// Model .glb pilihan pengguna buat avatar: cuma disimpan di IndexedDB browser ini, nggak pernah di-upload.
// Fungsi murni (tanpa three/DOM) biar bisa dites.

/** Tinggi avatar di scene (sama dengan papan gambar). */
export const MODEL_HEIGHT = 2.3;

/** File .glb? (dari nama/MIME; isi dicek lagi pakai isGlb). */
export function isModelFile(f: { name: string; type: string }): boolean {
  return f.type === 'model/gltf-binary' || /\.glb$/i.test(f.name);
}

/** Header GLB: magic "glTF" + versi 2. */
export function isGlb(head: Uint8Array): boolean {
  if (head.length < 8) return false;
  const magic = String.fromCharCode(head[0], head[1], head[2], head[3]);
  const version = head[4] | (head[5] << 8) | (head[6] << 16) | (head[7] << 24);
  return magic === 'glTF' && version === 2;
}

/**
 * URL eksternal di dalam model (tekstur/buffer di internet) DIBLOKIR biar nggak ada request keluar:
 * cuma data:/blob: yang boleh. Balikin URL pengganti.
 */
export function safeModelUrl(url: string): string {
  return /^(data|blob):/i.test(url) ? url : 'data:,';
}

/** Skala seragam biar tinggi model = MODEL_HEIGHT. Ukuran 0/aneh → 1. */
export function fitScale(size: { x: number; y: number; z: number }, height = MODEL_HEIGHT): number {
  const h = size.y > 0 && Number.isFinite(size.y) ? size.y : Math.max(size.x, size.z);
  return h > 0 && Number.isFinite(h) ? height / h : 1;
}

export type ModelPose = 'walk' | 'kerja' | 'review' | 'nunggu' | 'idle' | 'wave' | 'sit';

const WANT: Record<ModelPose, readonly string[]> = {
  walk: ['walk', 'run', 'jalan', 'lari'],
  wave: ['wave', 'hello', 'greet', 'lambai', 'dadah'],
  sit: ['sit', 'duduk', 'seat'],
  kerja: ['type', 'work', 'typing', 'kerja', 'sit', 'duduk'],
  review: ['read', 'look', 'think', 'review', 'idle'],
  nunggu: ['wait', 'jump', 'cheer', 'nunggu', 'idle'],
  idle: ['idle', 'stand', 'diam', 'breath'],
};

/** Pilih index clip animasi yang namanya cocok sama pose; nggak ada yang cocok → clip pertama; kosong → -1. */
export function pickClip(names: readonly string[], pose: ModelPose): number {
  if (!names.length) return -1;
  const low = names.map((n) => n.toLowerCase());
  for (const w of WANT[pose]) {
    const i = low.findIndex((n) => n.includes(w));
    if (i >= 0) return i;
  }
  const idle = low.findIndex((n) => n.includes('idle'));
  return idle >= 0 ? idle : 0;
}
