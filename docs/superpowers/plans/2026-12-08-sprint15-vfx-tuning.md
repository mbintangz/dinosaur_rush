# Sprint 15: VFX + Tuning Poco F5 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tampilan final update 360: air bereaksi saat diinjak, jejak pasir/lumpur, VFX koin (spark, terbang ke counter, x2), bayangan asli per tier, dan rem darurat auto-tier biar ≥ 50 fps di Poco F5 (tier high/mid).

**Architecture:** Semua efek baru masuk lewat jalur yang sudah ada: pool `vfx.ts` (1 draw call), shader `water.ts` (riak = uniform, 0 draw call), dan `TierSpec` di `quality.ts`. Logika yang bisa dites (antrian riak, trail map, lintasan koin, tangga degradasi) dibuat pure di `src/logic/free/` atau file `*Sim.ts`, render cuma membaca hasilnya.

**Tech Stack:** Vite 8, TypeScript ~6.0, Three.js 0.187, Vitest, Playwright (smoke e2e SwiftShader).

**Spec:** `docs/superpowers/plans/2026-12-07-sprint12-15-roadmap.md` (baris S15) + art book v0.3 `/mnt/project-files/art-direction/2026-12-07-art-bible-v0.3-lookdev-semua-aset.md` §3 (shadow), §5 (biaya + rem darurat), §7 (air).

## Global Constraints

- Budget: ≥ 50 fps di Poco F5 tier high/mid; draw call ≤ 80 di high (art book v0.1).
- Tidak ada draw call baru untuk partikel: semua tetes/busa/spark masuk pool `vfx.ts` (cap 128/96/32).
- Software renderer (SwiftShader/llvmpipe): tetap tier low + look 'lite', shadow map OFF, trail map OFF (CI e2e harus tetap lolos).
- `reduceMotion`: VFX tetap jalan, tapi koin terbang ≤ 0.3 s dan tanpa flash layar penuh.
- Tidak ada aset pihak ketiga. Semua bentuk partikel tetap prosedural di shader.
- `materials.ts`, `ambient.ts`, `water.ts` shader = milik Byakuya. Ichigo boleh memanggil API-nya, ubah shader cuma lewat Byakuya.
- Visual review Byakuya wajib sebelum merge tiap PR (Rukia merge).
- Sebut "art book", bukan "art bible", di PR dan komentar.

## Review Focus

1. **Strip air di luar layar / jauh:** riak dari langkah di strip yang lagi di-recycle nggak boleh muncul di strip lain. Tes: riak di-drop kalau titiknya di luar strip aktif.
2. **Banyak koin diambil beruntun (set 5 dalam < 1 s):** maks 6 koin terbang barengan, sisanya langsung nambah counter. Counter akhir harus sama dengan `runStats.eggs`.
3. **Pause / retry wave di tengah efek:** koin terbang, riak, dan trail harus di-clear saat retry/restart; nggak boleh ada counter dobel.
4. **HP panas, fps turun pelan-pelan:** tangga degradasi cuma turun, satu anak tangga per 3 s, nggak pernah naik sendiri (biar nggak kedip-kedip kualitas).
5. **Ganti tier di tengah run (setting Grafis atau auto):** shadow map dibuang/dibuat ulang tanpa leak (`renderer.info.memory.textures` balik ke angka awal).

---

### Task 0: 4 mismatch dokumen Inoue (PR kecil, sudah jalan)

Ichigo jalankan duluan sebagai PR terpisah: BLURB `select.ts`, kartu stage tampilkan `timeLimit` (2:00 / 2:45 / 3:30), tombol keyboard **S** = slide, daftar misi di layar pause. Update `e2e/smoke.spec.ts` kalau layar awal berubah. Tidak butuh plan lebih rinci.

### Task 1: Air bereaksi saat diinjak (art book §7)

