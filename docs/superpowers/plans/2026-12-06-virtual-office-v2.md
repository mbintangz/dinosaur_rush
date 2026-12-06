# Virtual Office v2 (Idle Activities + New Chibi Avatars) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Idle agents roam the office doing activities (game, coffee, instant noodles, chatting, reading, stretching, sleeping) and jump back to their desks when work arrives; avatars are redrawn as more expressive original chibi characters.

**Architecture:** A pure, seeded activity scheduler in `office/src/data/idle.ts` decides *what* each idle agent does and *where*; `office/src/scene/` animates it. Avatars stay code-built (`chibi.ts`) with a new look table, toon + outline material.

**Tech Stack:** unchanged (Three.js 0.187, TypeScript, Vitest).

**Spec:** `docs/superpowers/specs/2026-12-06-virtual-office-v2-idle-avatars.md`

## Global Constraints
- No reference images in the repo; no Bleach signature traits (list in spec "Batasan IP").
- `office/src/data/**` pure (no DOM/Three).
- ≤ 6 moving agents, pooled props, 30 fps floor on phone.

## Review Focus
1. **Only one agent idle** — `ngobrol` never chosen; no stuck partner. Test in Task 1.
2. **Status flips while walking** — agent re-targets to desk immediately. Test in Task 1.
3. **All 6 idle at night** — spot capacity respected (sofa ≤ 2 tidur, others choose other spots). Test in Task 1.
4. **Same 10-min block, two page loads** — same picks. Test in Task 1.
6. **Tapping during a pan or on overlapping agents** — pan never greets; nearest agent greets. Check in Task 4.
5. **Agent far from desk on interrupt** — poof-teleport after 3 s, never longer. Check in Task 3.
7. **Tap on Aizen through the glass wall** — glass ignored by raycast, Aizen greets. Check in Task 3b.

---

### Task 1: Seeded idle activity scheduler (pure)
**Files:** Create `office/src/data/idle.ts`; Test `tests/office/idle.test.ts`.
**Interfaces:** `type Activity = 'main_game'|'kopi'|'mi_instan'|'ngobrol'|'baca'|'peregangan'|'tidur'`; `type Spot = 'sofa'|'game'|'kopi'|'pantry'|'rak'|'jendela'|'tengah'|'desk'`; `interface AgentPlan { activity: Activity | 'desk'; spot: Spot; until: number /*ms epoch*/; partner?: RoleId }`; `planAgents(prev: Record<RoleId, AgentPlan | undefined>, states: Record<RoleId, AgentState>, now: Date, night: boolean): Record<RoleId, AgentPlan>` — implements every rule in the spec (weights, no repeat, capacity, partner rules, mandatory 10 s stretch after leaving desk, seed = hash(role, WIB 10-min block, sequence)).
- [ ] **Step 1: Failing tests**
```ts
test('non-idle → desk immediately', () => { /* ichigo kerja while prev plan kopi → plan.activity 'desk' */ });
test('leaving desk starts with 10s peregangan', () => { /* prev desk, now idle → peregangan, until = now+10s */ });
test('ngobrol needs a partner', () => { /* only rukia idle → never ngobrol over 500 replans */ });
test('capacity ≤ 2 per spot (6 idle at night, 500 replans)', () => {});
test('no same activity twice in a row', () => {});
test('deterministic within a 10-min block', () => { /* two calls with same inputs → deep equal */ });
test('tidur only at night or after 60 min idle', () => {});
```
(Each comment is the scenario + assertion.)
- [ ] **Step 2:** FAIL → **Step 3:** implement → **Step 4:** PASS → **Step 5:** Commit `feat(office): seeded idle activity scheduler`.

### Task 2: New chibi avatars (original)
**Files:** Modify `office/src/scene/chibi.ts`, `office/src/scene/textures.ts`.
**Interfaces:** `LOOKS` replaced by the spec table (hair colour/style, eye colour, accent, accessory); add `outline` (inverted-hull, black, 0.03) and 2-step toon gradient; bigger eyes with 2 highlights; jacket with accent trim + dino logo. Keep `createChibi(role)` / `setState` signatures.
- [ ] Implement → Playwright screenshot all 6 front + 3/4 view at 1280×800 → reviewer checks the "Batasan IP" list item by item → commit `feat(office): new original chibi avatars`.

### Task 3: Activity spots, props, animations, wiring
**Files:** Modify `office/src/scene/office.ts` (spots: game corner with beanbag + TV, coffee machine, pantry table, bookshelf, window; waypoint graph), create `office/src/scene/activities.ts` (pooled props: cup, noodle bowl + steam, handheld console, book; per-activity transform animations; speech bubbles; poof FX), modify `office/src/main.ts` (replan every 1 s with `planAgents`), `office/src/ui/panels.ts` (idle label "💤 Idle · ☕ ngopi").
- [ ] Implement → `npm run lint && npm test && npm run build` PASS → Playwright with mocked `status.json` (all idle, then flip 2 to kerja, night toggle) → screenshots of each activity and the return-to-desk → commit `feat(office): idle activities and props` → push, PR to `development`.

