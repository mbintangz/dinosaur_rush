# Dinosaur Rush — Sprint 1: Core Runner Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A playable vertical slice on the GitHub Pages link: a chunky placeholder Bronto auto-runs on 3 lanes, the player swipes to change lane / jump / duck, hits cost hearts, and reaching the finish line shows a "Tamat!" screen.

**Architecture:** Pure, framework-free game logic in `src/logic/` (fully unit-tested, no Three.js imports) is stepped by a fixed loop in `src/main.ts`; `src/render/` only reads logic state and draws it with Three.js; `src/input/` turns touch/keyboard into a small `Command` union. Logic never reads the DOM, render never mutates state.

**Tech Stack:** Vite 8, TypeScript ~6.0.3 (typescript-eslint 8.74 supports `<6.1`), Three.js 0.187, Vitest 5, ESLint 10 + typescript-eslint 8.74. Node 22 (matches CI).

**Spec:** `docs/superpowers/specs/2026-12-06-dinosaur-rush-design.md`

## Scope of this plan (Sprint 1 of v1)

v1 is split into one plan per sprint. This plan is Sprint 1 only. Later plans (not written yet): S2 dino roster + BA/SA + breakable obstacles + SA meter; S3 waves (x1/x2/x3), danger effect, meteor-dust chaser, restart-from-wave; S4 three themed stages + tutorial; S5 missions, stars, unlocks, local save, stage map; S6 original assets (glTF) + audio + polish/perf pass.

## Global Constraints

- Portrait, one thumb; touch + keyboard (PC: arrows/WASD; Space = BA, Shift = SA — BA/SA only parsed in S1, not used).
- Target 60 fps on mid-range Android (~4 GB RAM, ~3 yrs old); floor 30 fps.
- 3 lanes; auto-run; 3 hearts; stumble on hit.
- Must be readable without sound: hits shown visually + `navigator.vibrate` where available.
- No blood/realistic violence; stylized chunky 3D, bright colours.
- Vite `base: './'` so the build works under the GitHub Pages sub-path.
- `src/logic/**` must not import `three` or touch `window`/`document`.
- Git: branch from `development`, PR back to `development`; CI runs `npm ci`, `lint`, `test`, `build`.

## Review Focus

1. **Lane change while airborne/ducking** — expected: allowed, dino keeps jump/duck arc. Test in Task 2.
2. **Overlapping an obstacle for several frames** — expected: exactly one heart lost (invulnerable while stumbling). Test in Task 4.
3. **Phone locked / tab hidden then resumed** — expected: game pauses, no giant `dt` teleport through obstacles. `dt` clamp test in Task 4; pause on `visibilitychange` in Task 6.
4. **Swipe beyond edge lane** — expected: dino stays on edge lane. Test in Task 2.
5. **Generator blocks all 3 lanes with "block" obstacles** — expected: never; at least one lane is always passable. Test in Task 3.

---

### Task 1: Project scaffold (Vite + TS + Vitest + ESLint)

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `eslint.config.js`, `src/main.ts` (stub), `tests/smoke.test.ts`
- Modify: `index.html` (replace placeholder with `<canvas id="game">` + `<div id="hud">`, load `/src/main.ts` as module)

**Interfaces:**
- Produces: scripts `dev`, `build` (`tsc --noEmit && vite build`), `test` (`vitest run`), `lint` (`eslint .`).

