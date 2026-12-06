# Dinosaur Rush 🦖

Game runner 3D berbasis web: para dinosaurus berlari menyelamatkan diri dari kepunahan.
Dites lewat link di Chrome Android, nanti dibungkus ke Android/iOS/PC.

## Branch
- `development`: branch kerja harian (default). Semua perubahan masuk lewat Pull Request.
- `production`: hanya untuk rilis. Masuk lewat PR dari `development`.

## CI/CD
- **CI** (`.github/workflows/ci.yml`): jalan di setiap PR ke `development`/`production` dan push ke `development`.
  1. `quality`: lint, typecheck, unit test + coverage (ringkasan di tab Summary), build.
  2. `e2e`: smoke test Playwright, build dibuka di emulasi Pixel 7, klik "Gas!", game harus jalan tanpa error/404.
  3. `ci-ok`: lolos cuma kalau dua job di atas lolos. **Ini cek yang dijadikan wajib di ruleset.**
- **Deploy** (`.github/workflows/deploy-pages.yml`): setiap push ke `development` di-lint, dites, di-build, lalu
  di-deploy ke GitHub Pages: https://mbintangz.github.io/dinosaur_rush/ . Kalau lint/test gagal, tidak deploy.
- **Dependabot** (`.github/dependabot.yml`): PR update dependency mingguan ke `development`.

Jalanin semua cek sebelum buka PR: `npm run ci` lalu `npm run test:e2e`.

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
