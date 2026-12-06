# Dinosaur Rush 🦖

Game runner 3D di browser: para dinosaurus lari sekuat tenaga menyelamatkan diri dari kepunahan.
Main satu tangan di HP, satu stage 1,5 sampai 3 menit, cocok buat anak 5 tahun sampai orang dewasa yang lagi di kendaraan umum.

**▶️ Main sekarang:** https://mbintangz.github.io/dinosaur_rush/
(paling enak di Chrome Android, posisi HP tegak. Di PC juga bisa pakai keyboard.)

<p align="center"><img src="docs/img/cara-main-01-peta-baru.jpg" alt="Peta stage: Tutorial, Stage 1, Stage 2 dan 3 terkunci" width="220"> <img src="docs/img/cara-main-05-lari.jpg" alt="Bronto lari dengan bar jurus penuh" width="220"> <img src="docs/img/cara-main-06-wave3.jpg" alt="Wave 3 dengan langit merah dan meteor" width="220"></p>

## Isi dokumentasi

| Buat siapa | Dokumen |
|---|---|
| Pemain (anak, orang tua, siapa aja) | [Panduan cara main](docs/CARA-MAIN.md) |
| Yang mau ikut ngoding | [Panduan kontribusi](CONTRIBUTING.md) |
| Yang mau mantau tim | [Panduan virtual office](docs/VIRTUAL-OFFICE.md) |
| Yang mau tau arah game-nya | [Dokumen desain v1](docs/superpowers/specs/2026-12-06-dinosaur-rush-design.md) |
| Yang mau tau detail sprint | Rencana [S1](docs/superpowers/plans/2026-12-06-sprint1-core-runner.md) · [S2](docs/superpowers/plans/2026-12-06-sprint2-dinos-attacks.md) · [S3](docs/superpowers/plans/2026-12-06-sprint3-waves-danger.md) · [S4](docs/superpowers/plans/2026-12-06-sprint4-stages-tutorial.md) · [S5](docs/superpowers/plans/2026-12-06-sprint5-missions-progress.md) · [S6](docs/superpowers/plans/2026-12-06-sprint6-assets-audio-perf.md) · [S7](docs/superpowers/plans/2026-12-06-sprint7-polish.md) |

## Status sekarang: v1 Phase 1 lengkap (Sprint 1–6 ✅) + polish Sprint 7

Yang **sudah bisa dimainkan** di link di atas (detail lengkapnya di [panduan cara main](docs/CARA-MAIN.md)):

| Sprint | Isi | Status |
|---|---|---|
| S1 | Lari otomatis 3 jalur, geser buat pindah jalur/lompat/nunduk, 3 nyawa, finish, jeda (tombol ⏸, P/Esc, otomatis saat pindah app) + hitung mundur 3-2-1 | ✅ |
| S2 | 3 dino: **Bronto, T-Rex, Stego**. Tap = serangan biasa, tahan = jurus spesial pakai bar jurus, tumpukan batu yang bisa dipecahin | ✅ |
| S3 | 3 wave per stage (makin rapat), efek bahaya di wave 3 (langit merah, meteor, getar), awan debu meteor yang ngejar, nyawa habis = ulang dari awal wave | ✅ |
| S4 | Peta stage, **tutorial 6 langkah** (nggak bisa kalah, dino nunggu sampai input benar), 3 stage bertema: Sungai & Padang Hijau (90 dtk), Danau Lumpur & Gurun (135 dtk), Rawa & Hutan (180 dtk), dino rekomendasi per stage | ✅ |
| S5 | Telur emas, 5 misi per stage (15 bintang), buka dino & stage pakai bintang, layar hasil, progres disimpan otomatis di HP (localStorage) | ✅ |
| S6 | Model 3D original (glTF di `public/assets/`), musik & efek suara original (disintesis Web Audio), tombol Musik/Suara, bisa dipasang ke layar utama (web manifest), kualitas grafis otomatis, budget ukuran JS | ✅ |
| S7 | Polish: geser pelan nggak lagi kebaca jurus spesial, layar **❓ Cara main** di peta & jeda, tombol **🎨 Grafis** (Auto/Tinggi/Rendah), **main offline** setelah sekali dibuka (service worker, `/office/` nggak di-cache) + toast "Versi baru siap" | ✅ |
| S7 | Model dino lebih detail (≤ 4.5k segitiga) | 🚧 |

Nanti dibungkus jadi app Android, iOS, dan PC (Phase 2).

## Jalanin di komputer sendiri (developer)

Butuh **Node.js 22+** (samain sama CI). `npm run assets:check` butuh Node 22.18+ (jalanin file `.ts` langsung), `npm run assets:build` butuh Chromium Playwright.

```bash
git clone https://github.com/mbintangz/dinosaur_rush.git
cd dinosaur_rush
npm ci
npm run dev          # buka link yang muncul, mis. http://localhost:5173
```

Mau dites di HP lewat Wi-Fi yang sama: `npm run dev -- --host`, lalu buka alamat "Network" yang muncul dari Chrome HP.

