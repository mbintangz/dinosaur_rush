# Dinosaur Rush — Sprint 2: Dino Roster + BA/SA Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The player picks Bronto, T-Rex or Stego before a run; tap = that dino's Basic Attack (BA), hold = Special Attack (SA) once the SA meter is full; breakable rocks shatter into stars, and the SA can smash any obstacle.

**Architecture:** Attacks are data, not code: `src/logic/dinos.ts` holds one `DinoDef` per dino with `AttackDef`s (timing, reach, lanes, what breaks, speed, invulnerability). `game.ts` resolves any active attack generically each step (break → then collide). Render/UI only read state and events. This keeps sea/air dinos (later) a matter of new defs plus, if needed, a movement module.

**Tech Stack:** unchanged from Sprint 1 (Vite 8, TypeScript ~6.0.3, Three.js 0.187, Vitest 5, ESLint 10).

**Spec:** `docs/superpowers/specs/2026-12-06-dinosaur-rush-design.md` (5.2 controls, 5.3 dinos, 5.8 attack targets).

**Depends on:** Sprint 1 merged (PR 3) **and** Ichigo's QA-fix PR (pause button, `countdown` status, `jumpDuration` 0.75 / airborne 0.3 / `duckDuration` 0.8, substeps) merged. Branch from `development` after both.

## Decisions made by Rukia (SA) for this sprint

