# Dinosaur Rush 🦖

Game runner 3D di browser: para dinosaurus lari sekuat tenaga menyelamatkan diri dari kepunahan.
Main satu tangan di HP, sekali main sekitar 1,5 menit, cocok buat anak 5 tahun sampai orang dewasa yang lagi di kendaraan umum.

**▶️ Main sekarang:** https://mbintangz.github.io/dinosaur_rush/
(paling enak di Chrome Android, posisi HP tegak. Di PC juga bisa pakai keyboard.)

<p align="center"><img src="docs/img/cara-main-02-lari.jpg" alt="Bronto lari di jalur tengah, ada gapura daun, batang kayu, dan batu di depan" width="260"></p>

## Isi dokumentasi

| Buat siapa | Dokumen |
|---|---|
| Pemain (anak, orang tua, siapa aja) | [Panduan cara main](docs/CARA-MAIN.md) |
| Yang mau ikut ngoding | [Panduan kontribusi](CONTRIBUTING.md) |
| Yang mau tau arah game-nya | [Dokumen desain v1](docs/superpowers/specs/2026-12-06-dinosaur-rush-design.md) |
| Yang mau tau detail sprint | [Rencana Sprint 1](docs/superpowers/plans/2026-12-06-sprint1-core-runner.md) · [Rencana Sprint 2](docs/superpowers/plans/2026-12-06-sprint2-dinos-attacks.md) |

## Status sekarang: Sprint 1 (lari inti) ✅

Yang **sudah bisa dimainkan** di link di atas:
- Bronto (versi placeholder) lari otomatis di **3 jalur**.
- Geser buat pindah jalur, lompat, dan nunduk. Di PC pakai panah atau WASD.
- 3 jenis rintangan: **batu** (harus pindah jalur), **batang kayu** (lompati), **gapura daun** (nunduk).
- **3 nyawa**. Nabrak = nyawa kurang 1, dino kesandung, melambat, dan kebal sebentar. HP bergetar kalau didukung.
- **Garis finish** kotak-kotak di ujung stage (sekitar 90 detik).
- Jeda: tombol ⏸, tombol P/Esc di PC, dan otomatis jeda kalau pindah app atau layar mati. Lanjut selalu lewat hitung mundur 3-2-1.

Yang **masih rencana** (belum ada di game, jangan dicari dulu ya):

| Sprint | Isi |
|---|---|
| S2 | Bronto, T-Rex, Stego dengan serangan sendiri-sendiri. Tap = Basic Attack, tahan = Special Attack, meter energi, rintangan yang bisa dihancurkan |
| S3 | 3 wave per stage (rintangan x1, x2, x3), efek *danger* di wave 3, awan debu meteor yang mengejar, ulang dari awal wave kalau nyawa habis |
| S4 | Tutorial + 3 stage bertema: Land (sungai, padang hijau), Dirt (danau lumpur, gurun), Forest (rawa, hutan) |
| S5 | Misi, bintang, telur emas, buka dino & stage baru, simpan progres di HP, peta stage |
| S6 | Model 3D, musik, dan efek suara original + optimasi performa |

Nanti dibungkus jadi app Android, iOS, dan PC (Phase 2).

## Jalanin di komputer sendiri (developer)

Butuh **Node.js 22+** (samain sama CI).

```bash
git clone https://github.com/mbintangz/dinosaur_rush.git
cd dinosaur_rush
npm ci
npm run dev          # buka link yang muncul, mis. http://localhost:5173
```

Mau dites di HP lewat Wi-Fi yang sama: `npm run dev -- --host`, lalu buka alamat "Network" yang muncul dari Chrome HP.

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
| `npm run test:e2e` | Smoke test Playwright di emulasi HP Android (butuh `npm run build` dulu; sekali di awal `npx playwright install chromium`) |

### Parameter debug di URL

Bisa dipakai di lokal maupun di link Pages, contoh `https://mbintangz.github.io/dinosaur_rush/?len=100&fps=1`.

| Param | Fungsi |
|---|---|
| `?len=100` | Panjang stage dipendekin (default 900 ≈ 90 detik). Di bawah 60 nggak ada rintangan, enak buat ngetes layar Tamat |
| `?seed=42` | Susunan rintangan selalu sama, buat ngulang bug |
| `?fps=1` | Tampilkan FPS di pojok kanan bawah |

## Tech stack & struktur

Vite 8 · TypeScript ~6.0 · Three.js 0.187 · Vitest · ESLint (typescript-eslint). Semua logic murni dan dites, rendering cuma "baca" state.

```
src/
  logic/    aturan game murni: player, track, tabrakan, nyawa, finish (tanpa Three.js/DOM)
  input/    sentuhan & keyboard -> Command ('left' | 'right' | 'jump' | 'duck' | 'ba' | 'sa')
  render/   Three.js: scene, dino, rintangan, material toon
  ui/       HUD (nyawa, progres, tombol jeda, hitung mundur) & overlay
  main.ts   game loop (substep, auto-pause, event -> getar/overlay)
office/     halaman virtual office (/office/), terpisah dari kode game
scripts/    office-status.sh buat agent update status
tests/      unit test (logic + gesture)
docs/       desain, rencana sprint, panduan
```

Angka tuning (kecepatan, durasi lompat/nunduk, nyawa, panjang stage) ada di [`src/logic/config.ts`](src/logic/config.ts).

## Virtual office

Pantau tim di https://mbintangz.github.io/dinosaur_rush/office/ (kode di `office/`, ikut di-build sebagai halaman kedua Vite). Agent update status pakai `scripts/office-status.sh`, aturannya di [office/STATUS_PROTOCOL.md](office/STATUS_PROTOCOL.md).

## Branch & deploy (singkat)

- `development`: branch kerja, default. Semua perubahan masuk lewat Pull Request, CI (cek `ci-ok`) harus ijo.
- `production`: cuma buat rilis, masuk lewat PR dari `development`.
- Tiap push ke `development` otomatis dites lalu di-deploy ke GitHub Pages (link di atas). Kalau test gagal, nggak deploy.

Detailnya di [CONTRIBUTING.md](CONTRIBUTING.md).

## Lisensi

Belum ada lisensi open source (`UNLICENSED`). Kode, cerita, dan aset Dinosaur Rush milik pembuatnya. Repo ini publik supaya bisa dites, bukan berarti bebas dipakai ulang.
