# Sprint 13: Aksi + Konten (Mode Bebas Jadi Default) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Status: DISETUJUI** (bagian dari roadmap S12–S15, tangbin "gas" 2026-12-07).

**Goal:** Mode bebas jadi game utuh: serangan per dino ngarah ke heading, set koin x2, misi + bintang + save, tutorial baru, luka per nyawa + feedback kena, wave 3 danger, setting "Kurangi goyang" + "Kidal". Abis itu mode bebas jadi default, dan mode lane + chaser dihapus.

**Architecture:** Semua aturan baru ada di `src/logic/free/` (pure). Render dan UI tinggal manggil event/state. Penghapusan lane dikerjain di task terakhir, setelah semua pengganti lulus tes.

**Tech Stack:** Vite 8, TypeScript ~6.0, Three.js 0.187, Vitest, Playwright.

**Spec:**
- `docs/superpowers/plans/2026-12-07-sprint12-15-roadmap.md` (keputusan 2, 6, 7, 11, 12)
- art book v0.3 §8–§9: `/mnt/project-files/art-direction/2026-12-07-art-bible-v0.3-lookdev-semua-aset.md`

## Global Constraints

- `src/logic/**` tetap pure dan deterministik.
- Save tetap `dr.save.v1` versi 1, dan save lama tetap kebaca:
  - Setting baru opsional.
  - Bintang lama dipertahankan.
- Satu jempol + tombol BA/SA. Patokan Poco F5. Target pemain dewasa di transport umum.
- Nggak ada gore. Luka murni visual: kecepatan dan hitbox nggak berubah.
- `materials.ts` milik Byakuya. Cuma boleh dipanggil API publiknya (`wounds`, `addWound`, `setWounds`, `clearWounds`), isinya nggak diubah.

## Keputusan Rukia (angka default, semua di config)

**Area serangan** (`AttackDef.area`, ganti `lanes`):

| Dino | BA | SA |
|---|---|---|
| Bronto | Dash: box depan 0–0.8, setengah lebar 1.0 | Guling 1.6 dtk: box depan 0–0.8, setengah lebar 1.2, kebal |
| T-Rex | **Seruduk**: box depan 0.5–5, setengah lebar 1.0, kontinu 0.35 dtk | **Kepala Raksasa**: 1.2 dtk, kebal, box depan 0–4.5, setengah lebar 2.2, kontinu, mecahin semua. Event `bigHead` buat render (kepala skala 2.2). |
| Stego | Dash (sama kayak Bronto) | Putar ekor 0.8 dtk: lingkaran radius 3 di sekeliling dino, kebal |

**Set koin:**
- 1 set = 5 telur dengan `set` yang sama.
- Kalau ke-5 telurnya keambil semua, set itu dihitung x2: `runStats.eggs` +5 bonus, keluar event `setComplete {set, x, z}`.

**Misi (5 slot, bentuk save tetap):**
- finish
- eggs, target naik karena ada x2: land 70, dirt 100, forest 130
- rocks (10 / 15 / 12)
- noHit
- slot 5 jadi **cepat**: tamat dengan sisa waktu ≥ 20 / 25 / 30 dtk. Gantiin `useDino`. Dino rekomendasi tetap ditandai di layar pilih dino.
- Bintang lama di slot 5 dibiarkan, nggak di-reset.

**Tutorial bebas:**
- Step berurutan:
  1. `steer` (block di tengah)
  2. `jump` (log selebar jalur)
  3. `slide` (dahan selebar jalur)
  4. `ba` (deretan batu selebar jalur)
  5. `sa` (tembok block selebar jalur, meter diisi 100)
  6. `coins` (1 set di tengah)
- Waktu jadi ×0.25 pas rintangan tinggal 12 u.
- Lewat baris tanpa nabrak = lulus.
- Nabrak = mundur ke z step − 14, prompt muncul lagi. Nyawa nggak berkurang.
- Selesai → `tutorialDone = true`.

**Feedback kena:**
- hit-stop 60 ms (render + logika ditahan)
- flash 80 ms
- 6 partikel
- trauma kamera 0.35
- getar 80 ms

**Luka:**
- Tiap kena: `addWound` di titik tabrak (koordinat lokal badan).
- Nyawa 2 = 1 lecet, nyawa 1 = 2 lecet.
- Perban + pincang masuk S14.
- Reset pas retry dan pas stage baru.

**Setting:**
- `reduceMotion` (default false): trauma × 0.4 (maks 0.6), getar off.
- `leftHanded` (default false): tombol BA/SA pindah ke kiri bawah, `BUTTON_ZONE` dicerminkan.

**Wave 3 danger:**
- Port `danger.ts` ke scene bebas: langit merah, meteor, vignette, shake.
- Chaser tetap nggak ada.