Service worker (main offline) **cuma aktif di build produksi**, jadi `npm run dev` selalu ngambil file terbaru. Mau ngetes offline/toast "Versi baru siap": `npm run build && npm run preview`, lalu matiin jaringan di DevTools.

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server dev dengan hot reload |
| `npm test` | Unit test logic (Vitest) |
| `npm run test:coverage` | Unit test + laporan coverage |
| `npm run lint` | ESLint |
| `npm run typecheck` | Cek tipe TypeScript (`tsc --noEmit`) |
| `npm run build` | Type-check (`tsc`) + build ke `dist/` |
| `npm run preview` | Sajikan hasil `dist/` buat ngecek versi build |
| `npm run ci` | Lint + typecheck + test + build sekaligus, sama kayak CI |
| `npm run assets:build` | Generate ulang model `.glb` di `public/assets/` dari builder di kode |
| `npm run assets:check` | Cek model `.glb` sesuai kontrak aset dan budget ukuran |
| `npm run size` | Cek ukuran JS hasil build, gagal kalau gzip > 400 KB (jalan juga di CI) |
| `npm run test:e2e` | Smoke test Playwright di emulasi HP Android (butuh `npm run build` dulu; sekali di awal `npx playwright install chromium`) |

### Parameter debug di URL

Bisa dipakai di lokal maupun di link Pages, contoh `https://mbintangz.github.io/dinosaur_rush/?len=100&fps=1`.

| Param | Fungsi |
|---|---|
| `?len=100` | Panjang stage dipendekin (default ikut stage: 900/1350/1800). Nggak berlaku di tutorial. Di bawah 60 nggak ada rintangan, enak buat ngetes layar Tamat |
| `?seed=42` | Susunan rintangan selalu sama, buat ngulang bug |
| `?fps=1` | Tampilkan FPS di pojok kanan bawah |
| `?stage=land` | Lewati peta & pilih dino, langsung main (`tutorial`, `land`, `dirt`, `forest`) |
| `?meter=100` | Mulai dengan bar jurus penuh (ngetes jurus spesial) |
| `?hearts=1` | Mulai dengan 1 nyawa (ngetes "Coba lagi dari Wave N") |
| `?start=600` | Mulai di jarak tertentu (misal langsung ke wave 3) |
| `?obs=0` | Tanpa rintangan (ngetes misi/unlock) |
| `?eggs=all` | Telur emas di semua tempat kosong (ngetes misi telur) |
| `?debug=1` | Pasang `window.drView` buat QA (cek kebocoran GPU) |

Progres disimpan di `localStorage` key `dr.save.v1`. Buat mulai dari nol, hapus key itu lewat DevTools atau buka di jendela Incognito.

## Tech stack & struktur

Vite 8 · TypeScript ~6.0 · Three.js 0.187 · Vitest · ESLint (typescript-eslint). Semua logic murni dan dites, rendering cuma "baca" state.

```
src/
  logic/    aturan game murni (tanpa Three.js/DOM): player, dinos, track, waves, chaser,
            stages, tutorial, missions, progress (save), game
  input/    sentuhan & keyboard -> Command ('left' | 'right' | 'jump' | 'duck' | 'ba' | 'sa')
  render/   Three.js: scene, dino, rintangan, tema per stage, telur, efek & bahaya
  ui/       HUD, peta stage, pilih dino, prompt tutorial, daftar misi, layar hasil, layar Cara main
  sw/       template service worker (main offline); daftar file disuntik pas build oleh tools/precache-plugin.ts
  audio/    musik & efek suara original, disintesis Web Audio dari data not (nggak ada file audio)
  main.ts   game loop (substep, auto-pause, event -> getar/overlay)
office/     halaman virtual office (/office/), terpisah dari kode game
scripts/    office-status.sh buat agent update status
public/     assets/*.glb (model 3D), icons/, manifest.webmanifest (pasang ke layar utama)
tests/      unit test (logic, gesture, audio, render, office)
e2e/        Playwright di emulasi Pixel 7: smoke + main offline
docs/       desain, rencana sprint, panduan
```

Angka tuning ada di data, bukan disebar di kode: gerak dasar di [`config.ts`](src/logic/config.ts), serangan di [`dinos.ts`](src/logic/dinos.ts), wave di [`waves.ts`](src/logic/waves.ts), stage di [`stages.ts`](src/logic/stages.ts), misi di [`missions.ts`](src/logic/missions.ts), syarat unlock di [`progress.ts`](src/logic/progress.ts).

## Virtual office

Pantau tim di https://mbintangz.github.io/dinosaur_rush/office/ (`?demo=1` buat data contoh). Studio isometrik 3D dengan 6 agent: status kerja/review/nunggu/idle, aktivitas idle, tap avatar buat disapa, ganti avatar (cuma disimpan di browser), tema siang/malam, status realtime lewat Firebase dengan cadangan GitHub.

- Cara baca dashboard, ganti avatar, dan setup Firebase: [docs/VIRTUAL-OFFICE.md](docs/VIRTUAL-OFFICE.md)
- Agent update status pakai `scripts/office-status.sh`, aturannya di [office/STATUS_PROTOCOL.md](office/STATUS_PROTOCOL.md)
- Kode di `office/` (halaman kedua di build Vite yang sama), relay di `.github/workflows/office-relay.yml`

## Branch & deploy (singkat)

- `development`: branch kerja, default. Semua perubahan masuk lewat Pull Request, CI (cek `ci-ok`) harus ijo.
- `production`: cuma buat rilis, masuk lewat PR dari `development`.
- Tiap push ke `development` otomatis dites lalu di-deploy ke GitHub Pages (link di atas). Kalau test gagal, nggak deploy.

Detailnya di [CONTRIBUTING.md](CONTRIBUTING.md).

## Lisensi

Belum ada lisensi open source (`UNLICENSED`). Kode, cerita, dan aset Dinosaur Rush milik pembuatnya. Repo ini publik supaya bisa dites, bukan berarti bebas dipakai ulang.