- [ ] **Step 1:** `npm init -y`, then `npm i three@0.187.0` and `npm i -D vite@^8.4.1 typescript@~6.0.3 vitest@^5.1.2 eslint@^10.16.0 typescript-eslint@^8.74.0 @types/three@0.187.0`.
- [ ] **Step 2:** `vite.config.ts` with `base: './'`; `tsconfig.json` strict, `module: ESNext`, `moduleResolution: bundler`, `include: ["src","tests"]`; `eslint.config.js` = `tseslint.configs.recommended` plus a `no-restricted-imports` rule forbidding `three` inside `src/logic/**`.
- [ ] **Step 3:** `index.html`: viewport `width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no`; body CSS `margin:0; overflow:hidden; touch-action:none; overscroll-behavior:none`.
- [ ] **Step 4:** `tests/smoke.test.ts`: `expect(1 + 1).toBe(2)`.
- [ ] **Step 5:** Run `npm run lint && npm test && npm run build` → all pass, `dist/index.html` exists.
- [ ] **Step 6:** Commit `chore: scaffold vite + ts + three + vitest`.

### Task 2: Config + player state (lanes, jump, duck)

**Files:**
- Create: `src/logic/config.ts`, `src/logic/player.ts`
- Test: `tests/logic/player.test.ts`

**Interfaces:**
- Produces:
  - `config.ts`: `export const CONFIG = { laneX: [-2, 0, 2], runSpeed: 10, jumpDuration: 0.6, jumpHeight: 1.6, duckDuration: 0.6, stumbleDuration: 1.0, stumbleSpeedFactor: 0.5, maxHearts: 3, stageLength: 900, maxDt: 0.05 } as const` (stageLength 900 at 10 u/s ≈ 90 s, spec minimum).
  - `player.ts`: `type Lane = 0 | 1 | 2`; `type Command = 'left' | 'right' | 'jump' | 'duck' | 'ba' | 'sa'`; `interface PlayerState { lane: Lane; jumpT: number | null; duckT: number | null; stumbleT: number | null; hearts: number }`; `createPlayer(): PlayerState` (lane 1, hearts 3, timers null); `applyCommand(p: PlayerState, c: Command): PlayerState`; `updatePlayer(p: PlayerState, dt: number): PlayerState`; `playerHeight(p: PlayerState): number` (0 on ground, sine arc while jumping: `jumpHeight * sin(π * jumpT / jumpDuration)`); `isDucking(p): boolean`; `isAirborne(p): boolean` (height > 0.5).

- [ ] **Step 1: Write failing tests**
```ts
test('starts in middle lane with 3 hearts', () => { const p = createPlayer(); expect(p.lane).toBe(1); expect(p.hearts).toBe(3); });
test('left/right clamp at edges', () => {
  let p = createPlayer(); p = applyCommand(applyCommand(applyCommand(p,'left'),'left'),'left'); expect(p.lane).toBe(0);
  p = applyCommand(applyCommand(applyCommand(p,'right'),'right'),'right'); expect(p.lane).toBe(2);
});
test('jump arcs and lands after jumpDuration', () => {
  let p = applyCommand(createPlayer(),'jump'); p = updatePlayer(p, 0.3);
  expect(playerHeight(p)).toBeCloseTo(1.6, 1); p = updatePlayer(p, 0.31); expect(playerHeight(p)).toBe(0); expect(p.jumpT).toBeNull();
});
test('no double jump while airborne', () => { let p = updatePlayer(applyCommand(createPlayer(),'jump'),0.2); const t = p.jumpT; p = applyCommand(p,'jump'); expect(p.jumpT).toBe(t); });
test('lane change allowed mid-jump keeps arc', () => { let p = updatePlayer(applyCommand(createPlayer(),'jump'),0.2); p = applyCommand(p,'left'); expect(p.lane).toBe(0); expect(p.jumpT).toBeCloseTo(0.2); });
test('duck lasts duckDuration; duck while airborne cancels jump (fast-fall)', () => {
  let p = applyCommand(createPlayer(),'duck'); expect(isDucking(p)).toBe(true); p = updatePlayer(p,0.61); expect(isDucking(p)).toBe(false);
  p = applyCommand(updatePlayer(applyCommand(createPlayer(),'jump'),0.2),'duck'); expect(p.jumpT).toBeNull(); expect(isDucking(p)).toBe(true);
});
test('ba/sa are no-ops in sprint 1', () => { const p = createPlayer(); expect(applyCommand(p,'ba')).toEqual(p); });
```
- [ ] **Step 2:** `npx vitest run tests/logic/player.test.ts` → FAIL (module not found).
- [ ] **Step 3:** Implement `config.ts` and `player.ts` as pure functions returning new objects.
- [ ] **Step 4:** Re-run → PASS.
- [ ] **Step 5:** Commit `feat(logic): player lanes, jump, duck`.

