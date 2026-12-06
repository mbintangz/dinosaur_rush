# Dinosaur Rush — Sprint 4: Three Themed Stages + Tutorial Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A stage select with Tutorial, Stage 1 "Land", Stage 2 "Dirt" and Stage 3 "Forest"; each stage has its own look, length (90 / 135 / 180 s), obstacle mix and recommended dino; the tutorial teaches every control step by step and cannot be failed.

**Architecture:** Stages are data (`src/logic/stages.ts`, `StageDef`), consumed by the existing generator and game via options, so S5 missions can key off `stageId`. The tutorial is a scripted obstacle list plus a small step machine in `src/logic/tutorial.ts` that slows time until the right command arrives. Themes are render-only (`src/render/themes.ts`).

**Tech Stack:** unchanged (Vite 8, TypeScript ~6.0.3, Three.js 0.187, Vitest 5, ESLint 10).

**Spec:** `docs/superpowers/specs/2026-12-06-dinosaur-rush-design.md` (5.4 stages, recommended dino, difficulty rising; 5.5 visual direction).

**Depends on:** Sprint 3 merged (waves, `retryWave`, chaser, wave HUD). Branch from `development` after it.

## Decisions made by Rukia (SA) for this sprint

| Stage | Name (UI) | Length → time | Recommended | Mix / difficulty |
|---|---|---|---|---|
| tutorial | Tutorial | scripted, ~45 s | Bronto (fixed) | 6 scripted steps, no hearts lost, no chaser |
| land | Stage 1 · Sungai & Padang Hijau | 900 u → 90 s | Bronto | S2/S3 defaults (rock 30, block 25, low 25, high 20) |
| dirt | Stage 2 · Danau Lumpur & Gurun | 1350 u → 135 s | T-Rex | rock 40, block 25, low 20, high 15; `pDouble` +0.05 per wave |
| forest | Stage 3 · Rawa & Hutan | 1800 u → 180 s | Stego | rock 25, block 20, low 25, high 30; `pDouble` +0.10 per wave (more 2-obstacle rows → Stego spin shines) |

