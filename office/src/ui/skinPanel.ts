import { fitSize, validateFile, type SkinStore } from '../data/skinStore';
import { ROLE_INFO, ROLES, type RoleId } from '../data/types';

/** Resize ke ≤ 512 px → WebP Blob (semua di browser). */
async function shrink(file: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const { w, h } = fitSize(bmp.width, bmp.height);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return new Promise((ok, bad) => c.toBlob((b) => (b ? ok(b) : bad(new Error('toBlob'))), 'image/webp', 0.9));
}

/**
 * Panel "Ganti avatar": 6 slot (pilih gambar, pratinjau, Hapus) + Reset semua.
 * Gambar cuma disimpan di IndexedDB browser ini, nggak pernah dikirim ke mana pun.
 */
export function createSkinPanel(root: HTMLElement, store: SkinStore, onChange: (role: RoleId, blob: Blob | null) => void) {
  const urls = new Map<RoleId, string>();
  root.className = 'skin-panel';
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Ganti avatar');

  const render = () => {
    root.innerHTML = '';
    const card = document.createElement('div');
    card.className = 'card';
    const h = document.createElement('h2');
    h.textContent = 'Ganti avatar';
    const note = document.createElement('p');
    note.className = 'note';
    note.textContent = store.available
      ? 'Gambar cuma disimpan di browser ini. Latar transparan (PNG/WebP) paling bagus. Maks 2 MB.'
      : 'Browser ini nggak bisa nyimpen gambar (mode privat?). Avatar tetap chibi original.';
    card.append(h, note);
    const grid = document.createElement('div');
    grid.className = 'slots';
    for (const role of ROLES) {
      const slot = document.createElement('div');
      slot.className = 'slot';
      slot.style.setProperty('--accent', ROLE_INFO[role].accent);
      const prev = document.createElement('div');
      prev.className = 'prev';
      const url = urls.get(role);
      if (url) prev.style.backgroundImage = `url("${url}")`;
      else prev.textContent = ROLE_INFO[role].name[0];
      const name = document.createElement('b');
      name.textContent = ROLE_INFO[role].name;
      const pick = document.createElement('label');
      pick.className = 'btn';
      pick.textContent = url ? 'Ganti' : 'Pilih gambar';
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/png,image/jpeg,image/webp';
      input.disabled = !store.available;
      pick.append(input);
      const err = document.createElement('small');
      err.className = 'err';
      input.addEventListener('change', async () => {
        const f = input.files?.[0];
        if (!f) return;
        const bad = validateFile(f);
        if (bad) {
          err.textContent = bad;
          return;
        }
        try {
          const blob = await shrink(f);
          await store.set(role, blob);
          setUrl(role, blob);
          onChange(role, blob);
          render();
        } catch {
          err.textContent = 'Gambar nggak bisa dibuka';
        }
      });
      const del = document.createElement('button');
      del.className = 'btn ghost';
      del.textContent = 'Hapus';
      del.disabled = !url;
      del.addEventListener('click', async () => {
        await store.remove(role);
        setUrl(role, null);
        onChange(role, null);
        render();
      });
      slot.append(prev, name, pick, del, err);
      grid.append(slot);
    }
    card.append(grid);
    const row = document.createElement('div');
    row.className = 'row';
    const reset = document.createElement('button');
    reset.className = 'btn ghost';
    reset.textContent = 'Reset semua';
    reset.addEventListener('click', async () => {
      await store.clear();
      for (const r of ROLES) {
        setUrl(r, null);
        onChange(r, null);
      }
      render();
    });
    const close = document.createElement('button');
    close.className = 'btn';
    close.textContent = 'Tutup';
    close.addEventListener('click', () => (root.hidden = true));
    row.append(reset, close);
    card.append(row);
    root.append(card);
  };
  const setUrl = (role: RoleId, blob: Blob | null) => {
    const old = urls.get(role);
    if (old) URL.revokeObjectURL(old);
    if (blob) urls.set(role, URL.createObjectURL(blob));
    else urls.delete(role);
  };
  root.addEventListener('click', (e) => {
    if (e.target === root) root.hidden = true;
  });

  return {
    /** Muat skin tersimpan (dipanggil sekali waktu start). */
    async load() {
      for (const role of ROLES) {
        const b = await store.get(role);
        if (b) {
          setUrl(role, b);
          onChange(role, b);
        }
      }
      render();
    },
    open() {
      render();
      root.hidden = false;
    },
    thumb: (role: RoleId) => urls.get(role) ?? null,
  };
}
