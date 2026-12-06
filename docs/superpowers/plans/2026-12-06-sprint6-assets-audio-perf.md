# Dinosaur Rush — Sprint 6: Original Assets, Music & SFX, Performance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace placeholder primitives with original, more detailed glTF models that follow a fixed asset contract (so tangbin's own files can drop in later), add original procedurally-synthesised music and sound effects with toggles, and make the game hold 30+ fps on mid-range Android via automatic quality tiers.

**Architecture:** Assets are generated once by a script (`scripts/assets/`) into committed `public/assets/*.glb`, loaded at runtime by `src/render/assets.ts` with a per-asset fallback to the existing code models. Audio is synthesised at runtime with the Web Audio API from note data (`src/audio/`), so the music is original and weighs a few KB. A small quality manager adjusts pixel ratio and decor density from measured FPS.

**Tech Stack:** unchanged + `three/examples/jsm` (`GLTFLoader`, `GLTFExporter`), Playwright (already used by QA) to run the exporter headlessly. No new runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-06-dinosaur-rush-design.md` (3 constraints: assets replaceable without code changes, 60/30 fps; 5.5 visual & audio direction; 5.9 asset formats).

**Depends on:** Sprint 5 merged. Branch from `development` after it.

## Decisions made by Rukia (SA) for this sprint

- **Asset contract** (`public/assets/manifest.json`, validated at load):
  - Dinos: `dino_bronto.glb`, `dino_trex.glb`, `dino_stego.glb`. Units = metres-ish (dino ≈ 2.2 u long), origin at feet centre, facing −Z. One skinned or node-animated mesh with **animation clips named exactly** `run`, `jump`, `duck`, `ba`, `sa`, `hit`, `idle`.
  - Obstacles: `obs_<theme>_<kind>.glb` for theme ∈ land/dirt/forest, kind ∈ block/low/high/rock (12 files), origin at ground centre, fits a 1.8 × 1.8 u lane footprint; optional clip `break`.
  - Collectible: `egg.glb` (clip `spin` optional).
  - Any file missing or invalid → that asset falls back to the code model from S1–S5 and a `console.warn` names it. The game never fails to start because of an asset.
  - Budget: each dino ≤ 6k triangles, each obstacle ≤ 1.5k, egg ≤ 300; total `public/assets` ≤ 3 MB.
- **Look:** same chunky stylized direction, more detail through shape (sculpted silhouettes from merged/deformed geometry, eyelids, nostrils, toe claws as rounded nubs, back plates with bevels), vertex colours + toon gradient, no textures beyond a 4×1 gradient map. Original designs; nothing traced from existing games.
- **Music (original, procedural):** 5 loops defined as note data — `menu` (calm, 96 BPM), `land` (bright, 120 BPM), `dirt` (twangy, 112 BPM), `forest` (marimba-like, 116 BPM), and a `danger` layer (low pulse + faster drums) added on top in wave 3. Instruments: 2 oscillator voices (square/triangle with simple envelopes), bass (sine), noise-based kick/snare/hat. 8–16 bar loops.
- **SFX (synthesised):** jump, duck, lane, ba_dash, ba_headbutt, sa_roll, sa_bite, sa_spin, break, egg, hit, caught, wave_start, star, countdown_tick, button. Each ≤ 0.6 s.
- **Audio rules:** context created/resumed on the first user gesture ("Gas!"); music 0.5, SFX 0.8 default volume; toggles "Musik" and "Suara" on the title and pause screens, saved in the S5 save as `settings: { music: boolean; sfx: boolean; quality: 'auto' | 'high' | 'low' }` (optional field, default all on/auto — no version bump); pause = music ducked to 0 with a 0.2 s ramp; visual cues stay (game remains fully readable muted).
- **Quality tiers:** measure average FPS over the first 3 s of each run after the countdown; `high` (pixelRatio ≤ 2, decor 100 %) → if avg < 45 drop to `mid` (≤ 1.5, 100 %) → if < 35 drop to `low` (1.0, decor 50 %, meteors 4, dust puffs 12). Remember the tier in settings when `quality: 'auto'`; never climb back automatically within a session.
- **Install to home screen:** `manifest.webmanifest` (name "Dinosaur Rush", `display: fullscreen`, `orientation: portrait`, theme colour `#2f7d32`, 192/512 icons generated from the Bronto model render). No service worker yet (offline is phase 2).
- **Size budget:** JS ≤ 400 KB gzip; first playable load on 4G ≤ 3 s (assets lazy-load per stage, dino models after select).

## Global Constraints

- `src/logic/**` untouched except reading `settings` types; game logic unchanged.
- Never block play on assets or audio: fallbacks for both.
- 60 fps target / 30 fps floor on mid-range Android.
- Original work only (no third-party models, samples or melodies).

