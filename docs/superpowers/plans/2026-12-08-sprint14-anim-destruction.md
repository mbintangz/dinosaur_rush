# Sprint 14: Animasi Gait + Hancur Realistis Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Status: DISETUJUI** (bagian dari roadmap S12–S15, tangbin "gas" 2026-12-07).

**Goal:** Dino lari pakai gait prosedural: kaki napak, ekor pegas, condong pas belok. Di nyawa 1 dino pakai perban dan jalannya pincang. Batu dan kayu pecah jadi bongkahan yang jatuh dan memantul, terus hilang.

**Architecture:**
- `src/render/gait.ts` (Byakuya, PR 63) sudah ngasih `GaitPose`. Task ini cuma mapping pose ke bone dino.
- Pecahan dibikin dari kode: potongan geometri di-generate per jenis rintangan, sekali per sesi.
- Simulasi debris pure di `debrisSim.ts`, dirender pakai 1 `InstancedMesh` per material.
- Blender (komputer tangbin) cuma upgrade opsional. Script `bpy` boleh di-commit belakangan, game nggak tergantung sama itu.

**Tech Stack:** Vite 8, TypeScript ~6.0, Three.js 0.187, Vitest, Playwright.

**Spec:**
- Roadmap: `docs/superpowers/plans/2026-12-07-sprint12-15-roadmap.md`.
- art book v0.3 §2 (pecahan) dan §9 (perban/pincang): `/mnt/project-files/art-direction/2026-12-07-art-bible-v0.3-lookdev-semua-aset.md`.
- Gait: `src/render/gait.ts`.

## Global Constraints

- Semua cuma visual. Kecepatan, hitbox, dan logika game (`src/logic/**`) nggak berubah.
- ≤ 6k tris per dino, termasuk perban. Draw call di tier high ≤ 80.
- Hide pakai bone scale 0, jangan pakai `visible` (aturan PR 51).
- `materials.ts` dan `gait.ts` milik Byakuya. Dipakai lewat API publik aja.
- Shake atau trauma wajib ikut setting `reduceMotion`.
- Patokan HP: Poco F5.

## Angka (keputusan Rukia + art book)

| Hal | Nilai |
|---|---|
| Pincang target | `limp = hearts === 1 ? 1 : 0`. Lerp-nya diurus `gait.ts`. |
| Gait ke bone (Byakuya) | Pinggul ← `bodyY`/`roll`/`pitch`. Kaki: angkat `lift` × 0.35 u, ayun `swing` × 0.4 u. Ekor ← `tailYaw`/`tailDrop`. Kepala ← `headY`. |
| Perban | Ring tipis 0.04 u, 2–3 lilitan, krem `#E8DCC0`, rough 0.9, pattern `bark` amp 0.15, 1 strip ujung kain melambai. Dipasang di kaki `HURT_LEG` (0), pangkal ekor, dahi, plus plester silang di punggung. +300–450 tris. Bone `bandage` skala 0 → 1 dalam 0.2 dtk + puff kecil pas nyawa jadi 1. Reset pas retry atau stage baru. |
| Landing | Squash badan 0.9 → 1 dalam 0.12 dtk. Kontak gait dapat `strength` × 2. Trauma 0.1. |
| Kontak kaki | Puff debu 1–2 dari pool vfx di high, 1 tiap 2 kontak di mid, nggak ada di low. `strength` × `GAITS[id].weight`. Riak air (`addRipple`) nyusul di S15. |
| Pecahan batu | 8 potong (high), 6 (mid), 3 (low). Sisi patahan lebih terang 25%, rough 0.9, nggak cast shadow. |
| Pecahan kayu (low/high) | 5 serpih memanjang searah serat, pattern `bark`. |
| Debris | v0 = arah serangan × 4–7 + up 3–6. Gravitasi 18, pantul 0.3, gesek 0.8. Hidup 1.2–1.8 dtk (acak per potong), fade di 0.3 dtk terakhir. Maks aktif: 64 / 40 / 16 per tier. |
| Feel | Hit-stop: kena 60 ms, pecah 45 ms. Trauma: kena 0.35, pecah 0.2, landing 0.1. Cap 0.6, decay 1.6/dtk, shake = trauma². `reduceMotion` → ×0.4. Pecah ngeluarin 4 puff debu. |

## Review Focus

1. **Mecahin banyak batu sekaligus** (SA Stego radius 3): jumlah debris tetap ≤ batas tier. Yang paling tua dibuang duluan. (Task 3.)
2. **Kena hit pas lagi BA/SA:** gait tetap jalan di kaki/ekor. Kepala dan rahang tetap dipegang serangan, nggak lompat-lompat. (Task 1.)
3. **Nyawa 1 → retry wave:** perban hilang dan pincang balik ke 0. Nggak boleh nyangkut. (Task 2.)
4. **Tab di-pause pas debris lagi terbang:** debris berhenti juga (pakai dt game, bukan jam dinding). (Task 3.)
5. **Tier low:** nggak ada puff kontak. Pecahan cuma 3 potong. Draw call nggak nambah dari S13. (Task 1, 3.)

---

### Task 1: Gait ke bone + landing

**Files:**
- Create: `src/render/free/gaitRig.ts`
- Modify: `src/render/free/freeScene.ts`, `src/render/dino.ts` (ekspor bone kaki per indeks gait kalau belum)
- Test: `tests/render/gaitRig.test.ts`