## Review Focus

1. **Save lama dengan `useDino` = true:** setelah load, bintangnya tetap kehitung dan unlock nggak turun. (Task 2.)
2. **Set koin di 2 sisi rintangan:** set yang nggak mungkin diambil semua nggak boleh di-generate. Semua telur 1 set ada di satu baris lurus yang bebas rintangan. (Task 2.)
3. **SA ditekan pas meter penuh di tengah hit-stop:** aksi di-buffer dan dijalankan setelah hit-stop. Nggak boleh hilang. (Task 4.)
4. **Mode kidal + jempol kiri di tepi:** titik asal joystick nggak boleh masuk zona tombol yang dicerminkan. (Task 4.)
5. **URL lama `?mode=lane` atau `?stage=tutorial`:** game tetap kebuka di mode bebas, nggak error. (Task 5.)

---

### Task 1: Area serangan per dino

**Files:**
- Modify: `src/logic/dinos.ts`, `src/logic/free/freeGame.ts`
- Test: `tests/logic/free/attacks.test.ts`

**Interfaces:**
- Produces:
  - `type AttackArea = { kind: 'box'; halfWidth: number } | { kind: 'circle'; radius: number }`
  - `AttackDef.area: AttackArea` (nilai sesuai tabel)
  - `inAttackArea(p: FreePlayer, o: FreeObstacle, def: AttackDef): boolean` (export dari `freeGame.ts`)
  - event baru `bigHead { t }` waktu SA T-Rex mulai
  - `DINOS.trex.baName = 'Seruduk'`, `DINOS.trex.saName = 'Kepala Raksasa'`

- [ ] **Step 1: Tulis tes yang gagal**
  - SA T-Rex mecahin block di depan pada 4 u, offset samping 2.5 u. BA T-Rex nggak mecahin block itu.
  - SA Stego mecahin rock di belakang 2 u dan di samping 2.5 u.
  - Dash nggak mecahin rock di samping 1.5 u.
  - SA T-Rex keluarin `bigHead` 1×, dan kebal selama 1.2 dtk.
  - Heading 90° → box ikut muter (rock di +x kena, rock di +z nggak).
- [ ] **Step 2:** `npx vitest run tests/logic/free/attacks.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implementasi. Buang cabang `lanes` di mode bebas. `lanes` cuma dibiarkan sampai Task 5 buat mode lane.
- [ ] **Step 4:** `npx vitest run`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(free): area serangan per dino + T-Rex kepala raksasa`.

### Task 2: Set koin x2, misi, save

**Files:**
- Modify:
  - `src/logic/free/field.ts`
  - `src/logic/free/freeGame.ts`
  - `src/logic/missions.ts`
  - `src/logic/progress.ts`
  - `src/logic/stages.ts` (target misi)
- Test: `tests/logic/free/coins.test.ts`, `tests/logic/missions.test.ts`, `tests/logic/progress.test.ts`

**Interfaces:**
- Produces:
  - event `setComplete { set, x, z }`
  - `RunStats.eggs` sudah termasuk bonus
  - `RunStats.sets: number` (jumlah set lengkap)
  - `RunResult` + `timeLeft: number`
  - `MissionKind` + `'fast'` (`target` = detik sisa)
  - `MISSIONS` sesuai tabel
  - `Settings` + `reduceMotion?: boolean`, `leftHanded?: boolean`
  - `freeResult(s: FreeGame): RunResult`

- [ ] **Step 1: Tulis tes yang gagal**
  - Ambil 5/5 telur 1 set → eggs 10, `setComplete` 1×.
  - Ambil 4/5 → eggs 4, tanpa event.
  - Generator, seed 1..30: semua telur 1 set ada di satu garis lurus yang bebas rintangan (dicek circle vs box pakai radius pemain).
  - `fast` lulus kalau `timeLeft` ≥ target, dan harus `finished`.
  - Save lama `{ stars.land: [t,t,t,t,t] }` → `totalStars` tetap 5.
  - Setting baru default false. Parse aman kalau nilainya bukan boolean.