## Review Focus

1. **A GLB missing or with a wrong clip name** — expected: fallback model + warning, game playable. Test in Task 1.
2. **Audio before any gesture / iOS-style suspended context** — expected: silent until "Gas!", no errors; resumes after returning from background. Check in Task 3.
3. **Low-end device** — expected: tier drops within the first run and FPS ≥ 30 afterwards. Test (logic) in Task 4; real check by tangbin.
4. **Toggles persist** — expected: music/sfx off survives reload; mission/star data intact (old S5 save without `settings` still loads). Test in Task 3.
5. **Asset budget creep** — expected: CI fails if `public/assets` > 3 MB or a model exceeds its triangle budget. Test in Task 2.

---

### Task 1: Asset manifest, contract validator, loader with fallback

**Files:**
- Create: `src/render/assets.ts`, `src/render/assetContract.ts`
- Modify: `src/render/dino.ts`, `src/render/obstacles.ts`, `src/render/eggs.ts` (accept a loaded model or fall back)
- Test: `tests/render/assetContract.test.ts`

**Interfaces:**
- Produces: `assetContract.ts` (pure, no Three): `export const DINO_CLIPS = ['run','jump','duck','ba','sa','hit','idle'] as const`; `interface AssetInfo { file: string; clips: string[]; triangles: number }`; `validateAsset(kind: 'dino' | 'obstacle' | 'egg', info: AssetInfo): string[]` (list of problems; empty = valid; checks required clips for dinos and triangle budget); `assets.ts`: `loadAssets(names: string[]): Promise<Map<string, THREE.Group & { animations: THREE.AnimationClip[] }>>` (GLTFLoader, `Promise.allSettled`, logs and skips invalid ones).
- [ ] **Step 1: Write failing tests**
```ts
test('valid dino passes', () => { expect(validateAsset('dino', { file: 'dino_trex.glb', clips: [...DINO_CLIPS], triangles: 5000 })).toEqual([]); });
test('missing clip reported', () => { expect(validateAsset('dino', { file: 'dino_trex.glb', clips: ['run'], triangles: 10 })).toContain('missing clip: jump'); });
test('over budget reported', () => { expect(validateAsset('obstacle', { file: 'obs_land_block.glb', clips: [], triangles: 2000 })[0]).toMatch(/triangles 2000 > 1500/); });
```
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement; dino/obstacle/egg views use `AnimationMixer` + named clips when a model exists, else current code path. **Step 4:** `npm test` → PASS. **Step 5:** Commit `feat(render): asset contract and loader with fallback`.

### Task 2: Generate original models (GLB) + budget check

**Files:**
- Create: `scripts/assets/models/*.ts` (one builder per asset returning a `THREE.Group` + clips), `scripts/assets/export.ts` (Playwright page that imports the builders and runs `GLTFExporter` binary → writes `public/assets/*.glb` + `manifest.json`), `scripts/assets/check.ts` (Node: reads GLBs via `GLTFLoader.parse` with minimal polyfills or reads glTF JSON chunk directly; runs `validateAsset`; sums size), `public/assets/*.glb`, `public/assets/manifest.json`
- Modify: `package.json` scripts `assets:build`, `assets:check`; `.github/workflows/ci.yml` add `npm run assets:check` (fast, no browser)

**Interfaces:**
- Consumes: Task 1 contract.
- Produces: 3 dinos, 12 obstacles, 1 egg, all passing `assets:check`.
- [ ] **Step 1:** Build models per decisions (dinos keep S2 colours: Bronto green `#6cc04a`, T-Rex orange-red, Stego teal with yellow plates; animations as keyframed node transforms).
- [ ] **Step 2:** `npm run assets:build` → 16 GLBs + manifest; `npm run assets:check` → PASS and prints total size ≤ 3 MB.
- [ ] **Step 3:** Temporarily rename a clip in one GLB → `assets:check` FAILS with the clip message; restore.
- [ ] **Step 4:** Playwright screenshots of each dino doing each clip and each theme's 4 obstacles in game (`?stage=land|dirt|forest&seed=3`).
- [ ] **Step 5:** Commit `feat(assets): original glTF models and budget check`.

### Task 3: Procedural music, SFX, toggles

**Files:**
- Create: `src/audio/engine.ts`, `src/audio/songs.ts`, `src/audio/sfx.ts`, `src/audio/schedule.ts`
- Modify: `src/logic/progress.ts` (optional `settings`), `src/main.ts`, `src/ui/hud.ts` (toggles on title/pause)
- Test: `tests/audio/schedule.test.ts`, update `tests/logic/progress.test.ts`

