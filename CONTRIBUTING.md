# Panduan Kontribusi

Makasih udah mau bantu Dinosaur Rush! Ini aturan main singkat biar kerjaan rapi dan link tes nggak rusak.

## TL;DR

1. Bikin branch dari `development`.
2. Kerjain, pastiin `npm run lint && npm test && npm run build` lolos di lokal.
3. Buka Pull Request ke **`development`**. CI harus ijo.
4. Setelah di-merge, versi baru otomatis tayang di https://mbintangz.github.io/dinosaur_rush/ dalam beberapa menit.
5. `production` cuma disentuh waktu rilis.

## Branch

| Branch | Isinya | Cara masuk |
|---|---|---|
| `development` | Kerjaan harian, branch default. Selalu harus bisa dimainkan | PR dari branch kerja |
| `production` | Versi rilis | PR dari `development` saat rilis. Dilindungi ruleset: wajib PR, nggak bisa dihapus, nggak bisa force push |
| branch kerja | Satu fitur / fix / dokumen | Dibuat dari `development` |

Nama branch kerja yang disarankan: `feat/...`, `fix/...`, `docs/...`, `chore/...` (contoh `feat/trex-ba`). Branch dari sesi Claude formatnya `claude/...`, itu juga oke.

Jangan push langsung ke `development` atau `production`.

## Alur Pull Request

