// Skin lokal: gambar avatar pilihan pengguna, cuma disimpan di IndexedDB browser ini. Nggak pernah di-upload.
import { ROLES, type RoleId } from './types';

export const SKIN_DB = 'dr-office-skins';
const STORE = 'skins';
export const SKIN_MAX_BYTES = 2 * 1024 * 1024;
export const SKIN_MAX_PX = 512;
const TYPES = ['image/png', 'image/jpeg', 'image/webp'];

/** Ukuran setelah resize (rasio tetap, sisi terpanjang ≤ max, nggak pernah diperbesar). */
export function fitSize(w: number, h: number, max = SKIN_MAX_PX): { w: number; h: number } {
  const k = Math.min(1, max / Math.max(w, h));
  return { w: Math.round(w * k), h: Math.round(h * k) };
}

/** null = oke; selain itu pesan error bahasa Indonesia. */
export function validateFile(f: { type: string; size: number }): string | null {
  if (!TYPES.includes(f.type)) return 'Format harus PNG/JPG/WebP';
  if (f.size > SKIN_MAX_BYTES) return 'Maks 2 MB';
  return null;
}

export interface SkinStore {
  readonly available: boolean;
  get(role: RoleId): Promise<Blob | null>;
  set(role: RoleId, blob: Blob): Promise<void>;
  remove(role: RoleId): Promise<void>;
  clear(): Promise<void>;
}

const req = <T>(r: IDBRequest<T>) =>
  new Promise<T>((ok, bad) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => bad(r.error);
  });

/** IndexedDB nggak ada (mode privat dsb.) → available=false, semua baca null, tulis diabaikan. */
export function createSkinStore(idb: IDBFactory | undefined): SkinStore {
  let dbp: Promise<IDBDatabase> | null = null;
  const db = () => {
    if (!idb) return Promise.reject(new Error('no idb'));
    dbp ??= new Promise((ok, bad) => {
      const r = idb.open(SKIN_DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => ok(r.result);
      r.onerror = () => bad(r.error);
    });
    return dbp;
  };
  const tx = async (mode: IDBTransactionMode) => (await db()).transaction(STORE, mode).objectStore(STORE);
  const safe = async <T>(fn: () => Promise<T>, fallback: T): Promise<T> => {
    try {
      return await fn();
    } catch {
      return fallback;
    }
  };
  return {
    available: !!idb,
    get: (role) => safe(async () => ((await req((await tx('readonly')).get(role))) as Blob | undefined) ?? null, null),
    set: (role, blob) => safe(async () => void (await req((await tx('readwrite')).put(blob, role))), undefined),
    remove: (role) => safe(async () => void (await req((await tx('readwrite')).delete(role))), undefined),
    clear: () => safe(async () => void (await req((await tx('readwrite')).clear())), undefined),
  };
}

export const SKIN_ROLES: readonly RoleId[] = ROLES;