| Dino | BA (tap) | SA (hold, meter full) |
|---|---|---|
| Bronto | **Dash**: 0.5 s, speed ×1.6, breaks `rock` it touches in its lane; cooldown 1.5 s | **Roll ×2**: 1.6 s, invulnerable, breaks **any** obstacle it touches in its lane (lane change allowed) |
| T-Rex | **Headbutt**: active 0.35 s, breaks `rock` 0–3 units ahead in its lane; cooldown 1.0 s | **Bite ×2**: bites at t = 0 and t = 0.4 s, each breaks **any** obstacle 0–4 units ahead in its lane; invulnerable 0.8 s |
| Stego | **Dash** (same as Bronto, tangbin's call) | **Tail spin**: 0.8 s, invulnerable, breaks **any** obstacle 0–3 units ahead in its lane **and both adjacent lanes** |

- `speedFactor` is 1.0 for every attack except Dash (1.6). Cooldown applies to BA only; SA is gated by the meter.
- New obstacle kind **`rock`** (breakable rock pile): blocks the lane like `block`, but BA or SA breaks it. `block` (big boulder), `low`, `high` are only breakable by SA.
- **SA meter** 0–100: +20 per `rock` broken by BA; +4 per obstacle passed without being hit (once per obstacle); no gain from SA breaks. Full at 100 → hold triggers SA and resets meter to 0. Not full → nothing happens, `saDenied` event (HUD meter shakes).
- A hit cancels an active BA (normal stumble). SA cannot be hit (invulnerable while active).
- Dino select screen before "Gas!": 3 cards (name, chunky preview, one-line BA/SA). All 3 unlocked in S2; locking is Sprint 5. Last choice saved in `localStorage` (`dr.dino`).
- Break FX: cartoon star/dust burst (no gore) + `navigator.vibrate?.(30)`.

## Global Constraints

- `src/logic/**` stays pure (no `three`, no DOM). Existing ESLint rule enforces it.
- Readable without sound: every attack/break/denied state has a visual cue.
- One thumb: tap = BA, hold ≥ 350 ms = SA (existing gesture thresholds); no new buttons on the play area.
- 60 fps target / 30 fps floor on mid-range Android: break FX use a pooled particle set (≤ 64 sprites total), no per-break allocations.
- No blood; attacks hit objects only.

## Review Focus

1. **SA with meter not full** — expected: nothing happens, meter unchanged, `saDenied` event. Test in Task 1.
2. **Tap spam during cooldown** — expected: BA fires once, ignored until cooldown ends. Test in Task 1.
3. **Hit during Bronto dash** — expected: dash cancelled, speed back to stumble speed, one heart lost. Test in Task 3.
4. **Broken obstacle** — expected: never collides afterward, never counted for meter twice (break or pass). Test in Task 3.
5. **Stego spin on edge lane** — expected: only existing lanes affected, no error. Test in Task 3.

---

### Task 1: Dino definitions and ability state

**Files:**
- Create: `src/logic/dinos.ts`
- Modify: `src/logic/player.ts` (add dino + ability fields; `ba`/`sa` commands stop being no-ops)
- Test: `tests/logic/dinos.test.ts`, update `tests/logic/player.test.ts`

**Interfaces:**
- Produces (`dinos.ts`):
  - `type DinoId = 'bronto' | 'trex' | 'stego'`
  - `interface AttackDef { duration: number; cooldown: number; speedFactor: number; invulnerable: boolean; lanes: 'self' | 'self+adjacent'; reachAhead: number; breaks: 'rock' | 'all'; strikes: readonly number[] | 'continuous' }` (`strikes` = active moments in seconds for discrete hits, e.g. T-Rex bite `[0, 0.4]`; `'continuous'` = breaks whatever enters reach while active; Dash/Roll use `reachAhead: 0.8` = touch range)
  - `interface DinoDef { id: DinoId; name: string; ba: AttackDef; sa: AttackDef }`
  - `export const DINOS: Record<DinoId, DinoDef>` with the values in the decision table (headbutt `strikes: [0]`, reach 3; bite reach 4, invulnerable via `duration: 0.8`).
  - `export const SA_METER_MAX = 100; export const METER_PER_ROCK = 20; export const METER_PER_PASS = 4;`
- Produces (`player.ts` additions): `PlayerState` gains `dino: DinoId; baT: number | null; baCooldown: number; saT: number | null; meter: number`; `createPlayer(dino: DinoId = 'bronto')`; `applyCommand` returns `{ player, denied: boolean }` **only via new** `applyAttackCommand(p, c: 'ba' | 'sa'): { player: PlayerState; denied: boolean }` — keep `applyCommand(p, c)` signature for movement and route `ba`/`sa` through `applyAttackCommand` (so existing callers compile); `updatePlayer` also ticks `baT`, `baCooldown` (down to 0), `saT`; `activeAttack(p): { def: AttackDef; t: number; kind: 'ba' | 'sa' } | null` (SA wins if both).

- [ ] **Step 1: Write failing tests**
```ts
test('ba starts attack and cooldown; spam ignored until cooldown over', () => {
  let p = createPlayer('trex');
  p = applyAttackCommand(p, 'ba').player; expect(p.baT).toBe(0); expect(p.baCooldown).toBeCloseTo(1.0);
  p = applyAttackCommand(updatePlayer(p, 0.5), 'ba').player; expect(p.baT).toBeNull(); // headbutt (0.35 s) over, cooldown 0.5 s left → ignored
  p = updatePlayer(p, 0.51); p = applyAttackCommand(p, 'ba').player; expect(p.baT).toBe(0);
});
test('sa denied when meter not full, meter unchanged', () => {
  const p = { ...createPlayer('bronto'), meter: 99 };
  const r = applyAttackCommand(p, 'sa'); expect(r.denied).toBe(true); expect(r.player.meter).toBe(99); expect(r.player.saT).toBeNull();
});
test('sa with full meter starts and resets meter', () => {
  const r = applyAttackCommand({ ...createPlayer('stego'), meter: 100 }, 'sa');
  expect(r.denied).toBe(false); expect(r.player.saT).toBe(0); expect(r.player.meter).toBe(0);
});
test('activeAttack prefers sa', () => {
  let p = { ...createPlayer('bronto'), meter: 100 };
  p = applyAttackCommand(applyAttackCommand(p, 'ba').player, 'sa').player;
  expect(activeAttack(p)?.kind).toBe('sa');
});
test('bronto and stego share dash BA', () => { expect(DINOS.stego.ba).toEqual(DINOS.bronto.ba); });
```
- [ ] **Step 2:** `npx vitest run tests/logic/dinos.test.ts tests/logic/player.test.ts` → FAIL.
- [ ] **Step 3:** Implement `dinos.ts`, extend `player.ts`. Existing player tests must still pass unchanged (default dino `bronto`).
- [ ] **Step 4:** Re-run → PASS.
- [ ] **Step 5:** Commit `feat(logic): dino defs, BA cooldown, SA meter`.

### Task 2: `rock` obstacle in the track generator

**Files:**
- Modify: `src/logic/track.ts`
- Test: `tests/logic/track.test.ts`

**Interfaces:**
- Produces: `type ObstacleKind = 'block' | 'low' | 'high' | 'rock'`; `export const isBreakableByBa = (k: ObstacleKind) => k === 'rock'`.
- Kind weights per obstacle: `rock` 30 %, `block` 25 %, `low` 25 %, `high` 20 %.

- [ ] **Step 1: Write failing tests**
```ts
test('rock appears and is ~30% (±8%) over 200 seeds', () => { const all = Array.from({ length: 200 }, (_, i) => generateTrack(i + 1, 900)).flat(); const share = all.filter(o => o.kind === 'rock').length / all.length; expect(share).toBeGreaterThan(0.22); expect(share).toBeLessThan(0.38); });
test('every row still has a lane free of block AND rock', () => { for (let s = 1; s <= 200; s++) for (const row of Map.groupBy(generateTrack(s, 900), o => o.z).values()) expect(row.filter(o => o.kind === 'block' || o.kind === 'rock').length).toBeLessThan(3); });
```
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement weighted kind pick (same seeded RNG; determinism test must still pass).
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(logic): breakable rock obstacle`.

### Task 3: Attack resolution, meter, invulnerability in `stepGame`

**Files:**
- Modify: `src/logic/game.ts`
- Test: `tests/logic/attacks.test.ts`

**Interfaces:**
- Consumes: Task 1 `activeAttack`, `applyAttackCommand`, `DINOS`, meter constants; Task 2 `isBreakableByBa`.
- Produces: `GameEvent.type` adds `'break' | 'saStart' | 'saDenied' | 'baStart'`, with optional `obstacleId?: number; lane?: Lane; z?: number` on `break`; `GameState` adds `brokenIds: ReadonlySet<number>` and `passedCount: number` (index into sorted obstacles of the next one not yet passed); `createGame(seed, stageLength?, dino: DinoId = 'bronto')`.
- Step order inside `stepGame` (running only): movement commands → attack commands (emit `baStart`/`saStart`/`saDenied`) → speed = `runSpeed` × (active attack `speedFactor`, else 1) × (stumble factor) → advance distance → `updatePlayer` → **break pass** (for the active attack: target lanes = own, or own±1 clamped to 0..2; obstacle in range when `0 ≤ o.z − distance ≤ reachAhead` (`continuous`) or, for discrete strikes, at the step where `t` crosses a strike time; breakable if `breaks === 'all'` or `isBreakableByBa(kind)`; add to `brokenIds`, emit `break`; meter += `METER_PER_ROCK` only for BA breaks, capped at 100) → **collision pass** (skip `brokenIds`; skip entirely while SA active and `invulnerable`; a hit sets `baT = null`) → **pass counter** (each obstacle with `z < distance − 0.8`, not hit, not broken, adds `METER_PER_PASS` once, via `passedCount`) → finish check.

- [ ] **Step 1: Write failing tests** (fixture helper: `game(dino, obstacles, meter = 0)` builds `createGame(1, 900, dino)` with given obstacles and meter)
```ts
test('trex headbutt breaks rock 2 units ahead, +20 meter, no hit', () => { let s = game('trex', [{ id: 1, lane: 1, z: 2, kind: 'rock' }]); const r = stepGame(s, 0.016, ['ba']); expect(r.events.some(e => e.type === 'break' && e.obstacleId === 1)).toBe(true); expect(r.state.player.meter).toBe(20); });
test('ba cannot break block', () => { const r = runFor(game('trex', [{ id: 1, lane: 1, z: 2, kind: 'block' }]), 0.5, ['ba']); expect(r.state.player.hearts).toBe(2); });
test('bronto dash breaks rock on contact and moves 1.6x', () => { const r = runFor(game('bronto', [{ id: 1, lane: 1, z: 4, kind: 'rock' }]), 0.4, ['ba']); expect(r.state.brokenIds.has(1)).toBe(true); expect(r.state.distance).toBeCloseTo(0.4 * 16, 0); expect(r.state.player.hearts).toBe(3); });
test('hit during dash cancels dash', () => { const r = runFor(game('bronto', [{ id: 1, lane: 1, z: 2, kind: 'block' }]), 0.3, ['ba']); expect(r.state.player.hearts).toBe(2); expect(r.state.player.baT).toBeNull(); });
test('bronto roll smashes block/low/high, invulnerable', () => { const obs = [{ id: 1, lane: 1, z: 3, kind: 'block' }, { id: 2, lane: 1, z: 8, kind: 'low' }, { id: 3, lane: 1, z: 13, kind: 'high' }]; const r = runFor(game('bronto', obs, 100), 1.5, ['sa']); expect(r.state.player.hearts).toBe(3); expect([...r.state.brokenIds].sort()).toEqual([1, 2, 3]); expect(r.state.player.meter).toBe(0); });
test('trex bite x2 breaks two obstacles in reach at the two strikes', () => { const r = runFor(game('trex', [{ id: 1, lane: 1, z: 3, kind: 'block' }, { id: 2, lane: 1, z: 7.5, kind: 'high' }], 100), 0.5, ['sa']); expect(r.state.brokenIds.has(1)).toBe(true); expect(r.state.brokenIds.has(2)).toBe(true); });
test('stego spin hits adjacent lanes; edge lane safe', () => {
  const mid = runFor(game('stego', [0, 1, 2].map(l => ({ id: l + 1, lane: l, z: 2, kind: 'block' })), 100), 0.3, ['sa']); expect(mid.state.brokenIds.size).toBe(3);
  const edge = runFor({ ...game('stego', [{ id: 1, lane: 1, z: 2, kind: 'block' }, { id: 2, lane: 2, z: 2, kind: 'block' }], 100), player: { ...createPlayer('stego'), lane: 0, meter: 100 } }, 0.3, ['sa']); expect(edge.state.brokenIds.has(1)).toBe(true); expect(edge.state.brokenIds.has(2)).toBe(false);
});
test('sa denied event when meter < 100', () => { expect(stepGame(game('trex', [], 50), 0.016, ['sa']).events.some(e => e.type === 'saDenied')).toBe(true); });
test('passing cleanly gives +4 once; broken obstacle not counted as passed', () => {
  const r = runFor(game('bronto', [{ id: 1, lane: 0, z: 2, kind: 'block' }]), 0.5); expect(r.state.player.meter).toBe(4);
  const b = runFor(game('trex', [{ id: 1, lane: 1, z: 2, kind: 'rock' }]), 0.5, ['ba']); expect(b.state.player.meter).toBe(20);
});
```
(`runFor(s, secs, firstCommands)` = the Sprint 1 `run` helper: commands on first step, then empty steps of 0.016 s.)
- [ ] **Step 2:** `npx vitest run tests/logic/attacks.test.ts` → FAIL.
- [ ] **Step 3:** Implement in `game.ts`; keep functions small (`resolveBreaks`, `resolveCollisions`, `resolvePasses` as module-private helpers). All Sprint 1 game tests stay green.
- [ ] **Step 4:** `npm test` → all PASS.
- [ ] **Step 5:** Commit `feat(logic): attack resolution, sa meter, invulnerability`.

### Task 4: Dino select, T-Rex/Stego models, attack animations, break FX, HUD meter

**Files:**
- Modify: `src/render/dino.ts` (`createDino(id: DinoId)`; Bronto keeps current look), `src/render/obstacles.ts` (add `rock` mesh: cluster of 3 rounded grey-brown stones with cracks texture), `src/render/scene.ts` (consume `break` events), `src/ui/hud.ts`, `src/main.ts`, `index.html` (select screen markup/CSS)
- Create: `src/render/fx.ts`, `src/ui/select.ts`

**Interfaces:**
- Consumes: `DINOS`, `DinoId`, `GameState.player.{dino, baT, saT, meter, baCooldown}`, events from Task 3.
- Produces: `createDino(id: DinoId): DinoView` with `animate(t, { …existing, attack: 'none' | 'ba' | 'sa', attackT: number })`; `createFx(scene): { burst(x: number, y: number, z: number): void; update(dt: number): void }` (pooled ≤ 64 star/dust sprites, 0.5 s life, bright colours); `createSelect(root: HTMLElement, onPick: (id: DinoId) => void): { show(current: DinoId): void; hide(): void }`.
- Looks (chunky primitives, `toon` material, original designs):
  - **T-Rex**: orange-red body, big head with wide grin (no teeth detail beyond small white triangles), tiny arms, strong legs; headbutt = head lunges forward 0.35 s; bite = jaw open/close twice.
  - **Stego**: teal body, row of 5 yellow back plates, spiked tail; dash = lean forward + dust trail; spin = whole body rotates 360° around y in 0.8 s with tail streak.
  - **Bronto**: dash = lean forward + dust trail; roll = curls into a ball (scale body to sphere-ish) and spins forward twice over 1.6 s.
  - SA active: dino rim glows white (emissive pulse) to show invulnerability.
- HUD: SA meter bar bottom-center (thumb-friendly, above safe-area), fills left→right; when full, pulses gold and shows "TAHAN!" hint; on `saDenied` shakes 0.3 s. BA cooldown: thin ring under the meter, empties/refills.
- Select screen: shown before "Gas!" and from the "Coba lagi!/Tamat!" overlays via a "Ganti dino" button; 3 big cards stacked vertically (portrait) each ≥ 72 px tall, tap to pick; last pick from `localStorage['dr.dino']`, default `bronto`.
- Events: `break` → `fx.burst` at obstacle position + hide that obstacle mesh + `navigator.vibrate?.(30)`; `saStart` → vibrate `[20, 40, 20]`.
- Update "Gas!" how-to text: add "Tap = serangan, tahan = jurus spesial (kalau bar penuh)".

- [ ] **Step 1:** Implement files above.
- [ ] **Step 2:** `npm run lint && npm test && npm run build` → PASS.
- [ ] **Step 3:** Playwright (Pixel 7 emulation, local `vite preview`, `?seed=7&len=200`): pick each dino → screenshot select screen + in-run; tap → BA anim visible; set meter via debug param `?meter=100` (read only in `main.ts`, passed into initial player) → hold 400 ms → SA anim + break bursts; no console errors.
- [ ] **Step 4:** Commit `feat: dino select, trex/stego, attack anims, break fx, sa meter hud`; push; PR to `development`. tangbin checks on phone with `?fps=1`: ≥ 30 fps during SA bursts.

---

## Self-review notes
- Spec coverage: 5.3 table (T1 defs, T3 behaviour, T4 visuals); 5.2 tap/hold (existing gestures + T1/T3); 5.8 objects only + attack-vs-dodge split (T2 `rock`, T3 `breaks`); readable without sound (T4 glow, shake, bursts, vibrate); dino choice free (T4 select). Recommendation per stage and unlocks remain in S4/S5.
