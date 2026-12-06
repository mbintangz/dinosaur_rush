# Dinosaur Rush — Sprint 3: Waves, Danger, Meteor-Dust Chaser Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every stage runs as 3 waves with obstacle density ×1 / ×2 / ×3; wave 3 turns dangerous (red sky, falling meteors, a meteor-dust cloud closing in from behind); losing all hearts restarts the current wave, not the stage.

**Architecture:** Waves are derived from `stageLength` (thirds) in pure logic: `src/logic/waves.ts` defines wave bounds and densities, `track.ts` generates per-wave rows, `game.ts` tracks wave index, a wave-start snapshot for retries, and the chaser gap. Render reads `waveIndex`, `chaserGap` and events; no gameplay in render.

**Tech Stack:** unchanged (Vite 8, TypeScript ~6.0.3, Three.js 0.187, Vitest 5, ESLint 10).

**Spec:** `docs/superpowers/specs/2026-12-06-dinosaur-rush-design.md` (5.4 stages & waves, 5.5 danger readable without sound, 5.6 hearts & retry-from-wave, 5.8 chaser).

**Depends on:** Sprint 2 merged (`rock`, attacks, `brokenIds`, SA meter, `countdown` status from the S1 QA fix). Branch from `development` after it.

## Decisions made by Rukia (SA) for this sprint