### Task 3: Seeded track generator with fair obstacles

**Files:**
- Create: `src/logic/rng.ts`, `src/logic/track.ts`
- Test: `tests/logic/track.test.ts`

**Interfaces:**
- Produces:
  - `rng.ts`: `createRng(seed: number): () => number` (mulberry32, returns [0,1)).
  - `track.ts`: `type ObstacleKind = 'block' | 'low' | 'high'` (block = change lane, low = jump over, high = duck under); `interface Obstacle { id: number; lane: Lane; z: number; kind: ObstacleKind }`; `generateTrack(seed: number, length: number): Obstacle[]` — rows every 14–22 units starting at z = 30, ending ≥ 30 before `length`; each row has 1–2 obstacles; obstacles sorted by z.

- [ ] **Step 1: Write failing tests**
```ts
test('deterministic per seed', () => { expect(generateTrack(42, 900)).toEqual(generateTrack(42, 900)); });
test('no obstacles in first 30 or last 30 units', () => { for (const o of generateTrack(7, 900)) { expect(o.z).toBeGreaterThanOrEqual(30); expect(o.z).toBeLessThanOrEqual(870); } });
test('every row leaves at least one lane without a block', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const rows = Map.groupBy(generateTrack(seed, 900), o => o.z);
    for (const row of rows.values()) expect(row.filter(o => o.kind === 'block').length).toBeLessThan(3);
  }
});
test('rows are 14-22 units apart', () => { const zs = [...new Set(generateTrack(3, 900).map(o => o.z))]; for (let i = 1; i < zs.length; i++) { expect(zs[i]-zs[i-1]).toBeGreaterThanOrEqual(14); expect(zs[i]-zs[i-1]).toBeLessThanOrEqual(22); } });
test('all three kinds appear', () => { const kinds = new Set(generateTrack(5, 900).map(o => o.kind)); expect(kinds).toEqual(new Set(['block','low','high'])); });
```
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Rows never contain the same lane twice; with ≤2 obstacles per row the all-blocked case is already impossible — keep the test as the guard for S3 when density rises.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(logic): seeded fair track generator`.

### Task 4: Game state, collision, hearts, finish

**Files:**
- Create: `src/logic/game.ts`
- Test: `tests/logic/game.test.ts`

**Interfaces:**
- Consumes: Task 2 player API, Task 3 `generateTrack`, `CONFIG`.
- Produces: `type Status = 'running' | 'paused' | 'gameover' | 'finished'`; `interface GameEvent { type: 'hit' | 'gameover' | 'finished' }`; `interface GameState { seed: number; stageLength: number; distance: number; player: PlayerState; obstacles: Obstacle[]; status: Status; hitIds: Set<number> }`; `createGame(seed: number, stageLength = CONFIG.stageLength): GameState`; `stepGame(s: GameState, dt: number, commands: Command[]): { state: GameState; events: GameEvent[] }`; `progress(s): number` (distance / s.stageLength, clamped 0..1).
- Rules: dt clamped to `CONFIG.maxDt`; speed = runSpeed × (stumbleSpeedFactor while stumbling); collision when obstacle lane = player lane and |o.z − distance| < 0.8 and not avoided (`low` avoided if airborne, `high` avoided if ducking, `block` never); no hit while `stumbleT` active; each obstacle id hits at most once; hearts 0 → `gameover`; distance ≥ s.stageLength → `finished`; non-running status ignores step.

- [ ] **Step 1: Write failing tests** (build fixtures by setting `obstacles` directly)
```ts
const withObs = (kind: ObstacleKind, lane: Lane = 1) => ({ ...createGame(1), obstacles: [{ id: 1, lane, z: 5, kind }] });
const run = (s, secs, cmds: Command[] = []) => { let ev = []; let r = stepGame(s, 0.016, cmds); ev.push(...r.events); for (let t = 0.016; t < secs; t += 0.016) { r = stepGame(r.state, 0.016, []); ev.push(...r.events); } return { state: r.state, events: ev }; };
test('running into a block costs exactly one heart', () => { const r = run(withObs('block'), 1); expect(r.state.player.hearts).toBe(2); expect(r.events.filter(e => e.type==='hit')).toHaveLength(1); });
test('jump clears low, duck clears high', () => {
  let s = run(withObs('low'), 0.35).state; s = run(s, 0.6, ['jump']).state; expect(s.player.hearts).toBe(3);
  let h = run(withObs('high'), 0.35).state; h = run(h, 0.6, ['duck']).state; expect(h.player.hearts).toBe(3);
});
test('changing lane avoids block', () => { expect(run(withObs('block'), 1, ['left']).state.player.hearts).toBe(3); });
test('huge dt is clamped (no tunnelling)', () => { const r = stepGame(withObs('block'), 10, []); expect(r.state.distance).toBeCloseTo(0.5); });
test('third hit → gameover, further steps do nothing', () => {
  let s = { ...createGame(1), player: { ...createPlayer(), hearts: 1 }, obstacles: [{ id: 1, lane: 1 as Lane, z: 2, kind: 'block' as const }] };
  const r = run(s, 1); expect(r.state.status).toBe('gameover'); expect(r.events.some(e => e.type==='gameover')).toBe(true);
  expect(stepGame(r.state, 0.016, []).state.distance).toBe(r.state.distance);
});
test('reaching stageLength finishes', () => { const s = { ...createGame(1), obstacles: [], distance: 899.95 }; const r = stepGame(s, 0.016, []); expect(r.state.status).toBe('finished'); expect(progress(r.state)).toBe(1); });
```
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement `game.ts`.
- [ ] **Step 4:** Run → PASS; also `npm test` (all) → PASS.
- [ ] **Step 5:** Commit `feat(logic): game loop state, collisions, hearts, finish`.

### Task 5: Input — gestures and keyboard

**Files:**
- Create: `src/input/gestures.ts`, `src/input/input.ts`
- Test: `tests/input/gestures.test.ts`

**Interfaces:**
- Produces:
  - `gestures.ts` (pure): `interface Touch1 { x: number; y: number; t: number }`; `classifyGesture(start: Touch1, end: Touch1): Command | null` — swipe if distance ≥ 30 px (dominant axis; up = jump, down = duck, left/right = lane); else tap (< 15 px, duration < 250 ms) = `'ba'`; else hold (≥ 350 ms, < 15 px) = `'sa'`; else null. `keyToCommand(key: string): Command | null` — ArrowLeft/a → left, ArrowRight/d → right, ArrowUp/w → jump, ArrowDown/s → duck, ' ' → ba, Shift → sa.
  - `input.ts`: `createInput(target: HTMLElement): { drain(): Command[]; dispose(): void }` — pointer events (pointerdown/up, `preventDefault`, ignores multi-touch), keydown; queues commands.

- [ ] **Step 1: Write failing tests**
```ts
const T = (x: number, y: number, t: number) => ({ x, y, t });
test('swipes', () => {
  expect(classifyGesture(T(100,100,0), T(160,105,120))).toBe('right');
  expect(classifyGesture(T(100,100,0), T(40,90,120))).toBe('left');
  expect(classifyGesture(T(100,100,0), T(105,40,120))).toBe('jump');
  expect(classifyGesture(T(100,100,0), T(95,170,120))).toBe('duck');
});
test('tap = ba, hold = sa, in-between = null', () => {
  expect(classifyGesture(T(0,0,0), T(3,3,100))).toBe('ba');
  expect(classifyGesture(T(0,0,0), T(3,3,500))).toBe('sa');
  expect(classifyGesture(T(0,0,0), T(20,0,300))).toBeNull();
});
test('keys', () => { expect(keyToCommand('a')).toBe('left'); expect(keyToCommand('ArrowUp')).toBe('jump'); expect(keyToCommand('Shift')).toBe('sa'); expect(keyToCommand('x')).toBeNull(); });
```
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement both files (`input.ts` is DOM glue, verified manually in Task 6).
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(input): swipe/tap/hold and keyboard commands`.