**Files:**
- Create: `src/render/free/splash.ts` (pure: aturan splash per kontak)
- Modify: `src/render/decor.ts` (strip river/swamp pakai `createWaterMaterial`), `src/render/free/freeScene.ts` (kontak kaki → riak + splash), `src/render/vfx.ts` (method `splash`)
- Test: `tests/render/splash.test.ts`

**Interfaces:**
- Consumes: `addRipple`, `createRipples`, `rippleSlots`, `updateWater`, `createWaterMaterial` dari `water.ts`; `g.contacts: Contact[]` dari `gait.ts`; `groundAt` dari `vfxSim.ts`.
- Produces:
  - `splashFor(ground: Ground, tier: Tier, o: { weight: number; landing: boolean; dash: boolean }): { drops: number; foam: number; ripple: number }` (ripple = kekuatan, 0 = tanpa riak)
  - `Vfx.splash(x: number, y: number, z: number, ground: Ground, drops: number, foam: number): void`
  - `toView(x: number, z: number, playerZ: number): { x: number; z: number }` (konversi koordinat peta → koordinat scene, sama dengan yang dipakai `eggAt`)

- [ ] **Step 1: Tes gagal** `splash.test.ts`:
  - `splashFor('river','high',{weight:1,landing:false,dash:false})` → `{drops:10, foam:2, ripple:1}`; mid → `{6,1,1}`; low → `{3,0,0}` (low tanpa riak, sesuai `rippleSlots('low') === 0`).
  - Bronto `weight 1.4` → `ripple 1.4`, drops `round(10*1.4) = 14`.
  - `landing:true` → drops ×2 dan ripple 2.
  - `ground === 'ground'` atau `'bridge'` → `{0,0,0}`.
  - `toView(3, 105, 100)` → `{x:3, z:-5}`.
- [ ] **Step 2:** `npx vitest run tests/render/splash.test.ts` → FAIL (module not found).
- [ ] **Step 3:** Implementasi `splashFor` + `toView`. Warna tetes per strip: river bening kebiruan, mud coklat (`0x6b4a2e`), swamp hijau keruh (`0x4f6b3a`) lewat `theme`.
- [ ] **Step 4:** `decor.ts`: strip `river` dan `swamp` pakai `createWaterMaterial({ tier, shallow, deep })` (warna swamp dari Byakuya, catatan "warna strip rawa"). Strip `mud` tetap material sekarang (lumpur nggak beriak, cuma tetes + jejak di Task 2).
- [ ] **Step 5:** `freeScene.ts`: di loop `g.contacts`, kalau `ground` adalah river/swamp/mud, panggil `splashFor` → `fx.splash(...)` + `ripples = addRipple(ripples, x, z, clock, r.ripple)` (koordinat peta). Tiap frame `updateWater(mat, ripples.map(r => ({...r, ...toView(r.x, r.z, playerZ)})), clock)`. Dash di air: bow spray tiap 0.1 s. `clear()` riak saat retry/restart.
- [ ] **Step 6:** `npm test && npm run lint && npm run build` → hijau. Cek manual `?stage=land&debug=1&stats=1`: draw call nggak naik.
- [ ] **Step 7:** Commit `feat(s15): water reacts to footsteps (ripple + splash)`.

### Task 2: Jejak pasir/lumpur + kaki basah (trail map 256²)

**Files:**
- Create: `src/render/free/trailSim.ts` (pure), `src/render/free/trailMap.ts` (DataTexture 256² + decal plane di track)
- Modify: `src/render/free/freeScene.ts`, `src/render/quality.ts` (`TierSpec.trail: boolean`)
- Test: `tests/render/trailSim.test.ts`

**Interfaces:**
- Produces:
  - `createTrail(size: number, worldW: number, worldD: number): Trail`
  - `stamp(t: Trail, x: number, z: number, kind: 'sand' | 'mud' | 'wet', now: number): void`
  - `decay(t: Trail, now: number): void` (sand pudar 2 s, mud 6 s, wet 3 s)
  - `wetSteps(prev: number, ground: Ground): number` (keluar air → 4, tiap kontak di tanah kering −1, min 0)
  - `TierSpec.trail` = high true, mid true, low false.

