# Dinosaur Rush 🦖

Game runner 3D di browser: para dinosaurus lari sekuat tenaga menyelamatkan diri dari kepunahan.
Main satu jempol di HP (nyetir bebas pakai joystick di layar), satu stage 1,5 sampai 3,5 menit, dirancang buat orang dewasa yang lagi di kendaraan umum. Anak-anak tetap boleh main, tapi sekarang lebih menantang.

**▶️ Main sekarang:** https://mbintangz.github.io/dinosaur_rush/
(paling enak di Chrome Android, posisi HP tegak. Di PC juga bisa pakai keyboard.)

<p align="center"><img src="docs/img/cara-main-01-peta-baru.jpg" alt="Peta stage: Tutorial, Stage 1, Stage 2 dan 3 terkunci" width="220"> <img src="docs/img/cara-main-05-lari.jpg" alt="Bronto lari di jalur berkelok, joystick di bawah jempol, tombol BA dan SA di kanan bawah, waktu di kanan atas" width="220"> <img src="docs/img/cara-main-06-wave3.jpg" alt="Wave 3 dengan langit merah, meteor, dan garis finish" width="220"></p>

## Isi dokumentasi

| Buat siapa | Dokumen |
|---|---|
| Pemain (anak, orang tua, siapa aja) | [Panduan cara main](docs/CARA-MAIN.md) |
| Yang mau ikut ngoding | [Panduan kontribusi](CONTRIBUTING.md) |
| Yang mau mantau tim | [Virtual office (repo terpisah)](https://github.com/mbintangz/virtual-office) |
| Yang mau tau arah game-nya | [Dokumen desain v1](docs/superpowers/specs/2026-12-06-dinosaur-rush-design.md) |
| Yang mau tau detail sprint | Rencana [S1](docs/superpowers/plans/2026-12-06-sprint1-core-runner.md) · [S2](docs/superpowers/plans/2026-12-06-sprint2-dinos-attacks.md) · [S3](docs/superpowers/plans/2026-12-06-sprint3-waves-danger.md) · [S4](docs/superpowers/plans/2026-12-06-sprint4-stages-tutorial.md) · [S5](docs/superpowers/plans/2026-12-06-sprint5-missions-progress.md) · [S6](docs/superpowers/plans/2026-12-06-sprint6-assets-audio-perf.md) · [S7](docs/superpowers/plans/2026-12-06-sprint7-polish.md) · [S8–S11](docs/superpowers/plans/2026-12-07-sprint8-11-roadmap.md) · [S12–S15](docs/superpowers/plans/2026-12-07-sprint12-15-roadmap.md) · [S12](docs/superpowers/plans/2026-12-07-sprint12-core-360.md) · [S13](docs/superpowers/plans/2026-12-07-sprint13-actions-content.md) · [S14](docs/superpowers/plans/2026-12-08-sprint14-anim-destruction.md) · [S15](docs/superpowers/plans/2026-12-08-sprint15-vfx-tuning.md) |

## Status sekarang: Sprint 1–13 ✅, Sprint 14–15 🚧

Yang **sudah bisa dimainkan** di link di atas (detail lengkapnya di [panduan cara main](docs/CARA-MAIN.md)):

| Sprint | Isi | Status |
|---|---|---|
| S1 | Fondasi: loop game, 3 nyawa, finish, jeda (tombol ⏸, P/Esc, otomatis saat pindah app) + hitung mundur 3-2-1. Kontrol 3 jalur di sprint ini sudah diganti gerak bebas (S12–S13) | ✅ |
| S2 | 3 dino: **Bronto, T-Rex, Stego**. Tiap dino punya BA (serangan dasar) dan SA (jurus spesial) lewat bar jurus, plus tumpukan batu yang bisa dipecahin | ✅ |
| S3 | 3 wave per stage (makin rapat), efek bahaya di wave 3 (langit merah, meteor, getar), nyawa habis = ulang dari awal wave. Awan meteor yang ngejar dihapus di S13 | ✅ |
| S4 | Peta stage, tutorial (dibikin ulang di S13), 3 stage bertema: Sungai & Padang Hijau, Danau Lumpur & Gurun, Rawa & Hutan, dino rekomendasi per stage | ✅ |
| S5 | Telur emas, 5 misi per stage (15 bintang), buka dino & stage pakai bintang, layar hasil, progres disimpan otomatis di HP (localStorage) | ✅ |
| S6 | Model 3D original (glTF di `public/assets/`), musik & efek suara original (disintesis Web Audio), tombol Musik/Suara, bisa dipasang ke layar utama (web manifest), kualitas grafis otomatis, budget ukuran JS | ✅ |
| S7 | Polish: layar **❓ Cara main** di peta & jeda, tombol **🎨 Grafis** (Auto/Tinggi/Rendah), **main offline** setelah sekali dibuka (service worker) + toast "Versi baru siap" | ✅ |
| S9–S10 | Tampilan baru "stylized realism": material procedural, model dino baru (detail lebih banyak), palet stage baru, suasana langit per wave (pagi cerah → sore emas → senja bahaya), VFX debu, percikan, partikel atmosfer | ✅ |
| S12 | **Gerak bebas 360**: joystick mengambang satu jempol, belok bebas di jalur rally yang berkelok dan berbatas, flick atas = lompat, flick bawah = sliding, rintangan 2D, **timer per stage**, wave final 1,5x lebih cepat, kamera tinggi ikut arah hadap | ✅ |
| S13 | **Aksi + konten**: tombol BA/SA di layar, serangan ngarah ke depan dino (T-Rex: Seruduk dan Kepala Raksasa), **set koin x2**, misi baru (**⏱️ Cepat** gantiin "pakai dino jagoan"), **tutorial baru**, luka lecet per nyawa + feedback kena (hit-stop, kedip, getar), danger wave 3, setting **🫨 Gerak minim** dan **🫲 Kidal**, chaser dan mode 3 jalur dihapus | ✅ |
| S14 | Animasi lari tiap dino (gait), nyawa tinggal 1 = perban + jalan pincang, batu pecah jadi bongkahan | 🚧 |
| S15 (+S11) | **VFX + tuning**: air beriak + percikan di rawa/lumpur, jejak kaki pasir/lumpur, koin loncat + terbang ke counter + ledakan x2, bayangan asli (Tinggi 1024 / Menengah 512 / Rendah bulatan), tangga penurunan kualitas darurat, `?stats=1`. S11 (tuning per device) digabung ke sini | ✅ |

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
| `?len=100` | Panjang stage dipendekin (default ikut stage: 900/1350/1800). Nggak berlaku di tutorial |
| `?seed=42` | Susunan rintangan dan telur selalu sama, buat ngulang bug |
| `?fps=1` | Tampilkan FPS di pojok layar |
| `?stage=land` | Lewati peta & pilih dino, langsung main (`tutorial`, `land`, `dirt`, `forest`) |
| `?meter=100` | Mulai dengan bar jurus penuh (ngetes SA) |
| `?obs=0` | Tanpa rintangan (ngetes misi/unlock, layar Tamat) |
| `?look=toon` | Ganti tampilan buat A/B: `real` (lengkap), `lite` (tanpa pola, lebih ringan), `toon` (gaya lama) |
| `?stats=1` | Overlay kecil: tingkat grafis (rung) · FPS · ms · draw call · ribu segitiga. Buat ngecek performa di HP |
| `?debug=1` | Pasang `window.drFree` (state game dan scene, read-only) buat QA dan skrip tes |

`?mode=lane` dari link lama diabaikan: game tetap kebuka di mode bebas.

Progres disimpan di `localStorage` key `dr.save.v1`. Buat mulai dari nol, hapus key itu lewat DevTools atau buka di jendela Incognito.

## Tech stack & struktur

Vite 8 · TypeScript ~6.0 · Three.js 0.187 · Vitest · ESLint (typescript-eslint). Semua logic murni dan dites, rendering cuma "baca" state.

```
src/
  logic/    aturan game murni (tanpa Three.js/DOM): dinos, waves, stages, missions,
            progress (save), common
    free/   mode bebas: peta rally, gerak pemain, rintangan 2D & tabrakan, serangan,
            telur & set x2, tutorial, hit-stop, loop game (freeGame)
  input/    analog.ts: joystick mengambang, flick lompat/sliding, tombol BA/SA, keyboard
  render/   Three.js: material, dino, rintangan, tema per stage, mood per wave, VFX, bahaya
    free/   scene mode bebas: kamera, jalur, rintangan instanced
  ui/       HUD, peta stage, pilih dino, prompt tutorial, daftar misi, layar hasil, layar Cara main
  sw/       template service worker (main offline); daftar file disuntik pas build oleh tools/precache-plugin.ts
  audio/    musik & efek suara original, disintesis Web Audio dari data not (nggak ada file audio)
  main.ts   pintu masuk (daftar service worker, nyalain freeMain)
  freeMain.ts  game loop mode bebas (substep, auto-pause, event -> getar/overlay)
public/     assets/*.glb (model 3D), icons/, manifest.webmanifest (pasang ke layar utama)
tests/      unit test (logic, input analog, audio, render)
e2e/        Playwright di emulasi Pixel 7: smoke + main offline
docs/       desain, rencana sprint, panduan
```

Angka tuning ada di data, bukan disebar di kode: gerak, lebar jalur, kepadatan wave, dan ukuran rintangan di [`free/config.ts`](src/logic/free/config.ts), serangan di [`dinos.ts`](src/logic/dinos.ts), stage dan batas waktu di [`stages.ts`](src/logic/stages.ts), misi di [`missions.ts`](src/logic/missions.ts), syarat unlock di [`progress.ts`](src/logic/progress.ts).

## Virtual office

Virtual office (dashboard status tim) udah pindah ke repo sendiri: **[mbintangz/virtual-office](https://github.com/mbintangz/virtual-office)**, halamannya https://mbintangz.github.io/virtual-office/. Alamat lama `/dinosaur_rush/office/` cuma redirect ke sana selama 30 hari. Script update status agent dan aturannya (`STATUS_PROTOCOL.md`) juga ada di repo itu.

## Branch & deploy (singkat)

- `development`: branch kerja, default. Semua perubahan masuk lewat Pull Request, CI (cek `ci-ok`) harus ijo.
- `production`: cuma buat rilis, masuk lewat PR dari `development`.
- Tiap push ke `development` otomatis dites lalu di-deploy ke GitHub Pages (link di atas). Kalau test gagal, nggak deploy.

Detailnya di [CONTRIBUTING.md](CONTRIBUTING.md).

## Lisensi

Belum ada lisensi open source (`UNLICENSED`). Kode, cerita, dan aset Dinosaur Rush milik pembuatnya. Repo ini publik supaya bisa dites, bukan berarti bebas dipakai ulang.