### Task 6: Three.js renderer, HUD, main loop, deploy check

**Files:**
- Create: `src/render/scene.ts`, `src/render/dino.ts`, `src/render/obstacles.ts`, `src/ui/hud.ts`
- Modify: `src/main.ts`, `index.html` (HUD + overlay markup/CSS)

**Interfaces:**
- Consumes: `createGame`, `stepGame`, `progress`, `playerHeight`, `isDucking`, `CONFIG.laneX`, `createInput`.
- Produces: `createScene(canvas: HTMLCanvasElement): { render(s: GameState, dt: number): void; resize(): void }`; `createDino(): THREE.Group` (chunky Bronto from primitives: capsule body, long neck, round head, 4 stubby legs, bright green, `MeshToonMaterial`); `createObstacleView(scene: THREE.Scene)` with `sync(obstacles: Obstacle[], distance: number)` that pools meshes per kind (block = grey boulder, low = brown log, high = green vine arch) and hides ones > 60 units ahead or > 5 behind; `createHud(root: HTMLElement): { update(s: GameState): void; showOverlay(text: 'Tamat!' | 'Coba lagi!', onRestart: () => void): void }`.
- Rules: camera behind/above dino looking forward, portrait-friendly FOV 60; dino x lerps to lane x (~0.12 s); 1 directional light, no shadows (perf), `renderer.setPixelRatio(Math.min(devicePixelRatio, 2))`; ground = repeating stripe so speed is felt. On `hit`: dino flashes + camera shake 0.2 s + `navigator.vibrate?.(80)`. On `gameover` → overlay "Coba lagi!", on `finished` → "Tamat!", both with a restart button (new seed). `visibilitychange` hidden → status `paused`, visible → overlay "Lanjut" tap to resume. HUD: 3 hearts top-left, progress bar top.