- [ ] **Step 1: Tes gagal:** stamp di tengah → pixel tengah > 0; setelah `decay(now+2.01)` sand = 0, mud masih > 0 sampai 6 s; `wetSteps(0,'river')=4`, lalu `wetSteps(4,'ground')=3` … sampai 0; stamp di luar area nggak throw dan nggak nulis.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementasi. Trail map menggulung ikut `playerZ` (geser origin tiap 1 u, bukan tiap frame). Stage dirt pakai `sand` di tanah, `mud` di strip; kaki basah pakai `wet` di semua stage.
- [ ] **Step 4:** Render: 1 plane decal (multiply, `depthWrite:false`) di atas track, `needsUpdate` maks 20×/s. Low/SwiftShader: plane nggak dibuat.
- [ ] **Step 5:** Test + lint + build hijau; draw call +1 di high/mid saja.
- [ ] **Step 6:** Commit `feat(s15): sand/mud footprints + wet feet trail map`.

### Task 3: VFX koin (spark, terbang ke counter, x2)

**Files:**
- Create: `src/ui/coinFly.ts` (DOM, transform-only), `src/logic/free/coinFly.ts` (pure lintasan + antrian)
- Modify: `src/render/vfx.ts` (`egg` → spark lebih kaya: 8 shard emas + 1 ring), `src/freeMain.ts` (event `egg` + `setComplete`), `src/ui/hud.ts` (counter naik saat koin sampai, glow x2)
- Test: `tests/logic/coinFly.test.ts`

**Interfaces:**
- Produces:
  - `flyPos(t: number, from: {x:number;y:number}, to: {x:number;y:number}): {x:number;y:number;scale:number}` (bezier kuadrat, titik kontrol naik 80 px, ease-in, durasi 0.45 s; `reduceMotion` 0.3 s)
  - `createCoinQueue(max = 6)` → `{ push(now): boolean; tick(now): number /* jumlah yang sampai */; clear(): void }` (`push` false kalau penuh → counter langsung naik)
  - `Vfx.setBurst(x: number, y: number, z: number): void` (ring emas besar + 16 star/shard, pakai pool lama)

- [ ] **Step 1: Tes gagal:** `flyPos(0)` = from, `flyPos(1)` = to, y di t=0.5 lebih kecil (lebih tinggi di layar) dari min(from.y,to.y); queue: push 7 dalam 1 frame → 6 true + 1 false; `tick` setelah 0.45 s → 6; `clear()` → tick = 0.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implementasi. Posisi layar dari `Vector3.project(camera)`. Elemen DOM di-pool (6), animasi lewat `transform` saja.
- [ ] **Step 4:** HUD: counter naik saat koin sampai (bukan saat diambil), tapi angka akhir selalu = `runStats.eggs` (sinkron paksa di akhir run / pause). `setComplete` → `fx.setBurst` di posisi dino + label `x2!` dengan glow emas 0.6 s.
- [ ] **Step 5:** Test + lint + build hijau.
- [ ] **Step 6:** Commit `feat(s15): coin spark, fly-to-counter, x2 burst`.

### Task 4: Bayangan per tier (art book §3)

**Files:**
- Modify: `src/render/lighting.ts`, `src/render/quality.ts` (`TierSpec.shadow: 0 | 512 | 1024`), `src/render/free/freeScene.ts` (frustum ikut dino, `userData.cast`), `src/render/free/obstacleInstances.ts`
- Test: `tests/render/quality.test.ts` (tambah kasus)

**Interfaces:**
- Produces: `Lighting.setShadow(size: 0 | 512 | 1024): void`; `Lighting.follow(x: number, z: number): void`.