**Interfaces:**
- Consumes: `createGait`, `GAITS`, `GaitPose`, `Contact` (gait.ts). `DinoView.legs/tail/rig/head`.
- Produces:
  - `applyGait(view: DinoView, pose: GaitPose, opts: { attackOwnsHead: boolean }): void`
    - Rotasi kaki dari `swing`/`lift`.
    - `rig.position.y += bodyY`, `rig.rotation` ← roll/pitch.
    - `tail.rotation.y` = `tailYaw`, `tail.rotation.x` += `tailDrop`.
    - `head.position.y` += `headY`, kecuali `attackOwnsHead`.
  - `landingSquash(t: number): number` (1 → 0.9 → 1 dalam 0.12 dtk).
  - Urutan per frame: mixer klip serangan dulu, abis itu `applyGait`. Klip lari lama nggak dipakai lagi di mode bebas.

- [ ] **Step 1: Tulis tes yang gagal**
  - Pose dengan leg 0 `stance` → rotasi kaki 0 ≠ kaki 1 (beda fase).
  - `attackOwnsHead: true` → `head.position.y` nggak berubah.
  - Semua nilai finite di speed 0 dan 15.
  - `landingSquash(0.06) < 1`, `landingSquash(0.12) == 1`.
- [ ] **Step 2:** `npx vitest run tests/render/gaitRig.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implementasi. `GaitInput.speed` = `player.speed`. `turnRate` = turunan heading. `airborne` = `isAirborneFree`. Kontak → `vfx` puff sesuai tier.
- [ ] **Step 4:** Tes PASS. Draw call tetap sama.
- [ ] **Step 5:** Commit `feat(render): gait prosedural di dino mode bebas + landing squash`.

### Task 2: Perban + pincang

**Files:**
- Modify: `src/render/dino.ts` (builder perban), `scripts/assets/export.ts` (kalau perlu), `public/assets/dino_*.glb` (export ulang), `src/render/free/freeScene.ts`
- Test: `tests/render/dino.test.ts`

**Interfaces:**
- Produces:
  - Bone `bandage` di tiap dino (anak dari rig).
  - Mesh perban di-bake ke SkinnedMesh body.
  - `setBandaged(view: DinoView, on: boolean, dt: number): void` (skala 0 ↔ 1 dalam 0.2 dtk).
  - Scene memanggil `setBandaged(view, hearts === 1, dt)` dan ngirim `limp` ke gait.

- [ ] **Step 1: Tulis tes yang gagal**
  - Tiap dino punya bone `bandage`. Skala awal 0.
  - Total tris tiap dino ≤ 6000.
  - `setBandaged(true)` selama 0.2 dtk → skala 1. `false` → 0.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementasi. Warna krem `#E8DCC0`, pattern `skin` amp 0.15 (kain). Export ulang GLB lewat `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium npm run assets:build`. GLB rintangan di-revert kalau ikut berubah.
- [ ] **Step 4:** `npm run assets:check` + tes PASS.
- [ ] **Step 5:** Commit `feat(render): perban + pincang di nyawa 1`.

### Task 3: Pecahan + debris

**Files:**
- Create: `src/render/free/chunks.ts`, `src/render/free/debrisSim.ts`, `src/render/free/debris.ts`
- Modify: `src/render/free/freeScene.ts` (`breakAt` → spawn debris), `src/freeMain.ts` (hit-stop 45 ms pas `break`)
- Test: `tests/render/chunks.test.ts`, `tests/render/debrisSim.test.ts`

**Interfaces:**
- Produces:
  - `buildChunks(kind: ObstacleKind, count: number, seed: number): THREE.BufferGeometry[]`
    - Potongan dari bentuk induk (icosa/box/silinder), dipotong pakai bidang acak.
    - Atribut `aFace` (1 = sisi patahan).
    - Dibikin sekali per sesi per (kind, tier).
  - `createDebrisSim(max: number)` → `{ spawn(origin: Vec3, dir: Vec3, pieces: number, seed: number): void; step(dt: number): void; readonly items: readonly Debris[] }`
    - Pure, tanpa Three.
    - `Debris = { piece; pos; vel; rot; spin; age; life }`.
  - `createDebrisView(scene, tier)`: 1 `InstancedMesh` per jenis bahan (batu, kayu). Matrix diisi dari `items`. Fade lewat skala.

- [ ] **Step 1: Tulis tes yang gagal**
  - chunks: jumlah sesuai `count`. Bounding box tiap potong ada di dalam box induk + 5%. Total volume ≥ 80% induk.
  - debrisSim: sesudah 2 dtk semua `items` hilang (umur maks 1.8 dtk).
  - debrisSim: y selalu ≥ 0 (pantul di tanah). Spawn melebihi `max` → yang paling tua dibuang.
  - debrisSim: `step(0)` nggak ngubah apa-apa. Deterministik per seed.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementasi. Debris pakai dt game, jadi ikut berhenti pas pause dan hit-stop. Trauma ikut `reduceMotion`.
- [ ] **Step 4:** Lint, vitest, build, size, e2e ijo. Draw call high ≤ 80 waktu ada 64 debris.
- [ ] **Step 5:** Commit `feat(render): pecahan batu/kayu + debris + feel pecah`. Buka PR (Task 1–3 boleh 1 PR). Lampirkan:
  - Screenshot: gait (3 dino), perban, dan momen pecah.
  - Angka draw call + fps `?fps=1` di throttle 4×.
  - Byakuya review visual sebelum Rukia merge.

## Opsional (kalau komputer tangbin nyala + Blender connector aktif)

- `tools/blender/fracture_rock.py` pakai Cell Fracture, hasilnya `public/assets/chunks_rock.glb`. Kalau GLB ini ada, `buildChunks` pakai GLB ini. Kalau nggak ada, balik ke versi kode.
- Nggak ngeblok sprint.