- [ ] **Step 1:** Implement the files above; `main.ts` runs `requestAnimationFrame`, `stepGame(state, dt, input.drain())`, `scene.render`, `hud.update`, reacts to events.
- [ ] **Step 2:** `npm run lint && npm test && npm run build` → PASS.
- [ ] **Step 3:** Manual check via `npx vite preview` in a mobile-emulated browser (Playwright screenshot, 390×844): dino visible in middle lane, HUD shows 3 hearts; send ArrowLeft → dino moves left; run 95 s or set `?len=100` debug param (read only in `main.ts`, passed to `createGame` via an optional `stageLength` override) → "Tamat!" overlay.
- [ ] **Step 4:** Commit `feat: render core runner with hud and overlays`, push branch, open PR to `development`. After merge, verify the GitHub Pages URL loads on Android Chrome (tangbin) — FPS counter via `?fps=1` (debug only) shows ≥ 30.

---

## Self-review notes
- Spec coverage for S1: auto-run (T4), 3 lanes + swipe/keys (T2, T5), jump/duck (T2), hearts + stumble (T2, T4), finish (T4, T6), readable without sound + vibration (T6), portrait/one-thumb (T1, T6), perf baseline (T6), cartoon look (T6). Everything else is mapped to S2–S6 above.
- `stageLength` lives on `GameState` (T4) so the T6 `?len=` debug override needs no logic change.
