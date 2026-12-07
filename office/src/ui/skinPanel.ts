import { guessRole } from '../data/cutout';
import { validateFile, type SkinStore } from '../data/skinStore';
import { ROLE_INFO, ROLES, type RoleId } from '../data/types';
import { processSkin, type Processed } from './skinImage';

/** Satu gambar yang lagi dipratinjau sebelum disimpan. */
interface Staged {
  readonly file: File;
  role: RoleId;
  cut: boolean;
  result: Processed | null;
  url: string | null;
  error: string | null;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

/**
 * Panel "Ganti avatar":
 * - Impor banyak: pilih beberapa gambar sekaligus → tiap gambar pilih buat siapa → pratinjau → Simpan semua.
 * - Latar putih/polos dihapus otomatis (bisa dimatiin per gambar), di-crop rapat biar tinggi avatar seragam.
 * - Per slot: Ganti / Hapus. Reset semua.
 * Gambar cuma disimpan di IndexedDB browser ini, nggak pernah dikirim ke mana pun.
 */
export function createSkinPanel(root: HTMLElement, store: SkinStore, onChange: (role: RoleId, blob: Blob | null) => void) {
  const urls = new Map<RoleId, string>();
  let staged: Staged[] = [];
  root.className = 'skin-panel';
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Ganti avatar');

  const setUrl = (role: RoleId, blob: Blob | null) => {
    const old = urls.get(role);
    if (old) URL.revokeObjectURL(old);
    if (blob) urls.set(role, URL.createObjectURL(blob));
    else urls.delete(role);
  };
  const save = async (role: RoleId, blob: Blob) => {
    await store.set(role, blob);
    setUrl(role, blob);
    onChange(role, blob);
  };
  const clearStaged = () => {
    for (const s of staged) if (s.url) URL.revokeObjectURL(s.url);
    staged = [];
  };

  const runOne = async (s: Staged) => {
    try {
      s.result = await processSkin(s.file, s.cut);
      if (s.url) URL.revokeObjectURL(s.url);
      s.url = URL.createObjectURL(s.result.blob);
      s.error = null;
    } catch {
      s.error = 'Gambar nggak bisa dibuka';
    }
  };

  const importFiles = async (files: File[]) => {
    clearStaged();
    const used = new Set<RoleId>();
    const items: Staged[] = [];
    for (const file of files.slice(0, ROLES.length)) {
      const guess = guessRole(file.name, ROLES);
      const role = guess && !used.has(guess) ? guess : (ROLES.find((r) => !used.has(r)) ?? ROLES[0]);
      used.add(role);
      items.push({ file, role, cut: true, result: null, url: null, error: validateFile(file) });
    }
    staged = items;
    render();
    for (const s of staged) {
      if (s.error) continue;
      const first = await processSkin(s.file, 'auto').catch(() => null);
      if (!first) {
        s.error = 'Gambar nggak bisa dibuka';
        continue;
      }
      s.result = first;
      s.cut = first.cutout;
      s.url = URL.createObjectURL(first.blob);
      render();
    }
    render();
  };

  const stagingView = () => {
    const box = el('div', 'staging');
    box.append(el('h3', '', 'Cek dulu sebelum disimpan'));
    const dup = new Set(staged.map((s) => s.role)).size !== staged.length;
    for (const s of staged) {
      const row = el('div', 'stage-row');
      row.style.setProperty('--accent', ROLE_INFO[s.role].accent);
      const prev = el('div', 'prev checker');
      if (s.url) prev.style.backgroundImage = `url("${s.url}")`;
      else prev.textContent = s.error ? '⚠️' : '⏳';
      const info = el('div', 'stage-info');
      const name = el('small', 'fname', s.file.name);
      const sel = el('select');
      sel.setAttribute('aria-label', `Gambar ${s.file.name} buat siapa`);
      for (const r of ROLES) {
        const o = el('option', '', ROLE_INFO[r].name);
        o.value = r;
        o.selected = r === s.role;
        sel.append(o);
      }
      sel.addEventListener('change', () => {
        s.role = sel.value as RoleId;
        render();
      });
      const cut = el('label', 'cut');
      const cb = el('input');
      cb.type = 'checkbox';
      cb.checked = s.cut;
      cb.disabled = !s.result;
      cb.addEventListener('change', async () => {
        s.cut = cb.checked;
        await runOne(s);
        render();
      });
      cut.append(cb, ' Hapus latar');
      info.append(name, sel, cut);
      if (s.error) info.append(el('small', 'err', s.error));
      row.append(prev, info);
      box.append(row);
    }
    if (dup) box.append(el('small', 'err', 'Ada 2 gambar buat orang yang sama, yang terakhir yang dipakai.'));
    const rowBtn = el('div', 'row');
    const cancel = el('button', 'btn ghost', 'Batal');
    cancel.addEventListener('click', () => {
      clearStaged();
      render();
    });
    const ok = el('button', 'btn', 'Simpan semua');
    ok.disabled = !staged.some((s) => s.result) || staged.some((s) => !s.result && !s.error);
    ok.addEventListener('click', async () => {
      ok.disabled = true;
      for (const s of staged) if (s.result) await save(s.role, s.result.blob);
      clearStaged();
      render();
    });
    rowBtn.append(cancel, ok);
    box.append(rowBtn);
    return box;
  };

  const render = () => {
    root.innerHTML = '';
    const card = el('div', 'card');
    card.append(
      el('h2', '', 'Ganti avatar'),
      el(
        'p',
        'note',
        store.available
          ? 'Gambar cuma disimpan di browser ini, nggak diupload ke mana pun. Latar putih/polos dihapus otomatis & gambar di-crop biar tinggi avatar sama.'
          : 'Browser ini nggak bisa nyimpen gambar (mode privat?). Avatar tetap chibi original.',
      ),
    );
    const bulk = el('label', 'btn big', '📥 Impor banyak (pilih semua gambar sekaligus)');
    const bulkIn = el('input');
    bulkIn.type = 'file';
    bulkIn.multiple = true;
    bulkIn.accept = 'image/png,image/jpeg,image/webp';
    bulkIn.disabled = !store.available;
    bulkIn.addEventListener('change', () => void importFiles([...(bulkIn.files ?? [])]));
    bulk.append(bulkIn);
    card.append(bulk);
    if (staged.length) card.append(stagingView());

    const grid = el('div', 'slots');
    for (const role of ROLES) {
      const slot = el('div', 'slot');
      slot.style.setProperty('--accent', ROLE_INFO[role].accent);
      const url = urls.get(role);
      const prev = el('div', url ? 'prev checker' : 'prev');
      if (url) prev.style.backgroundImage = `url("${url}")`;
      else prev.textContent = ROLE_INFO[role].name[0];
      const pick = el('label', 'btn', url ? 'Ganti' : 'Pilih gambar');
      const input = el('input');
      input.type = 'file';
      input.accept = 'image/png,image/jpeg,image/webp';
      input.disabled = !store.available;
      pick.append(input);
      const err = el('small', 'err');
      input.addEventListener('change', async () => {
        const f = input.files?.[0];
        if (!f) return;
        const bad = validateFile(f);
        if (bad) {
          err.textContent = bad;
          return;
        }
        try {
          await save(role, (await processSkin(f, 'auto')).blob);
          render();
        } catch {
          err.textContent = 'Gambar nggak bisa dibuka';
        }
      });
      const del = el('button', 'btn ghost', 'Hapus');
      del.disabled = !url;
      del.addEventListener('click', async () => {
        await store.remove(role);
        setUrl(role, null);
        onChange(role, null);
        render();
      });
      slot.append(prev, el('b', '', ROLE_INFO[role].name), pick, del, err);
      grid.append(slot);
    }
    card.append(grid);
    const row = el('div', 'row');
    const reset = el('button', 'btn ghost', 'Reset semua');
    reset.addEventListener('click', async () => {
      await store.clear();
      for (const r of ROLES) {
        setUrl(r, null);
        onChange(r, null);
      }
      render();
    });
    const close = el('button', 'btn', 'Tutup');
    close.addEventListener('click', () => (root.hidden = true));
    row.append(reset, close);
    card.append(row);
    root.append(card);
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