### Task 3b: Desk layout per role (glass office, monitors, props)
**Files:** Modify `office/src/scene/office.ts` (desk layout + glass room + waypoints for Aizen's door), create `office/src/scene/deskProps.ts`; Test `tests/office/layout.test.ts`.
**Interfaces:** `export const DESK_PROPS: Record<RoleId, { monitors: 1 | 2 | 3; extras: readonly DeskExtra[] }>` with `type DeskExtra = 'papers' | 'magnifier' | 'deviceRack' | 'serverRack' | 'rgbKeyboard' | 'sprintBoard' | 'bossChair'` (pure data in `office/src/data/layout.ts`); `buildDeskProps(parent, role, rnd): { screens: THREE.Mesh[]; leds?: THREE.Mesh[] }`; `setServerLeds(state: AgentState, ciFailed: boolean): void`.
Values exactly per spec table "Tata letak meja per role" (rukia 3, ichigo 2, others 1; aizen in glass room).
- [ ] **Step 1: Failing tests** — `test('monitor counts per spec', () => expect(Object.fromEntries(ROLES.map(r => [r, DESK_PROPS[r].monitors]))).toEqual({ aizen: 1, rukia: 3, ichigo: 2, urahara: 1, ulqiorra: 1, inoue: 1 }))`; `test('extras per spec', …)` (inoue has papers, urahara magnifier+deviceRack, ulqiorra serverRack, aizen sprintBoard+bossChair).
- [ ] **Step 2:** FAIL → **Step 3:** implement (glass: `MeshStandardMaterial` transparent opacity 0.25, depthWrite false, excluded from tap raycast; papers seeded) → **Step 4:** PASS + `npm run lint && npm run build`.
- [ ] **Step 5:** Playwright screenshots `?demo=1` day + night, default view + each panel view; check Aizen visible through glass, 9 screens total, tap on Aizen through glass greets → commit `feat(office): per-role desks and glass office`.

### Task 4: Tap/click → wave + greeting
**Files:** Create `office/src/data/greetings.ts` (pure), `office/src/scene/interact.ts`; modify `office/src/scene/chibi.ts` (`wave(): void` animation), `office/src/main.ts`; Test `tests/office/greetings.test.ts`.
**Interfaces:** `export const GREETINGS: Record<RoleId, readonly [string, string, string]>` (spec table, exact text); `export const WAITING_GREETING = 'Bro, gue lagi nunggu jawaban lo nih 🙋'`; `pickGreeting(role: RoleId, state: AgentState, last: string | null, rnd: () => number): string` (never returns `last`; `nunggu` → waiting greeting); `createInteract(canvas, camera, agents): { onTap(cb: (role: RoleId) => void): void }` (pointerdown/up, ≤ 8 px movement, raycast against invisible hit capsules 1.6× chibi, min 48 px screen size, nearest wins); per-agent 3 s cooldown; plan timers paused during the 2.5 s wave.
- [ ] **Step 1: Failing tests**
```ts
test('never repeats last greeting', () => { for (let i = 0; i < 200; i++) expect(pickGreeting('ichigo', 'kerja', GREETINGS.ichigo[0], Math.random)).not.toBe(GREETINGS.ichigo[0]); });
test('nunggu uses waiting greeting', () => { expect(pickGreeting('rukia', 'nunggu', null, () => 0)).toBe(WAITING_GREETING); });
test('every role has 3 greetings', () => { for (const r of ROLES) expect(GREETINGS[r]).toHaveLength(3); });
```
- [ ] **Step 2:** FAIL → **Step 3:** implement → **Step 4:** PASS → **Step 5:** Playwright (390×844 touch + 1280×800 mouse): tap each agent → wave + bubble visible, bubble inside viewport near screen edges, activity resumes after; drag-pan does not trigger → commit `feat(office): tap to wave and greet`.

### Task 5: Local skins (browser-only avatar images)
**Files:** Create `office/src/data/skinStore.ts` (IndexedDB wrapper), `office/src/scene/skinSprite.ts`, `office/src/ui/skinPanel.ts`; modify `office/src/scene/office.ts` (swap chibi ↔ sprite per role), `office/src/ui/panels.ts` (thumbnail), `office/index.html`, `office/src/ui/office.css`; Test `tests/office/skin.test.ts`.
**Interfaces:** `createSkinStore(idb: IDBFactory | undefined): { get(role): Promise<Blob | null>; set(role, blob: Blob): Promise<void>; remove(role): Promise<void>; clear(): Promise<void>; available: boolean }` (no IDB → `available=false`, all reads null); pure helpers `fitSize(w: number, h: number, max = 512): { w: number; h: number }`, `validateFile(f: { type: string; size: number }): string | null` (null ok; else Indonesian error "Format harus PNG/JPG/WebP" / "Maks 2 MB"); `createSkinSprite(texture: THREE.Texture): { group: THREE.Group; setPose(p: 'walk'|'kerja'|'review'|'nunggu'|'idle'|'wave', t: number): void }`.
- [ ] **Step 1: Failing tests**
```ts
test('fitSize keeps ratio under 512', () => { expect(fitSize(2048, 1024)).toEqual({ w: 512, h: 256 }); expect(fitSize(300, 200)).toEqual({ w: 300, h: 200 }); });
test('validateFile', () => { expect(validateFile({ type: 'image/gif', size: 10 })).toBe('Format harus PNG/JPG/WebP'); expect(validateFile({ type: 'image/png', size: 3e6 })).toBe('Maks 2 MB'); expect(validateFile({ type: 'image/webp', size: 1e5 })).toBeNull(); });
test('no IndexedDB → unavailable, reads null', async () => { const s = createSkinStore(undefined); expect(s.available).toBe(false); expect(await s.get('ichigo')).toBeNull(); });
test('set/get/remove roundtrip', async () => { /* use fake-indexeddb-free in-memory shim injected as IDBFactory; set ichigo blob → get equals; remove → null */ });
```
- [ ] **Step 2:** FAIL → **Step 3:** implement (resize via `createImageBitmap` + `OffscreenCanvas`/canvas → WebP Blob) → **Step 4:** PASS → **Step 5:** Playwright: upload a generic test PNG (repo fixture = simple coloured circle made in the test, **not** any character art) into Ichigo's slot → sprite replaces chibi, all poses + wave work, reload keeps it, "Hapus" restores chibi; network log shows no upload request → commit `feat(office): local browser-only avatar skins`.

Global constraint added: no character art of any kind in repo, tests or fixtures; skins only ever come from the user's own device at runtime.

### Task 6: 5-second refresh loop (GitHub-only baseline)
**Files:** modify `office/src/data/github.ts` (status poll interval 5 s while visible; PR/CI/events stay 300 s with existing backoff), `office/src/main.ts` (5 s UI tick drives clock, "x dtk lalu", `planAgents`), `office/src/ui/panels.ts` (header note "Status dari GitHub · bisa telat sampai 5 menit" + per-agent "update hh:mm"); Test `tests/office/github.test.ts` additions.
- [ ] **Step 1: Failing tests**
```ts
test('status polled every 5s while visible, API every 300s', () => { /* fake timers + visible → after 60 s: raw status fetched 12×, api endpoints fetched 0× after the first tick */ });
test('hidden tab stops all polling; visible resumes immediately', () => { /* set hidden → advance 60 s → 0 fetches; set visible → 1 immediate status fetch */ });
```
- [ ] **Step 2:** FAIL → **Step 3:** implement → **Step 4:** PASS → **Step 5:** commit `feat(office): 5s refresh loop with honest freshness note`.

### Task 7: Realtime status via Firebase RTDB (after tangbin's setup)
**Files:** Create `office/src/data/realtime.ts`, `.github/workflows/office-relay.yml`; modify `scripts/office-status.sh`, `office/src/main.ts`, `office/src/ui/panels.ts`, `office/STATUS_PROTOCOL.md`; Test `tests/office/realtime.test.ts`.
**Interfaces:** `RT_URL` constant (from tangbin, public); `createRealtime(url: string | null, ES: typeof EventSource | undefined, onStatus: (raw: string) => void): { mode: 'realtime' | 'github'; close(): void }` — parses Firebase SSE `put`/`patch` events into the full status object (patch at `/agents/<role>` merges), calls `onStatus(JSON.stringify(obj))` so `deriveView` stays unchanged; on `error` ×3 within 30 s → close + switch to GitHub polling (Task 6). `office-relay.yml`: `on: push: branches: [office-status]` → `curl -sS -X PUT "$FIREBASE_DB_URL/office/status.json?auth=$FIREBASE_DB_SECRET" --data-binary @status.json` (secret via `env`, never echoed; skip with notice if secret missing). Script: after a successful git push, if `DR_RT_URL` and `DR_RT_SECRET` set → `curl -m 5 -sS -X PUT "$DR_RT_URL/office/status/agents/$ROLE.json?auth=$DR_RT_SECRET"` with the role object; failure is non-fatal (relay covers it).
- [ ] **Step 1: Failing tests**
```ts
test('put then patch builds full status', () => { /* fake ES emits put {path:'/',data:{agents:{rukia:{state:'idle'}}}} then patch {path:'/agents/ichigo',data:{state:'kerja',task:'x',since:'…'}} → last onStatus has both agents */ });
test('falls back to github after 3 errors in 30s', () => { /* fake ES emits error ×3 → mode 'github' */ });
test('no url or no EventSource → github mode', () => { expect(createRealtime(null, undefined, () => {}).mode).toBe('github'); });
```
- [ ] **Step 2:** FAIL → **Step 3:** implement → **Step 4:** PASS → **Step 5:** after tangbin's setup: run `scripts/office-status.sh rukia kerja "Tes realtime"` → page updates ≤ 5 s (direct) or note relay time; record which path works in project memory → commit `feat(office): realtime status via firebase with github fallback`.
