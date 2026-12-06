import { contentBounds, needsCutout, padBox, removeBackground, type Img } from '../data/cutout';
import { fitSize, SKIN_MAX_PX } from '../data/skinStore';

/** Batas kerja olah gambar (biar flood fill tetap cepat di HP). */
const WORK_PX = 1024;

export interface Processed {
  /** WebP transparan, sudah di-crop rapat & sisi terpanjang ≤ 512 px. */
  readonly blob: Blob;
  /** Latarnya polos (terdeteksi) & dihapus? */
  readonly cutout: boolean;
  /** Latarnya polos? (buat default checkbox) */
  readonly hasPlainBg: boolean;
}

const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((ok, bad) => c.toBlob((b) => (b ? ok(b) : bad(new Error('toBlob'))), 'image/webp', 0.92));

/**
 * Olah satu gambar di browser: hapus latar putih (opsional/otomatis), auto-crop ke isi,
 * skala ≤ 512 px. Tinggi avatar di 3D selalu sama karena gambar di-crop rapat ke badannya.
 * Nggak ada yang dikirim ke server.
 */
export async function processSkin(file: Blob, cutout: boolean | 'auto' = 'auto'): Promise<Processed> {
  const bmp = await createImageBitmap(file);
  const { w, h } = fitSize(bmp.width, bmp.height, WORK_PX);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  let img: Img = g.getImageData(0, 0, w, h);
  const hasPlainBg = needsCutout(img);
  const doCut = cutout === 'auto' ? hasPlainBg : cutout;
  if (doCut) img = removeBackground(img);
  const box = padBox(contentBounds(img) ?? { x: 0, y: 0, w, h }, Math.round(Math.max(w, h) * 0.01), w, h);
  g.putImageData(new ImageData(new Uint8ClampedArray(img.data), w, h), 0, 0);
  const size = fitSize(box.w, box.h, SKIN_MAX_PX);
  const out = document.createElement('canvas');
  out.width = size.w;
  out.height = size.h;
  const og = out.getContext('2d')!;
  og.imageSmoothingQuality = 'high';
  og.drawImage(c, box.x, box.y, box.w, box.h, 0, 0, size.w, size.h);
  return { blob: await toBlob(out), cutout: doCut, hasPlainBg };
}