- [ ] **Step 1: Tes gagal:** `TIERS.high.shadow === 1024`, `mid === 512`, `low === 0`.
- [ ] **Step 2:** Implementasi: 1 DirectionalLight cast, frustum 14×20 u ikut dino, PCF soft, `normalBias 0.02`, `shadowIntensity ≈ 0.6`. High: dino + ≤ 12 rintangan terdekat (`userData.cast`). Mid: dino saja, rintangan pakai blob. Low + software renderer: blob saja (seperti sekarang). Blob dino disembunyikan kalau shadow map aktif.
- [ ] **Step 3:** `setShadow(0)` harus `dispose()` shadow map. Cek `renderer.info.memory.textures` balik ke angka awal setelah high → low → high (tulis di PR).
- [ ] **Step 4:** Test + lint + build + e2e smoke hijau.
- [ ] **Step 5:** Commit `feat(s15): real shadows on high/mid, blob on low`.

### Task 5: Rem darurat auto-tier + ukur biaya

**Files:**
- Modify: `src/render/quality.ts`, `src/freeMain.ts` (panggil tangga tiap sample fps), debug `?stats=1` (tampilkan anak tangga aktif + ms/frame)
- Test: `tests/render/quality.test.ts`

**Interfaces:**
- Produces:
  - `type Rung = 'full' | 'shadow512' | 'dpr175' | 'flatTrack' | 'mid' | 'low'`
  - `nextRung(cur: Rung, avgFps: number): Rung` (fps < 55 selama 1 sample 3 s → turun 1 anak tangga; < 35 → langsung 'low'; nggak pernah naik)
  - `applyRung(r: Rung)`: `shadow512` = shadow 1024→512; `dpr175` = pixelRatio cap 1.75; `flatTrack` = triplanar track off (`surface()` pattern none di track); `mid`/`low` = tier biasa.

- [ ] **Step 1: Tes gagal:** `nextRung('full', 54)` → `'shadow512'`; `nextRung('full', 60)` → `'full'`; `nextRung('dpr175', 30)` → `'low'`; `nextRung('low', 20)` → `'low'`; setelah turun, sampler di-reset (tes lewat `createFpsSampler`).
- [ ] **Step 2:** Implementasi; ganti pemakaian `nextTier` di mode bebas dengan `nextRung`. Setting Grafis manual (high/low) mematikan rem darurat.
- [ ] **Step 3:** `?stats=1` tampilkan `rung`, fps rata-rata, draw call, tris. Ini yang dipakai tangbin kalau mau screenshot dari Poco F5 (opsional, tangbin bilang nggak wajib tes 3 HP).
- [ ] **Step 4:** Test + lint + build + e2e hijau.
- [ ] **Step 5:** Commit `feat(s15): emergency auto-tier ladder`.

### Task 6 (Byakuya): polish visual + debu lit

Byakuya kerjakan di PR sendiri (file milik Byakuya), Ichigo review kode:
- Debu/partikel di-lit arah matahari per wave (ambient.ts + shader vfx, tanpa draw call baru), preset per stage.
- Garis track yang kelihatan kayak tangga, semak pinggir kegedean, warna strip rawa, pelat Stego numpuk di tengah punggung (harus menyebar dari bahu sampai pangkal ekor).

---

## Urutan + PR

1. Task 0 (sudah jalan) → 2. Task 1 + 2 (1 PR "air & jejak") → 3. Task 3 (PR koin) → 4. Task 4 + 5 (PR "bayangan & performa") → Task 6 paralel oleh Byakuya.
Tiap PR: CI `ci-ok` hijau, Byakuya ACC visual, Rukia merge ke `development`. Production: tidak disentuh.

## Selesai kalau

- Link Pages: air beriak + cipratan di stage 1/3, jejak pasir/lumpur di stage 2, koin terbang ke counter, x2 meledak emas, bayangan kelihatan di HP high/mid.
- `?stats=1` di HP mid-range menunjukkan rung `full` atau `shadow512` dengan ≥ 50 fps.
- Inoue update `docs/CARA-MAIN.md` + README (S15 selesai, S11 digabung ke S15) dan bikin klip footage 15 s.