- **Wave bounds:** wave *i* covers `[i·L/3, (i+1)·L/3)` of `stageLength` L. The first 30 units of the stage and the first **20 units of each later wave** have no obstacles ("breather" while the "Wave N!" banner shows). Last 30 units of the stage stay empty (existing rule).
- **Density (obstacles per 100 units, target ±20 %):** wave 1 ≈ 6, wave 2 ≈ 12, wave 3 ≈ 18 — the user's ×1/×2/×3.
  - Wave 1: row gap 16–22 units, 2 obstacles in a row with p = 0.15.
  - Wave 2: row gap 11–14, p(2) = 0.5.
  - Wave 3: row gap 8–10, p(2) = 0.75.
  - Hard floor: row gap ≥ 8 units (> invulnerability distance 5, Urahara's S1 note) and every row keeps ≥ 1 lane free of `block` and `rock`.
- **Speed** stays `runSpeed` 10 in all waves (difficulty comes from density only, so kids can still read the track).
- **Retry from wave:** hearts reach 0 → status `'waveFailed'` (not `'gameover'`), overlay "Coba lagi dari Wave N" → `retryWave` restores the snapshot taken at that wave's start (distance = wave start, hearts 3, SA meter as it was, obstacles of that wave and later un-broken / un-hit), then the 3-2-1 countdown. No limit on retries in v1. `'gameover'` stays in the type for later modes but is not emitted any more.
- **Meteor-dust chaser (wave 3 only):** `chaserGap` (units between cloud front and dino) starts at **12** when wave 3 begins; cloud speed = `runSpeed`. Every step `chaserGap += (dinoSpeed − runSpeed)·dt`, capped at 12 — so a stumble (×0.5 for 1 s) costs 5 units, a Bronto/Stego dash wins some back. `chaserGap ≤ 0` → event `'caught'`: lose 1 heart (normal stumble), gap resets to 8. SA invulnerability does not stop the cloud but SA breaks keep speed up. Outside wave 3 the chaser is inactive (`chaserGap = null`).
- **Danger look (wave 3, readable without sound):** sky and fog lerp to orange-red over 1.5 s; 6–10 meteors streak across the background sky (decor only, pooled); dust cloud is a wall of billowing grey-brown puffs behind the dino, visible in camera when gap < 12; red edge vignette pulses faster as gap shrinks (< 5 units = fast pulse); light camera shake on wave start; `navigator.vibrate?.([100, 50, 100])` on wave-3 start and on `caught`.
- **HUD:** progress bar split into 3 segments with wave pips; banner "Wave 2!" / "Wave 3! AWAS METEOR!" for 1.5 s at each wave start (wave 1 banner merges with the "Gas!" start).

## Global Constraints

- `src/logic/**` stays pure (ESLint rule).
- Readable without sound: danger, chaser distance and wave changes all have visual cues.
- 60 fps target / 30 fps floor on mid-range Android: meteors and dust puffs are pooled (meteors ≤ 10, puffs ≤ 24), no shadows, no post-processing passes (vignette is a CSS overlay).
- Track generation stays deterministic per seed (retry shows the same obstacles).

## Review Focus

1. **Wave 3 too dense to survive** — expected: every row still has a passable lane and row gap ≥ 8; proven over 500 seeds. Test in Task 1.
2. **Retry restores exactly the wave start** — expected: obstacles broken/hit after the wave start come back; ones before stay gone; meter equals the snapshot. Test in Task 2.
3. **Hit + caught in the same step** — expected: at most one heart lost per step (stumble invulnerability covers `caught`). Test in Task 3.
4. **Pause/countdown during wave 3** — expected: `chaserGap` frozen while not `running`. Test in Task 3.
5. **Short debug stages (`?len=100`)** — expected: waves still split in thirds, breathers clamp so a wave never has negative obstacle space; no crash. Test in Task 1.

---

### Task 1: Wave model and per-wave track generation

**Files:**
- Create: `src/logic/waves.ts`
- Modify: `src/logic/track.ts`
- Test: `tests/logic/waves.test.ts`, update `tests/logic/track.test.ts`

**Interfaces:**
- Produces (`waves.ts`): `type WaveIndex = 0 | 1 | 2`; `interface WaveSpec { gapMin: number; gapMax: number; pDouble: number }`; `export const WAVES: readonly [WaveSpec, WaveSpec, WaveSpec]` (values from decisions); `export const WAVE_BREATHER = 20`; `waveBounds(stageLength: number, i: WaveIndex): { start: number; end: number }`; `waveAt(stageLength: number, distance: number): WaveIndex`.
- Produces (`track.ts`): `generateTrack(seed, length)` keeps its signature; each row's `Obstacle` gains `wave: WaveIndex`. Rows in wave *i* start at `max(start + (i === 0 ? 30 : WAVE_BREATHER), …)` and stop at `min(end, length − 30)`; if that range is empty the wave has no rows.

- [ ] **Step 1: Write failing tests**
```ts
const per100 = (obs: Obstacle[], i: WaveIndex, L: number) => { const { start, end } = waveBounds(L, i); return obs.filter(o => o.wave === i).length / ((end - start) / 100); };
test('density ≈ 6 / 12 / 18 per 100 units (avg of 200 seeds, ±20%)', () => {
  const avg = (i: WaveIndex) => Array.from({ length: 200 }, (_, s) => per100(generateTrack(s + 1, 900), i, 900)).reduce((a, b) => a + b) / 200;
  expect(avg(0)).toBeGreaterThan(4.8); expect(avg(0)).toBeLessThan(7.2);
  expect(avg(1)).toBeGreaterThan(9.6); expect(avg(1)).toBeLessThan(14.4);
  expect(avg(2)).toBeGreaterThan(14.4); expect(avg(2)).toBeLessThan(21.6);
});
test('row gap ≥ 8 and every row has a lane free of block/rock (500 seeds)', () => {
  for (let s = 1; s <= 500; s++) { const rows = [...Map.groupBy(generateTrack(s, 900), o => o.z).entries()].sort((a, b) => a[0] - b[0]);
    rows.forEach(([z, row], k) => { expect(row.filter(o => o.kind === 'block' || o.kind === 'rock').length).toBeLessThan(3); if (k) expect(z - rows[k - 1][0]).toBeGreaterThanOrEqual(8); }); }
});
test('breather: no obstacles in first 20 units of waves 2 and 3', () => { const o = generateTrack(9, 900); expect(o.some(x => (x.z >= 300 && x.z < 320) || (x.z >= 600 && x.z < 620))).toBe(false); });
test('waveAt splits in thirds', () => { expect(waveAt(900, 299)).toBe(0); expect(waveAt(900, 300)).toBe(1); expect(waveAt(900, 899)).toBe(2); });
test('tiny stage does not crash and stays in bounds', () => { const o = generateTrack(3, 100); for (const x of o) { expect(x.z).toBeGreaterThanOrEqual(30); expect(x.z).toBeLessThanOrEqual(70); } });
```
- [ ] **Step 2:** `npx vitest run tests/logic/waves.test.ts tests/logic/track.test.ts` → FAIL.
- [ ] **Step 3:** Implement `waves.ts`; rework the row loop in `track.ts` to iterate waves with their `WaveSpec` (kind weights from S2 unchanged). Update the S1/S2 track tests whose numbers assumed a single gap range (S1 "rows are 14–22 apart" becomes the wave-1-only check).
- [ ] **Step 4:** Re-run → PASS; `npm test` → PASS.
- [ ] **Step 5:** Commit `feat(logic): three waves with x1/x2/x3 density`.

### Task 2: Wave state, wave events, retry from wave

**Files:**
- Modify: `src/logic/game.ts`
- Test: `tests/logic/waves-game.test.ts`

**Interfaces:**
- Consumes: `waveAt`, `waveBounds`.
- Produces: `Status` adds `'waveFailed'`; `GameEvent.type` adds `'waveStart' | 'waveFailed'` with `wave?: WaveIndex`; `GameState` adds `wave: WaveIndex` and `waveSnapshot: { wave: WaveIndex; distance: number; meter: number; hitIds: ReadonlySet<number>; brokenIds: ReadonlySet<number>; passedCount: number }`; `retryWave(s: GameState): GameState` (returns state at snapshot with hearts = `maxHearts`, timers cleared, status `'countdown'`).
- Rules: when `waveAt(distance)` increases, emit `waveStart` (once per wave, also for wave 0 on the first running step) and take a new snapshot; hearts 0 → status `'waveFailed'` + event `waveFailed` (replaces the S1 `gameover` emission); `retryWave` only valid from `'waveFailed'` (else returns `s` unchanged).

- [ ] **Step 1: Write failing tests**
```ts
test('emits waveStart 0,1,2 once each over a full clean run', () => { /* obstacles: [] ; step until finished; collect waveStart waves → [0,1,2] */ });
test('hearts 0 in wave 2 → waveFailed; retry restores wave-2 start', () => {
  // set state at distance 310 (wave 1 index) with snapshot taken, meter 40, one obstacle broken at z 305 (after start) and one at z 200 (before)
  // force hearts to 1 and run into a block → status 'waveFailed', events include waveFailed with wave 1
  // const r = retryWave(state): r.distance === 300; r.player.hearts === 3; r.player.meter === 40; r.brokenIds.has(id@305) === false; r.brokenIds.has(id@200) === true; r.status === 'countdown'
});
test('retryWave is a no-op when not waveFailed', () => { const s = createGame(1); expect(retryWave(s)).toBe(s); });
test('no gameover event is emitted any more', () => { /* hearts 1 → hit → events contain waveFailed, not gameover */ });
```
(Write each body exactly as its comment states; values are the assertions.)
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Snapshot sets are the sets as they were at wave start (immutable sets make this a reference copy).
- [ ] **Step 4:** `npm test` → PASS (update the S1 test that expected `'gameover'` to expect `'waveFailed'`).
- [ ] **Step 5:** Commit `feat(logic): wave state and retry from wave`.

### Task 3: Meteor-dust chaser

**Files:**
- Create: `src/logic/chaser.ts`
- Modify: `src/logic/game.ts`
- Test: `tests/logic/chaser.test.ts`

**Interfaces:**
- Produces (`chaser.ts`): `export const CHASER = { startGap: 12, maxGap: 12, resetGap: 8 } as const`; `stepChaser(gap: number, dinoSpeed: number, dt: number): { gap: number; caught: boolean }` (pure: `gap + (dinoSpeed − runSpeed)·dt`, clamp to `maxGap`; `≤ 0` → `caught`, gap = `resetGap`).
- Produces (`game.ts`): `GameState.chaserGap: number | null` (null outside wave 2 index); `GameEvent.type` adds `'caught'`; on `waveStart` of wave index 2 set `chaserGap = CHASER.startGap`; `caught` applies a normal hit (heart −1, stumble) unless already stumbling or SA-invulnerable-and-stumbling — i.e. reuse the existing hit path so one step costs at most one heart. Snapshot for wave 3 retry restores `chaserGap = startGap`.

- [ ] **Step 1: Write failing tests**
```ts
test('steady running keeps gap at max', () => { expect(stepChaser(12, 10, 1).gap).toBe(12); });
test('stumble speed closes 5 units per second', () => { expect(stepChaser(12, 5, 1).gap).toBeCloseTo(7); });
test('dash cannot exceed max gap', () => { expect(stepChaser(10, 16, 1).gap).toBe(12); });
test('caught resets to 8', () => { expect(stepChaser(1, 5, 1)).toEqual({ gap: 8, caught: true }); });
test('chaser inactive before wave 3, starts at 12 in wave 3', () => { /* run clean from 0 to 590 → chaserGap null; to 610 → 12 */ });
test('hit + caught in same step costs one heart', () => { /* wave-3 state, chaserGap 0.01, block in lane at hit range, player stumbling false → one step → hearts −1 exactly */ });
test('gap frozen while paused/countdown', () => { /* status 'paused', stepGame → chaserGap unchanged */ });
```
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement `chaser.ts` and integrate into `stepGame` after the speed is known.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat(logic): meteor-dust chaser in wave 3`.

### Task 4: Danger visuals, dust cloud, wave HUD, retry overlay

**Files:**
- Create: `src/render/danger.ts`, `src/render/dust.ts`
- Modify: `src/render/scene.ts`, `src/ui/hud.ts`, `src/main.ts`, `index.html` (vignette element + CSS)

**Interfaces:**
- Consumes: `GameState.{wave, chaserGap, status}`, events `waveStart | waveFailed | caught`, `retryWave`.
- Produces: `createDanger(scene, renderer): { setLevel(t: number /*0..1*/): void; update(dt: number): void }` (lerps sky/fog colours to orange-red `#ff6a3d` / fog `#c2452d` and spawns pooled background meteors while level > 0); `createDust(scene): { update(gap: number | null, dinoZ: number, dt: number): void }` (≤ 24 billboard puffs placed `gap` units behind the dino across all 3 lanes; hidden when `gap` is null); HUD `setWave(i: WaveIndex)`, `banner(text: string)`, `setVignette(intensity: number /*0..1*/, pulseHz: number)`.
- Wiring in `main.ts`: `waveStart` → `hud.banner('Wave 2!')` / `hud.banner('Wave 3! AWAS METEOR!')` + for wave 3 `danger.setLevel(1)` over 1.5 s, camera shake 0.4 s, vibrate `[100,50,100]`; vignette intensity = `1 − gap/12`, pulse 1 Hz (gap ≥ 5) or 3 Hz (gap < 5); `caught` → existing hit FX + vibrate `[100,50,100]`; `waveFailed` → overlay `{ title: 'Coba lagi!', subtitle: 'Mulai lagi dari Wave N', button: 'Ulangi wave', onPress: () => { state = retryWave(state); view.resetTo(state); } }` plus secondary "Ganti dino" (from S2) which restarts the whole stage with the new dino.
- Progress bar: 3 segments with a gap between, current wave segment brighter; pip per wave.

- [ ] **Step 1:** Implement files above (`view.resetTo(state)` = reposition dino/obstacle views to the restored state; reuse `reset` internals).
- [ ] **Step 2:** `npm run lint && npm test && npm run build` → PASS.
- [ ] **Step 3:** Playwright (Pixel 7, `vite preview`, `?seed=7&len=300`): screenshot each wave banner; in wave 3 screenshot red sky + meteors + dust cloud visible behind dino; force a hit sequence (debug `?hearts=1`, read only in `main.ts`) → "Coba lagi dari Wave 3" → retry starts at wave 3 with countdown. No console errors.
- [ ] **Step 4:** Commit `feat: wave hud, danger effect, dust chaser, retry overlay`; push; PR to `development`. tangbin checks on phone with `?fps=1`: ≥ 30 fps in wave 3.

---

## Self-review notes
- Spec coverage: 3 waves ×1/×2/×3 (T1); wave 3 danger effect readable without sound (T4 sky, meteors, vignette, shake, vibrate); hearts + retry from wave (T2, T4); meteor-dust chaser visible in wave 3 (T3, T4); stage length still 90 s (900 units) — S4 sets per-stage lengths 900–1800 for 90–180 s and waves scale automatically.
- Task 2/3 test bodies are given as exact assertion lists in comments; the implementer turns each into code with those values.