- [ ] **Step 2:** Tes FAIL.
- [ ] **Step 3:** Implementasi. `useDino` dihapus dari `MissionKind`. Bintang lama di slot index 4 nggak diubah.
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(free): set koin x2 + misi cepat + setting baru`.

### Task 3: Tutorial mode bebas

**Files:**
- Create: `src/logic/free/tutorial.ts`
- Modify: `src/logic/free/freeGame.ts`
- Test: `tests/logic/free/tutorial.test.ts`

**Interfaces:**
- Produces:
  - `FREE_TUTORIAL_STEPS` (6 step: `id`, `prompt`, isi baris)
  - `createFreeTutorial(dino): FreeGame` (stage `'tutorial'`)
  - `FreeGame.tutorial: { step; prompted; done } | null`
  - event `tutorialPrompt { step }`, `tutorialStepDone { step }`, `tutorialDone`
  - Prompt (bahasa santai):
    - "Geser jempol kiri/kanan buat belok!"
    - "Flick ke atas buat lompat!"
    - "Flick ke bawah buat sliding!"
    - "Pencet BA buat pecahin batu!"
    - "Meter penuh! Pencet SA!"
    - "Ambil 5 telur sekaligus = x2!"

- [ ] **Step 1: Tulis tes yang gagal**
  - Bot sempurna lulus 6 step berurutan, lalu `tutorialDone`.
  - Nabrak di step `jump` → z balik ke stepZ − 14, nyawa tetap 3, prompt muncul lagi.
  - `timeScale` 0.25 cuma aktif dalam jarak 12 u.
  - Nggak ada timer kalah di tutorial.
- [ ] **Step 2:** FAIL. **Step 3:** Implementasi. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(free): tutorial mode bebas`.

### Task 4: Render + UI

**Files:**
- Modify:
  - `src/freeMain.ts`
  - `src/render/free/freeScene.ts`
  - `src/render/danger.ts` (kalau perlu parameter)
  - `src/ui/hud.ts`
  - `src/ui/select.ts`
  - `src/input/analog.ts`
- Test: `tests/input/analog.test.ts` (kidal), `e2e/free.spec.ts`

**Interfaces:**
- Consumes: Task 1–3, `addWound`/`setWounds`/`clearWounds` dari `materials.ts`.
- Produces:
  - Kepala T-Rex skala 2.2 (bone) selama `bigHead`, ease in/out 0.15 dtk.
  - Luka dipasang ke skin badan (`wounds: true`).
  - hit-stop 60 ms + flash + 6 partikel + trauma.
  - Danger wave 3.
  - HUD: pop "x2!" pas `setComplete`, progres misi live, prompt tutorial.
  - Panel setting dapat 2 toggle baru.
  - Kartu tutorial balik lagi di layar pilih stage.
  - `createAnalogTracker(view, { leftHanded })` mencerminkan `BUTTON_ZONE`.
  - Hasil run ditulis ke save lewat `applyResult(freeResult(s))`.

- [ ] **Step 1: Tulis tes yang gagal**
  - analog kidal: `down` di kiri bawah (zona tombol kidal) → analog nggak aktif.
  - e2e: tutorial → prompt pertama keliatan.
  - e2e: selesai stage `len=100` → bintang tersimpan di `localStorage dr.save.v1`.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementasi. Aksi yang datang selama hit-stop disimpan dulu, lalu dijalankan sesudah hit-stop.
- [ ] **Step 4:** `npm run lint && npx vitest run && npm run build && npm run size`, plus e2e semua ijo. Ukur draw call high ≤ 80.
- [ ] **Step 5:** Commit `feat(free): render serangan, luka, danger, HUD koin/misi, setting`. Byakuya review visual sebelum merge (screenshot kepala T-Rex, luka, danger, x2).

### Task 5: Mode bebas jadi default, hapus lane + chaser

**Files:**
- Modify: `src/main.ts` (langsung import `freeMain`), `e2e/smoke.spec.ts`, `e2e/offline.spec.ts`
- Delete:
  - `src/laneMain.ts`
  - `src/logic/game.ts` lane bits (pindahin `countdownValue`, `strikesNow`, `RunStats`, `Status` ke `src/logic/free/` atau `src/logic/common.ts`)
  - `src/logic/track.ts` (simpen `ObstacleKind`, `pickKind`)
  - `src/logic/chaser.ts`
  - `src/logic/tutorial.ts` (lane)
  - `src/input/gestures.ts`
  - `src/render/dust.ts` (chaser)
  - lane bits di `src/render/scene.ts` (atau hapus file kalau udah nggak dipakai)
  - Tes lane terkait.
- Test: `tests/smoke.test.ts`, e2e smoke.

- [ ] **Step 1:** e2e smoke diubah ke alur mode bebas, tanpa `?mode=`. Jalanin. Expected: FAIL.
- [ ] **Step 2:** Hapus kode lane/chaser. `?mode=lane` diabaikan (tetap mode bebas).
- [ ] **Step 3:** `grep -rn "laneX\|chaser\|Lane\b" src tests`. Expected: kosong, kecuali komentar riwayat.
- [ ] **Step 4:** Semua cek ijo. Ukuran JS gzip nggak boleh naik dibanding sebelum S13.
- [ ] **Step 5:** Commit `refactor: mode bebas jadi default, hapus mode lane + chaser`. Kabarin Inoue buat update `docs/CARA-MAIN.md` + README.
