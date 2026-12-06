# Dinosaur Rush — Sprint 5: Missions, Stars, Unlocks, Save Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every stage has 3 regular and 2 special missions worth one star each; golden eggs to collect on the track; stars unlock stages and dinos; progress is saved on the device; a results screen and a stage map show it.

**Architecture:** Pure logic for eggs (`track.ts`/`game.ts`), mission evaluation (`src/logic/missions.ts`) and progression (`src/logic/progress.ts`, storage behind a tiny adapter so it is testable). UI reads results; nothing in render decides rewards.

**Tech Stack:** unchanged (Vite 8, TypeScript ~6.0.3, Three.js 0.187, Vitest 5, ESLint 10). Storage: `localStorage`.

**Spec:** `docs/superpowers/specs/2026-12-06-dinosaur-rush-design.md` (5.7 missions, stars, unlocks, local save; 5.6 hearts/retry).

**Depends on:** Sprint 4 merged (`StageDef`, `GameState.stageId`, stage select, tutorial). Branch from `development` after it.

## Decisions made by Rukia (SA) for this sprint

- **5 missions per stage, 1 star each (max 5 per stage, 15 total; tutorial gives no stars):**

| Stage | Regular 1 | Regular 2 | Regular 3 | Special 1 | Special 2 |
|---|---|---|---|---|---|
| land | Tamatkan stage | Kumpulkan 40 telur emas | Pecahkan 10 batu | Tamat tanpa tertabrak | Tamat pakai Bronto |
| dirt | Tamatkan stage | Kumpulkan 60 telur emas | Pecahkan 15 batu | Tamat tanpa tertabrak | Tamat pakai T-Rex |
| forest | Tamatkan stage | Kumpulkan 80 telur emas | Pecahkan 12 batu | Tamat tanpa tertabrak | Tamat pakai Stego |

  - Egg/rock missions count only if the stage is finished in that run (no partial credit).
  - "Tanpa tertabrak" = zero `hit` and zero `caught` events in the whole run, **including waves that were retried** (a retry does not clear it).
  - Stars are best-ever: a later worse run never removes a star.
- **Golden eggs:** placed in trails of 5 (spacing 2 u) in lanes that are empty in the rows around them; collected when in the same lane and |Δz| < 0.8 at any height (kids friendly). Count placed ≈ 1.6× the mission target (land ~64, dirt ~96, forest ~128) so the target needs ~60 % collection. Eggs give no meter (S2 meter rules unchanged). Retry restores egg/rock counters and collected eggs to the wave snapshot.
- **Unlocks (by total stars):** stages — land always open, dirt at 3★, forest at 6★; dinos — Bronto always, T-Rex at 2★, Stego at 5★ (each recommended dino unlocks before its stage). Tutorial always open. A locked card shows 🔒 + "Butuh N★".
- **Save:** `localStorage['dr.save.v1']` = `{ version: 1, stars: Record<'land'|'dirt'|'forest', boolean[5]>, tutorialDone: boolean, lastDino: DinoId, bestEggs: Record<…, number> }`. Migrates the S2/S4 keys `dr.dino` and `dr.tutorialDone` on first load, then deletes them. Corrupt JSON → back it up to `dr.save.corrupt` and start fresh (never crash). Writes happen only on stage finish and on settings change.
- **Results screen** after "Tamat!": 5 mission rows with ✓/✗, new stars pop in one by one (0.3 s each, vibrate 20 ms each), eggs/rocks counters, then any unlock banner ("T-Rex terbuka!") and buttons "Lanjut" (map) / "Main lagi". On `waveFailed` nothing is saved.
- **Stage map:** S4 stage select becomes a vertical path: Tutorial → Land → Dirt → Forest nodes, each with ★ count (0–5), lock state, recommended dino icon; total ★ at the top.
- **Missions visible before and during a run:** mission list on the dino-select screen for the chosen stage and on the pause overlay, with live counters (🥚 23/40, 🪨 4/10).

## Global Constraints

- `src/logic/**` stays pure; `progress.ts` talks to storage only through `interface KV { get(k: string): string | null; set(k: string, v: string): void; remove(k: string): void }`.
- No network, no accounts (spec non-goals).
- 60 fps target / 30 fps floor: eggs are one `InstancedMesh` (≤ 150 instances) with a spin animation via instance matrix updates only for visible ones.
- Readable without sound: collection shows a sparkle + counter bump; star awards animate.

## Review Focus

1. **Corrupt or old save data** — expected: no crash, fresh save, corrupt copy kept. Test in Task 3.
2. **Retry then finish** — expected: egg/rock counts equal what was collected in the successful attempt of each wave, not double-counted; "no hit" still false if any earlier attempt was hit. Test in Task 1 and Task 2.
3. **Worse run after a better one** — expected: stars never decrease. Test in Task 3.
4. **Threshold crossing** — expected: finishing land with 3★ unlocks dirt and T-Rex in the same results screen. Test in Task 3.
5. **Eggs never placed on obstacles** — expected: no egg within 1.5 u of an obstacle in the same lane (500 seeds). Test in Task 1.

