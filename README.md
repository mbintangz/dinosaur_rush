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

## Status
Sprint 0: setup repo. Tech stack game (Three.js / Babylon.js) ditentukan oleh Solution Architect.