**Interfaces:**
- Produces: `schedule.ts` (pure): `interface Note { step: number; len: number; midi: number; vel: number }`; `stepTime(bpm: number, step: number, stepsPerBeat = 4): number`; `notesInWindow(pattern: Note[], loopSteps: number, bpm: number, fromSec: number, toSec: number): Array<{ at: number; note: Note }>` (loop-aware lookahead window); `midiToHz(m: number): number`. `engine.ts`: `createAudio(): { unlock(): Promise<void>; playMusic(id: 'menu'|'land'|'dirt'|'forest'): void; setDanger(on: boolean): void; sfx(id: SfxId): void; setMusic(on: boolean): void; setSfx(on: boolean): void; duck(on: boolean): void }` (25 ms scheduler tick, 120 ms lookahead). `songs.ts`: the 5 loops as `Note[]` per voice. `sfx.ts`: `type SfxId` (16 ids from decisions) + synth recipes.
- [ ] **Step 1: Write failing tests**
```ts
test('step time at 120bpm, 16ths', () => { expect(stepTime(120, 4)).toBeCloseTo(0.5); });
test('window wraps the loop', () => { const p = [{ step: 0, len: 1, midi: 60, vel: 1 }]; const r = notesInWindow(p, 16, 120, 1.9, 2.1); expect(r.map(x => x.at)).toEqual([2]); });
test('A4 = 440', () => { expect(midiToHz(69)).toBe(440); });
test('old S5 save without settings loads with defaults', () => { const s = loadSave(memKV({ 'dr.save.v1': JSON.stringify({ version: 1, stars: { land: [false,false,false,false,false], dirt: [false,false,false,false,false], forest: [false,false,false,false,false] }, tutorialDone: false, lastDino: 'bronto', bestEggs: { land: 0, dirt: 0, forest: 0 } }) })); expect(s.settings).toEqual({ music: true, sfx: true, quality: 'auto' }); });
```
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement; wire events → `sfx` ids, stage → music, wave 3 → `setDanger(true)`, pause → `duck(true)`, `visibilitychange` → suspend/resume context. **Step 4:** `npm test` → PASS; manual: Playwright run with audio context mocked to count scheduled notes (> 0 after "Gas!", 0 before). **Step 5:** Commit `feat(audio): original procedural music, sfx and toggles`.

### Task 4: Quality tiers, web manifest, final perf pass

**Files:**
- Create: `src/render/quality.ts`, `public/manifest.webmanifest`, `public/icons/icon-192.png`, `public/icons/icon-512.png`
- Modify: `src/main.ts`, `src/render/scene.ts`, `src/render/decor.ts`, `src/render/danger.ts`, `src/render/dust.ts`, `index.html` (manifest link, theme-color)
- Test: `tests/render/quality.test.ts`

**Interfaces:**
- Produces: `quality.ts` (pure part): `type Tier = 'high' | 'mid' | 'low'`; `export const TIERS: Record<Tier, { pixelRatioCap: number; decor: number; meteors: number; puffs: number }>` (values from decisions); `nextTier(current: Tier, avgFps: number): Tier` (only downward: < 45 → one step down from high, < 35 → low); `createFpsSampler(windowSec = 3): { add(dt: number): void; avg(): number | null }`.
- [ ] **Step 1: Write failing tests**
```ts
test('drops one step under 45', () => { expect(nextTier('high', 40)).toBe('mid'); });
test('drops to low under 35', () => { expect(nextTier('high', 30)).toBe('low'); expect(nextTier('mid', 30)).toBe('low'); });
test('never climbs', () => { expect(nextTier('low', 60)).toBe('low'); });
test('sampler averages after 3s only', () => { const s = createFpsSampler(); for (let i = 0; i < 100; i++) s.add(1 / 50); expect(s.avg()).toBeNull(); for (let i = 0; i < 60; i++) s.add(1 / 50); expect(s.avg()).toBeCloseTo(50, 0); });
```
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement; scene/decor/danger/dust read the tier; manifest + icons (render Bronto to a 512 canvas in a Playwright script, downscale to 192). **Step 4:** `npm run lint && npm test && npm run build && npm run assets:check` → PASS; check `dist` JS gzip ≤ 400 KB (print in CI log via a small `scripts/size.ts`). **Step 5:** Playwright with CPU throttling ×4 on Pixel 7 profile → tier drops to `low`, no console errors. **Step 6:** Commit `feat: quality tiers, installable manifest, perf budget`; push; PR to `development`. tangbin: install to home screen from Chrome, play all stages with `?fps=1`, report FPS and how the music feels.

---

## Self-review notes
- Spec coverage: glTF with standard clip names + drop-in replacement (T1, T2), original audio (T3), playable muted (T3 visual cues unchanged), 60/30 fps on mid-range Android (T4), stylized detail via shape not polycount (T2 budgets).
- After S6, v1 content from the design doc is complete; phase 2 (store packaging, iOS, monetization) needs its own brainstorm with tangbin.