---

### Task 1: Golden eggs (placement, collection, retry snapshot)

**Files:**
- Modify: `src/logic/track.ts`, `src/logic/game.ts`
- Test: `tests/logic/eggs.test.ts`

**Interfaces:**
- Produces: `interface Egg { id: number; lane: Lane; z: number }`; `generateEggs(seed: number, obstacles: Obstacle[], length: number, count: number): Egg[]` (separate RNG stream `seed ^ 0x9e3779b9` so obstacle tracks stay identical to S4); `StageDef.eggCount` (land 64, dirt 96, forest 128; tutorial 0); `GameState` adds `eggs: readonly Egg[]`, `collected: ReadonlySet<number>`, `runStats: { eggs: number; rocks: number; hits: number }`; `GameEvent.type` adds `'egg'` with `eggId`. `rocks` counts `rock` obstacles broken by any attack; `hits` counts `hit` + `caught` and is **not** restored by `retryWave` (eggs/rocks/collected are).
- [ ] **Step 1: Write failing tests**
```ts
test('egg count matches stage and trails of 5 spaced 2u', () => { const e = generateEggs(1, generateTrack(1, 900), 900, 64); expect(e).toHaveLength(64); /* group by lane & consecutive z: every trail length 5, Δz 2 */ });
test('no egg within 1.5u of an obstacle in the same lane (500 seeds)', () => { /* for each seed: every egg e, every obstacle o with o.lane === e.lane → |o.z − e.z| ≥ 1.5 */ });
test('collect when same lane |dz|<0.8, even while airborne', () => { /* egg at lane 1 z 3; player jumping; run 0.5 s → collected has egg, runStats.eggs 1, one 'egg' event */ });
test('retry restores eggs/rocks but keeps hits', () => { /* wave-2 state: collect 2 eggs, break 1 rock, take 3 hits → waveFailed → retryWave → runStats.eggs/rocks equal snapshot values, hits === 3, collected equals snapshot set */ });
test('obstacle track unchanged by adding eggs', () => { expect(createGame(7, undefined, 'bronto', 'land').obstacles).toEqual(generateTrack(7, 900, STAGES.land)); });
```
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement (snapshot from S3 gains `collected`, `eggs`, `rocks`). **Step 4:** `npm test` → PASS. **Step 5:** Commit `feat(logic): golden eggs with retry-safe counters`.

### Task 2: Mission definitions and evaluation

**Files:**
- Create: `src/logic/missions.ts`
- Test: `tests/logic/missions.test.ts`

**Interfaces:**
- Produces: `type MissionKind = 'finish' | 'eggs' | 'rocks' | 'noHit' | 'useDino'`; `interface Mission { kind: MissionKind; target?: number; dino?: DinoId; label: string; special: boolean }`; `export const MISSIONS: Record<'land'|'dirt'|'forest', readonly [Mission, Mission, Mission, Mission, Mission]>` (table values; labels in Indonesian exactly as the table); `evaluateRun(stage, r: { finished: boolean; dino: DinoId; eggs: number; rocks: number; hits: number }): boolean[]` (length 5); `missionProgress(m: Mission, r): string` (e.g. `"🥚 23/40"`, `"🪨 4/10"`, `"✓"`/`"✗"`).
- [ ] **Step 1: Write failing tests**
```ts
const run = (o: Partial<Parameters<typeof evaluateRun>[1]>) => ({ finished: true, dino: 'bronto' as const, eggs: 0, rocks: 0, hits: 0, ...o });
test('perfect land run gets all 5', () => { expect(evaluateRun('land', run({ eggs: 40, rocks: 10 }))).toEqual([true, true, true, true, true]); });
test('not finished → nothing, even with eggs', () => { expect(evaluateRun('land', run({ finished: false, eggs: 99, rocks: 99 }))).toEqual([false, false, false, false, false]); });
test('one hit kills only noHit', () => { expect(evaluateRun('dirt', run({ dino: 'trex', eggs: 60, rocks: 15, hits: 1 }))).toEqual([true, true, true, false, true]); });
test('wrong dino kills only useDino', () => { expect(evaluateRun('forest', run({ dino: 'bronto', eggs: 80, rocks: 12 }))[4]).toBe(false); });
test('progress strings', () => { expect(missionProgress(MISSIONS.land[1], run({ eggs: 23 }))).toBe('🥚 23/40'); });
```
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. **Step 5:** Commit `feat(logic): stage missions and evaluation`.

### Task 3: Progress, unlocks, save/migration

**Files:**
- Create: `src/logic/progress.ts`
- Test: `tests/logic/progress.test.ts` (in-memory `KV`)