1. **Update dulu:** `git fetch origin && git switch -c feat/nama-fitur origin/development`.
2. **Commit kecil dan jelas** pakai gaya [Conventional Commits](https://www.conventionalcommits.org/) yang udah dipakai di repo ini:
   - `feat(logic): seeded fair track generator`
   - `fix: pause button, auto-pause on blur/pagehide`
   - `docs: ...`, `test: ...`, `chore: ...`
3. **Cek lokal** sebelum push:
   ```bash
   npm run ci          # lint + typecheck + test + build
   npm run test:e2e    # smoke test di emulasi HP (sekali di awal: npx playwright install chromium)
   ```
4. **Buka PR ke `development`.** Di deskripsi tulis:
   - apa yang berubah dan kenapa,
   - cara ngetes manual (misal "buka `?len=100&seed=7`, geser kiri 2x"),
   - screenshot / rekaman kalau ada perubahan tampilan,
   - bagian dari rencana sprint mana (link ke `docs/superpowers/plans/...`).
5. **CI ijo + review**, baru merge. Kalau CI merah, perbaiki di branch yang sama, jangan bikin PR baru.

## CI/CD

| Workflow | Kapan jalan | Ngapain |
|---|---|---|
| [`ci.yml`](.github/workflows/ci.yml) | Tiap PR ke `development` / `production`, tiap push ke `development` (bisa juga manual) | Job `quality`: lint, typecheck, unit test + coverage (ringkasan di tab Summary), build, budget ukuran JS (`npm run size`, gzip ≤ 400 KB). Job `e2e`: Playwright buka build di emulasi Pixel 7, masuk lewat peta stage → pilih dino → "Gas!", plus cek prompt pertama tutorial muncul. Gagal kalau ada error JS atau file 404. Job `ci-ok`: ijo cuma kalau dua job itu ijo |
| [`deploy-pages.yml`](.github/workflows/deploy-pages.yml) | Tiap push ke `development` (termasuk merge PR). Juga dry run di PR yang ngubah workflow ini / `package*.json` / `vite.config.ts` | Lint + test + build, lalu publish `dist/` ke GitHub Pages. Test gagal = nggak deploy. Dry run PR cuma build + upload, nggak deploy |
| [`healthcheck.yml`](.github/workflows/healthcheck.yml) | Tiap hari 08:17 WIB (bisa manual) | Cek link tes game hidup. Gagal = email ke owner. Virtual Office + aturan Firebase dicek di repo [`virtual-office`](https://github.com/mbintangz/virtual-office) |
| [`dependabot.yml`](.github/dependabot.yml) | Mingguan (npm), bulanan (actions, digabung 1 PR) | Buka PR update dependency ke `development`. `@types/node` major dan TypeScript 7 di-skip dulu |

Catatan penting:
- Cek yang dipasang wajib di ruleset cukup **`ci-ok`**. Kalau nambah job baru di CI, masukin ke `needs` job `ci-ok`, jangan ubah ruleset.
- Link tes publik mengikuti **`development`**, bukan `production`. Jadi apa pun yang di-merge ke `development` langsung bisa dimainkan orang. Itu sebabnya `development` harus selalu dalam kondisi bisa dimainkan.
- Belum ada deploy khusus buat `production`. Rilis ke app store / Steam masuk Phase 2.
- `vite.config.ts` pakai `base: './'` supaya build jalan di sub-path `/dinosaur_rush/`. Jangan diganti ke `/`.

## Rilis ke `production`

1. Pastiin `development` udah lolos QA (catatan QA disimpan di file temuan QA per sprint).
2. Buka PR `development` → `production` dengan judul `release: Sprint N` dan ringkasan isi rilis.
3. CI ijo, approve, merge.

## Aturan kode

- **`src/logic/` harus murni.** Nggak boleh import `three`, nggak boleh pakai `window` atau `document`. ESLint bakal nolak kalau dilanggar. Semua aturan game (gerak, tabrakan, nyawa, finish, timer) ada di sini (`src/logic/free/` buat mode bebas) dan **wajib ada unit test-nya** di `tests/logic/`.
- **Render cuma baca state.** `src/render/` dan `src/ui/` nggak boleh ngubah state game (`FreeGame`).
- **Input jadi aksi.** Joystick mengambang, flick lompat/sliding, dan keyboard diterjemahkan jadi `ax` + `FreeAction` ('jump' | 'slide' | 'ba' | 'sa') di `src/input/analog.ts`. Bagian logikanya (`createAnalogTracker`) murni dan dites di `tests/input/analog.test.ts`, sisanya (tombol BA/SA, event DOM) ada di file yang sama.
- **Angka tuning** (kecepatan, lebar jalur, kepadatan wave, ukuran rintangan, dll.) taruh di `src/logic/free/config.ts` (mode bebas) dan `src/logic/config.ts` (nyawa, lompat, hitung mundur), jangan disebar sebagai angka ajaib.
- **Fitur baru pakai TDD:** tulis test yang gagal dulu, baru implementasi.
- Pakai TypeScript strict. Jangan `any` kalau bisa dihindari.

## Prinsip desain yang wajib dijaga

Ini dari [dokumen desain v1](docs/superpowers/specs/2026-12-06-dinosaur-rush-design.md). PR yang melanggar bakal diminta revisi:
- Bisa dimainkan **satu jempol** (joystick + 2 tombol di layar, ada mode kidal), dan ada opsi **Gerak minim** buat yang peka goyangan layar. Target pemain sekarang orang dewasa di kendaraan umum, anak-anak bukan fokus utama lagi.
- **Bisa dipahami tanpa suara** (pakai visual + getaran).
- **Nggak ada darah / kekerasan realistis.** Yang bisa diserang cuma benda, bukan makhluk hidup.
- **Original.** Game lain cuma referensi genre, jangan meniru tampilan, aset, atau karakternya.
- Target **60 fps** di Android kelas menengah, minimal 30 fps. Cek pakai `?fps=1`.
- Aset harus bisa diganti tanpa ubah kode: model 3D = file `.glb` di `public/assets/` dengan nama sesuai kontrak (`src/render/assetContract.ts`), cek pakai `npm run assets:check`. Kalau file model hilang/rusak, game balik ke model bawaan dari kode. Musik & SFX sekarang disintesis dari data not di `src/audio/`, jadi lagu baru = data baru, bukan file audio.

## Dokumentasi

- Fitur yang mengubah cara main → update [`docs/CARA-MAIN.md`](docs/CARA-MAIN.md) di PR yang sama.
- Perintah, struktur, atau param debug berubah → update [`README.md`](README.md).
- Desain dan rencana sprint ada di `docs/superpowers/specs/` dan `docs/superpowers/plans/`. Fitur yang belum jadi ditandai 🚧 di panduan pemain.

## Tim (virtual office)

Proyek ini dikerjakan bareng tim agent, masing-masing pegang satu peran:

| Nama | Peran |
|---|---|
| Aizen | Scrum Master: sprint, backlog, laporan |
| Rukia | Solution Architect: desain, tech stack, requirement (satu-satunya yang nanya requirement ke owner) |
| Ichigo | Game Developer |
| Urahara | QA: functional & technical test, bug hunting |
| Ulqiorra | DevOps: CI/CD, branch, deploy |
| Inoue | Tech Writer: dokumentasi |

Tiap permintaan dari owner jadi satu sprint, dan requirement-nya dirinci dulu lewat Rukia sebelum dikerjakan.