- Difficulty rises through length (longer wave 3 under chaser pressure), mix, and double-row chance; `runSpeed` stays 10 (S3 decision). `pDouble` is capped at 0.85 and the "≥ 1 passable lane" + "gap ≥ 8" rules still hold.
- Recommendation is a badge only; any dino can be picked (spec 5.4).
- Flow: title "Gas!" → **Stage select** → **Dino select** (recommended dino pre-selected with a "Rekomendasi" badge) → countdown → run. End overlays get "Pilih stage" alongside existing buttons.
- All stages unlocked in S4 (stars/unlocks are Sprint 5). First launch (no `localStorage['dr.tutorialDone']`) highlights Tutorial with "Mulai di sini!".
- **Tutorial steps** (each: obstacle(s) placed 25 u apart, prompt shown when the obstacle is 12 u away, time scale 0.25 until the expected command is received, then 1.0):
  1. `block` in middle lane → "Geser ke kiri atau kanan!" (expects `left`/`right`)
  2. `low` → "Geser ke atas buat lompat!" (`jump`)
  3. `high` → "Geser ke bawah buat nunduk!" (`duck`)
  4. `rock` → "Tap buat serang & pecahin batu!" (`ba`)
  5. meter set to 100, `block` row in all lanes but one replaced by `block` in lane 1 + `low` lanes 0,2 → "Bar penuh! Tahan layar buat jurus spesial!" (`sa`)
  6. empty stretch with dust cloud shown briefly → "Di Wave 3 awan meteor ngejar. Jangan sampai nabrak!" (no input; 3 s), then finish → overlay "Siap! Pilih stage pertamamu" and set `dr.tutorialDone = 1`.
  - Hits in tutorial show the hit FX but never reduce hearts; a wrong input does not advance the step.
  - **Hold point (Ichigo's deviation, approved by Rukia):** while the step is unsatisfied the dino is held 3 u before the step's obstacle (0.25× alone would still reach it). A correct input that arrives early (jump/duck/ba/sa) is buffered and auto-executed at the hold point, so an early swipe never fails the step.
  - **All-lane placement (approved):** the `jump`, `duck` and `ba` step obstacles are placed in all 3 lanes, so whichever lane the player chose in step 1 still meets them.
  - Debug params: `?stage=<id>` skips the selects, `?debug=1` shows tutorial/step state.
- **Themes** (render only; chunky stylized, bright, original):
  - **land**: sky `#8fd3ff`, grass `#6cc04a`; every ~120 u the track crosses a shallow river (blue strip + wooden log bridge texture on the track); decor: round bushes, ferns, small hills; obstacle skins: grey boulder (`block`), fallen log (`low`), vine arch (`high`), mossy rock pile (`rock`).
  - **dirt**: sky `#ffd59a`, sand `#e8c27a`; mud-lake strips (brown, glossy, bubbling decor) every ~150 u; decor: cycads, dunes, sun-bleached rocks; skins: sandstone pillar, dead trunk, hanging rope-vine, cracked clay pile.
  - **forest**: sky `#a8e6b0` with fog, ground `#3e7d3a`; swamp strips (dark green water + lily pads) every ~100 u; decor: tall conifers, giant ferns, mushrooms; skins: mossy boulder, rotten log, thick vine curtain, mushroom-rock cluster.
  - Danger (S3) tints apply on top of each theme.

## Global Constraints

- `src/logic/**` stays pure (ESLint rule).
- 60 fps target / 30 fps floor: decor is instanced (`InstancedMesh`) per type with ≤ 300 instances on screen; no shadows; theme switch disposes previous theme geometries/materials.
- Readable without sound: tutorial prompts are big text + an animated hand/arrow icon showing the gesture.
- One thumb: stage/dino select cards ≥ 72 px tall, stacked vertically in portrait.

## Review Focus

1. **Tutorial player does nothing** — expected: time stays at 0.25 at the step, prompt stays; no softlock, no heart loss. Test in Task 2.
2. **Wrong input during a tutorial step** (e.g. jump at the `block` step) — expected: step not advanced; hit FX allowed, hearts unchanged. Test in Task 2.
3. **Stage 3 density with +0.10 `pDouble`** — expected: still ≥ 1 passable lane per row and gap ≥ 8 across 500 seeds. Test in Task 1.
4. **Retry in stage 2/3** — expected: `retryWave` uses the stage's own length/mix (same obstacles as before). Test in Task 1.
5. **Switching stages repeatedly** — expected: no leaked GPU resources (renderer `info.memory.geometries` returns to baseline ±10 after 5 switches). Check in Task 3.

---

### Task 1: Stage definitions and generator options

**Files:**
- Create: `src/logic/stages.ts`
- Modify: `src/logic/track.ts`, `src/logic/game.ts`
- Test: `tests/logic/stages.test.ts`

**Interfaces:**
- Produces: `type StageId = 'tutorial' | 'land' | 'dirt' | 'forest'`; `interface StageDef { id: StageId; name: string; length: number; recommended: DinoId; kindWeights: Record<ObstacleKind, number>; pDoubleBonus: number; theme: 'land' | 'dirt' | 'forest' }`; `export const STAGES: Record<Exclude<StageId, 'tutorial'>, StageDef>` (values from the table); `export const STAGE_ORDER: StageId[] = ['tutorial', 'land', 'dirt', 'forest']`.
- `generateTrack(seed, length, opts?: { kindWeights?: Record<ObstacleKind, number>; pDoubleBonus?: number })` (defaults = S3 behaviour; `pDouble = min(0.85, spec.pDouble + bonus)`).
- `createGame(seed, stageLength?, dino?, stage?: StageId)` → `GameState.stageId`; when `stage` is a real stage, length and opts come from `STAGES[stage]` (the `stageLength` arg still overrides for `?len=` debug).

- [ ] **Step 1: Write failing tests**
```ts
test('lengths give 90/135/180 s at runSpeed', () => { expect(STAGES.land.length / CONFIG.runSpeed).toBe(90); expect(STAGES.dirt.length / CONFIG.runSpeed).toBe(135); expect(STAGES.forest.length / CONFIG.runSpeed).toBe(180); });
test('recommendations', () => { expect([STAGES.land.recommended, STAGES.dirt.recommended, STAGES.forest.recommended]).toEqual(['bronto', 'trex', 'stego']); });
test('dirt rock share ≈ 40% (±8) over 200 seeds', () => { const all = Array.from({ length: 200 }, (_, i) => generateTrack(i + 1, STAGES.dirt.length, STAGES.dirt)).flat(); const r = all.filter(o => o.kind === 'rock').length / all.length; expect(r).toBeGreaterThan(0.32); expect(r).toBeLessThan(0.48); });
test('forest keeps fairness (500 seeds)', () => { /* same assertions as S3 Task 1 fairness test, with generateTrack(s, 1800, STAGES.forest) */ });
test('forest has more double rows than land', () => { /* count rows with 2 obstacles over 100 seeds: forest > land */ });
test('createGame(…, "dirt") uses dirt length and same track on retry', () => { const g = createGame(5, undefined, 'trex', 'dirt'); expect(g.stageLength).toBe(1350); expect(g.obstacles).toEqual(createGame(5, undefined, 'trex', 'dirt').obstacles); });
```
- [ ] **Step 2:** `npx vitest run tests/logic/stages.test.ts` → FAIL.
- [ ] **Step 3:** Implement; existing tests stay green (defaults unchanged).
- [ ] **Step 4:** Run → PASS; `npm test` → PASS.
- [ ] **Step 5:** Commit `feat(logic): stage definitions and per-stage generation`.

### Task 2: Tutorial script and step machine

**Files:**
- Create: `src/logic/tutorial.ts`
- Modify: `src/logic/game.ts` (tutorial mode hooks)
- Test: `tests/logic/tutorial.test.ts`

**Interfaces:**
- Produces: `interface TutorialStep { id: 'lane' | 'jump' | 'duck' | 'ba' | 'sa' | 'chaser'; prompt: string; expects: Command[] | null; obstacles: Omit<Obstacle, 'id' | 'wave'>[]; setMeter?: number }`; `export const TUTORIAL_STEPS: readonly TutorialStep[]` (prompts exactly as in the decisions list); `tutorialTrack(): { obstacles: Obstacle[]; stepZ: number[]; length: number }` (step *k* obstacles at `z = 40 + 25k`, length = last + 40); `GameState.tutorial: { step: number; timeScale: number; done: boolean } | null`.
- Rules in `stepGame` when `tutorial` is set: when the current step's first obstacle is ≤ 12 u ahead and the step not yet satisfied → `timeScale = 0.25` and emit `tutorialPrompt` (once per step) ; receiving any command in `expects` → step satisfied, `timeScale = 1`, emit `tutorialStepDone`; dt is multiplied by `timeScale` before everything else; hits never reduce hearts; no waves/chaser; the `chaser` step has `expects: null` and auto-completes after 3 s of game time; reaching `length` → `finished` + `tutorialDone` event.

- [ ] **Step 1: Write failing tests**
```ts
test('slows to 0.25 near the first step and holds 3u before it without input', () => { /* createGame(1, undefined, 'bronto', 'tutorial'); step 10 s of real time with no commands → tutorial.step === 0, timeScale === 0.25, distance === stepZ[0] − 3, hearts === 3, status 'running' */ });
test('early correct input is buffered and fires at the hold point', () => { /* at step 1 (jump) send 'jump' 10 u before the obstacle → no jump yet; at hold point jump starts; low obstacle cleared, tutorialStepDone emitted */ });
test('wrong input does not advance; right input does', () => { /* at step 0 send 'jump' → step still 0; send 'left' → tutorialStepDone emitted, timeScale 1 */ });
test('hits never cost hearts in tutorial', () => { /* build tutorial state with tutorial.timeScale 1 and step 0 marked satisfied, player in the block's lane; run 2 s → a 'hit' event is emitted, hearts === 3 */ });
test('sa step sets meter to 100 so hold works', () => { /* advance to step 4 → player.meter === 100 when its prompt fires */ });
test('completing all steps finishes and emits tutorialDone', () => { /* feed each step its expected command when prompted → status 'finished', events include tutorialDone */ });
```
(Each comment is the exact scenario and assertions to code.)
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat(logic): scripted tutorial with step machine`.

### Task 3: Theme rendering, decor, obstacle skins

**Files:**
- Create: `src/render/themes.ts`, `src/render/decor.ts`
- Modify: `src/render/scene.ts`, `src/render/obstacles.ts`

**Interfaces:**
- Consumes: `StageDef.theme`, `GameState.distance`.
- Produces: `type ThemeId = 'land' | 'dirt' | 'forest'`; `interface Theme { sky: number; fog: number; ground: number; stripEvery: number; strip: 'river' | 'mud' | 'swamp'; skins: Record<ObstacleKind, () => THREE.Object3D> }`; `export const THEMES: Record<ThemeId, Theme>` (values from decisions); `createDecor(scene, theme: Theme): { update(distance: number): void; dispose(): void }` (instanced, recycled ahead of the camera); `SceneView.setTheme(id: ThemeId): void` (disposes previous decor/skins); tutorial uses `land`.
- [ ] **Step 1:** Implement.
- [ ] **Step 2:** `npm run lint && npm test && npm run build` → PASS.
- [ ] **Step 3:** Playwright (Pixel 7, `?seed=3&len=300&stage=land|dirt|forest`): screenshot each theme incl. one water/mud/swamp strip and all 4 obstacle skins; switch theme 5× via debug and log `renderer.info.memory` → back to baseline ±10.
- [ ] **Step 4:** Commit `feat(render): land, dirt, forest themes with decor and skins`.

### Task 4: Stage select, flow, recommended badge, tutorial UI

**Files:**
- Create: `src/ui/stageSelect.ts`, `src/ui/tutorialPrompt.ts`
- Modify: `src/ui/select.ts` (S2 dino select gets `recommended?: DinoId`), `src/main.ts`, `index.html`

**Interfaces:**
- Consumes: `STAGES`, `STAGE_ORDER`, events `tutorialPrompt | tutorialStepDone | tutorialDone`.
- Produces: `createStageSelect(root, onPick: (id: StageId) => void): { show(): void; hide(): void }` (cards: name, duration "90 dtk", recommended dino icon, "Mulai di sini!" on Tutorial when `dr.tutorialDone` unset); `createTutorialPrompt(root): { show(text: string, gesture: 'swipe-lr' | 'swipe-up' | 'swipe-down' | 'tap' | 'hold' | null): void; hide(): void }` (big text + CSS-animated hand/arrow).
- Flow per decisions; `?stage=` debug param skips selects. End overlays add "Pilih stage". Tutorial finish sets `localStorage['dr.tutorialDone'] = '1'`.
- [ ] **Step 1:** Implement.
- [ ] **Step 2:** `npm run lint && npm test && npm run build` → PASS.
- [ ] **Step 3:** Playwright (Pixel 7): fresh storage → title → stage select shows "Mulai di sini!" on Tutorial → play the tutorial by sending each expected gesture/key → "Siap!" overlay → stage select no longer shows the hint; pick Stage 2 → dino select pre-selects T-Rex with "Rekomendasi" badge; pick Stego instead → run starts in dirt theme. No console errors.
- [ ] **Step 4:** Commit `feat: stage select, recommended dino, tutorial prompts`; push; PR to `development`. tangbin plays the tutorial and all 3 stages on phone with `?fps=1` (≥ 30 fps in forest wave 3).

---

## Self-review notes
- Spec coverage: tutorial + 3 named stages with river/green land, mud lake/desert, swamp/forest (T1, T3); 90–180 s (T1); rising difficulty (T1 mix, length, `pDouble`); recommended but free dino choice (T1, T4); readable without sound (T4 prompts + gesture icons).
- Missions, stars, unlocks and save are Sprint 5; `stageId` on `GameState` is the hook they need.
