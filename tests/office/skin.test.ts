import { expect, test } from 'vitest';
import { createSkinStore, fitSize, validateFile } from '../../office/src/data/skinStore';

test('fitSize keeps ratio under 512', () => {
  expect(fitSize(2048, 1024)).toEqual({ w: 512, h: 256 });
  expect(fitSize(300, 200)).toEqual({ w: 300, h: 200 });
});

test('validateFile', () => {
  expect(validateFile({ type: 'image/gif', size: 10 })).toBe('Format harus PNG/JPG/WebP');
  expect(validateFile({ type: 'image/png', size: 3e6 })).toBe('Maks 2 MB');
  expect(validateFile({ type: 'image/webp', size: 1e5 })).toBeNull();
});

test('no IndexedDB → unavailable, reads null', async () => {
  const s = createSkinStore(undefined);
  expect(s.available).toBe(false);
  expect(await s.get('ichigo')).toBeNull();
  await s.set('ichigo', new Blob(['x']));
});

/** IndexedDB mini di memori (cukup buat open/get/put/delete/clear). */
function memIdb(): IDBFactory {
  const data = new Map<string, unknown>();
  const request = <T>(fn: () => T) => {
    const r = {} as { result: T; onsuccess?: () => void; onerror?: () => void; error: null };
    queueMicrotask(() => {
      r.result = fn();
      r.onsuccess?.();
    });
    return r;
  };
  const store = {
    get: (k: string) => request(() => data.get(k)),
    put: (v: unknown, k: string) => request(() => void data.set(k, v)),
    delete: (k: string) => request(() => void data.delete(k)),
    clear: () => request(() => data.clear()),
  };
  const db = { createObjectStore: () => store, transaction: () => ({ objectStore: () => store }) };
  return {
    open: () => {
      const r = {} as { result: unknown; onupgradeneeded?: () => void; onsuccess?: () => void };
      queueMicrotask(() => {
        r.result = db;
        r.onupgradeneeded?.();
        r.onsuccess?.();
      });
      return r;
    },
  } as unknown as IDBFactory;
}

test('set/get/remove roundtrip', async () => {
  const s = createSkinStore(memIdb());
  const blob = new Blob(['circle'], { type: 'image/webp' });
  await s.set('ichigo', blob);
  expect(await s.get('ichigo')).toBe(blob);
  await s.remove('ichigo');
  expect(await s.get('ichigo')).toBeNull();
  await s.set('rukia', blob);
  await s.clear();
  expect(await s.get('rukia')).toBeNull();
});
