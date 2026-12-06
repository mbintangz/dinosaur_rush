# Dinosaur Rush 🦖

Game runner 3D berbasis web: para dinosaurus berlari menyelamatkan diri dari kepunahan.
Dites lewat link di Chrome Android, nanti dibungkus ke Android/iOS/PC.

## Branch
- `development`: branch kerja harian (default). Semua perubahan masuk lewat Pull Request.
- `production`: hanya untuk rilis. Masuk lewat PR dari `development`.

## CI/CD
- **CI** (`.github/workflows/ci.yml`): jalan di setiap PR ke `development`/`production`.
  Kalau ada `package.json`, menjalankan `npm ci`, `npm run lint`, `npm test`, `npm run build` (yang tersedia saja).
- **Deploy** (`.github/workflows/deploy-pages.yml`): setiap push ke `development` di-deploy ke GitHub Pages
  supaya bisa langsung dites dari HP. Kalau ada script `build`, folder `dist/` yang dipublish; kalau tidak, isi repo apa adanya.

## Main lokal (developer)
```bash
npm ci
npm run dev      # buka link yang muncul
npm test         # unit test logic
npm run lint && npm run build
```
Param debug di URL: `?len=100` (stage pendek), `?seed=42` (track tetap), `?fps=1` (tampilkan FPS).

## Kontrol
- HP: geser kiri/kanan pindah jalur, geser atas lompat, geser bawah nunduk (tap/tahan disiapkan untuk serangan di Sprint 2).
- PC: panah / WASD, Spasi & Shift disiapkan untuk serangan.

## Struktur
- `src/logic/`: aturan game murni (tanpa Three.js/DOM), semua dites di `tests/logic/`.
- `src/input/`: sentuhan & keyboard jadi `Command`.
- `src/render/`: Three.js, cuma membaca state.
- `src/ui/`: HUD & overlay.

## Virtual office
Pantau tim di https://mbintangz.github.io/dinosaur_rush/office/ (kode di `office/`). Agent update status pakai `scripts/office-status.sh`, aturannya di [office/STATUS_PROTOCOL.md](office/STATUS_PROTOCOL.md).

## Status
Sprint 1: lari inti (Bronto placeholder, 3 jalur, lompat/nunduk, 3 nyawa, finish).