**Interfaces:**
- Produces: `interface SaveV1 { version: 1; stars: Record<'land'|'dirt'|'forest', boolean[]>; tutorialDone: boolean; lastDino: DinoId; bestEggs: Record<'land'|'dirt'|'forest', number> }`; `loadSave(kv: KV): SaveV1` (migrates `dr.dino`, `dr.tutorialDone`; corrupt → copy raw to `dr.save.corrupt`, return fresh); `writeSave(kv: KV, s: SaveV1): void`; `applyResult(s: SaveV1, stage, results: boolean[], eggs: number): { save: SaveV1; newStars: number[]; unlocked: Array<{ type: 'stage' | 'dino'; id: string }> }`; `totalStars(s): number`; `isStageUnlocked(s, id: StageId): boolean`; `isDinoUnlocked(s, id: DinoId): boolean`; `export const UNLOCKS = { stage: { land: 0, dirt: 3, forest: 6 }, dino: { bronto: 0, trex: 2, stego: 5 } } as const`.
- [ ] **Step 1: Write failing tests**
```ts
test('fresh save', () => { const s = loadSave(memKV()); expect(totalStars(s)).toBe(0); expect(isStageUnlocked(s, 'dirt')).toBe(false); expect(isDinoUnlocked(s, 'bronto')).toBe(true); });
test('corrupt json → fresh + backup', () => { const kv = memKV({ 'dr.save.v1': '{bad' }); const s = loadSave(kv); expect(totalStars(s)).toBe(0); expect(kv.get('dr.save.corrupt')).toBe('{bad'); });
test('migrates old keys then removes them', () => { const kv = memKV({ 'dr.dino': 'trex', 'dr.tutorialDone': '1' }); const s = loadSave(kv); expect(s.lastDino).toBe('trex'); expect(s.tutorialDone).toBe(true); expect(kv.get('dr.dino')).toBeNull(); });
test('stars are best-ever', () => { let s = applyResult(loadSave(memKV()), 'land', [true, true, true, false, false], 40).save; s = applyResult(s, 'land', [true, false, false, true, false], 10).save; expect(s.stars.land).toEqual([true, true, true, true, false]); expect(s.bestEggs.land).toBe(40); });
test('crossing 3★ unlocks dirt and trex in one result', () => { const r = applyResult(loadSave(memKV()), 'land', [true, true, true, false, false], 40); expect(r.newStars).toEqual([0, 1, 2]); expect(r.unlocked).toEqual(expect.arrayContaining([{ type: 'stage', id: 'dirt' }, { type: 'dino', id: 'trex' }])); });
```
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. **Step 5:** Commit `feat(logic): stars, unlocks and versioned local save`.

### Task 4: Egg rendering, results screen, stage map, locks, mission lists

**Files:**
- Create: `src/render/eggs.ts`, `src/ui/results.ts`, `src/ui/missionList.ts`
- Modify: `src/ui/stageSelect.ts` (→ map), `src/ui/select.ts` (locks + mission list), `src/ui/hud.ts` (egg counter), `src/main.ts`, `index.html`

**Interfaces:**
- Consumes: Tasks 1–3 APIs; `window.localStorage` wrapped as `KV` in `main.ts` only.
- Produces: `createEggView(scene): { sync(eggs: Egg[], collected: ReadonlySet<number>, distance: number, t: number): void; sparkle(eggId: number): void }` (golden toon egg, spin + bob, one `InstancedMesh`); `createResults(root): { show(p: { stage; results: boolean[]; newStars: number[]; unlocked; eggs; rocks; onNext(): void; onReplay(): void }): void }`; `createMissionList(root): { render(stage, runLike): void }`.
- Behaviour per decisions: stage map vertical path with ★ counts and 🔒 "Butuh N★"; dino cards locked likewise; HUD shows 🥚 counter top-left under hearts; pause overlay lists missions with live progress; on `finished` → `applyResult` → `writeSave` → results screen; tutorial finish sets `tutorialDone` via save.
- [ ] **Step 1:** Implement.
- [ ] **Step 2:** `npm run lint && npm test && npm run build` → PASS.
- [ ] **Step 3:** Playwright (Pixel 7, cleared storage): map shows only Land + Tutorial open, T-Rex/Stego locked; finish land with debug `?len=150&eggs=all` (debug: place eggs densely, `main.ts` only) as Bronto without hits → results show ⭐ pops + "Stage 2 terbuka!" + "T-Rex terbuka!"; reload page → stars persisted; set `dr.save.v1` to `{bad` → reload → fresh map, no console errors.
- [ ] **Step 4:** Commit `feat: eggs, results, stage map, locks and mission lists`; push; PR to `development`. tangbin plays Land fully on phone and checks stars survive closing Chrome.

---

## Self-review notes
- Spec coverage 5.7: regular/special missions (T2), stars → unlock stages and dinos (T3, T4), Bronto only at start (T3 `UNLOCKS`), local save (T3), golden eggs collectible (T1, T4), results screen, stage map, mission tracker (T4).
- Unlock thresholds keep each recommended dino available before its stage (T-Rex 2★ < Dirt 3★, Stego 5★ < Forest 6★).
