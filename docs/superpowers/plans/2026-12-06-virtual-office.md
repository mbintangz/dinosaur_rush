# Virtual Office Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A page at `/dinosaur_rush/office/` showing an isometric 3D office with 6 original chibi agents, a status panel, top stats and a journal, refreshed every 60 s from GitHub.

**Architecture:** Pure data layer in `office/src/data/` (parse/derive, unit-tested, no DOM/Three) fed by a fetch layer with ETag caching; a Three.js scene in `office/src/scene/` and DOM panels in `office/src/ui/` only read the derived `OfficeView`. Agents write `status.json` on branch `office-status` following `office/STATUS_PROTOCOL.md`.

**Tech Stack:** Same as the game (Vite 8, TypeScript ~6.0.3, Three.js 0.187, Vitest 5, ESLint 10). No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-06-virtual-office-design.md`

**Depends on:** Sprint 1 Task 1 (project scaffold: `package.json`, `vite.config.ts`) merged into `development`. Start after it; do not touch `src/` (game code).

## Global Constraints

- Repo is public: characters are original chibi designs; no Bleach character traits (hair styles, weapons, iconic outfits), no assets from the reference screenshot.
- Data only from public GitHub REST (`api.github.com`) unauthenticated; no tokens in client code.
- Poll every 60 s with `If-None-Match`; on 403/429 back off to 300 s and show "data tertunda".
- Times shown in Asia/Jakarta (WIB). Day theme 06:00–17:59 WIB.
- Stale rule: non-idle status older than 2 h → "⏳ mungkin basi".
- Must not break the game build: `npm run build` still outputs the game at `dist/index.html`, office at `dist/office/index.html`.
- Roles (ids): `aizen, rukia, ichigo, urahara, ulqiorra, inoue`. States: `kerja | review | nunggu | idle`.

## Review Focus

1. **`status.json` missing / branch not created yet / malformed JSON** — expected: all 6 agents shown `idle`, banner "belum ada status", no crash. Test in Task 1.
2. **Unknown role or state in `status.json`** (agent typo) — expected: unknown role ignored, unknown state treated as `idle`. Test in Task 1.
3. **Rate limit hit (403 with `x-ratelimit-remaining: 0`)** — expected: keep last good data, back off to 300 s, show badge. Test in Task 2.
4. **Plan file has no checkboxes / no active sprint** — expected: progress shows "–", not NaN%. Test in Task 1.
5. **Two agents write status at the same time** — expected: second write gets 409, re-reads, retries; neither update lost. Documented and scripted in Task 4.

---

### Task 1: Data model and derivation (pure)

**Files:**
- Create: `office/src/data/types.ts`, `office/src/data/derive.ts`
- Test: `tests/office/derive.test.ts`

**Interfaces:**
- Produces:
  - `types.ts`: `type RoleId = 'aizen'|'rukia'|'ichigo'|'urahara'|'ulqiorra'|'inoue'`; `type AgentState = 'kerja'|'review'|'nunggu'|'idle'`; `interface AgentStatus { state: AgentState; task: string; since: string /* ISO */ }`; `interface StatusFile { updatedAt: string; activePlan?: string; agents: Partial<Record<RoleId, AgentStatus>> }`; `interface JournalItem { at: string; who: string; text: string; kind: 'push'|'pr'|'ci'|'status' }`; `interface OfficeView { agents: Record<RoleId, AgentStatus & { stale: boolean }>; activeCount: number; sprintProgress: { done: number; total: number } | null; openPrs: number; ci: 'success'|'failure'|'pending'|'unknown'; journal: JournalItem[]; banner: string | null }`; `export const ROLES: RoleId[]`.
  - `derive.ts`: `parseStatus(raw: string | null): { file: StatusFile | null; error: string | null }`; `countCheckboxes(markdown: string): { done: number; total: number } | null`; `isStale(s: AgentStatus, now: Date): boolean`; `eventsToJournal(events: unknown[]): JournalItem[]` (PushEvent → first commit message, PullRequestEvent → "PR #n opened/closed/merged", max 20, newest first); `deriveView(input: { status: string | null; planMd: string | null; openPrs: number; ci: OfficeView['ci']; events: unknown[] }, now: Date): OfficeView`; `isDaytime(now: Date): boolean` (WIB hour 6–17).

- [ ] **Step 1: Write failing tests**
```ts
const now = new Date('2026-12-06T14:00:00Z'); // 21:00 WIB
test('missing status → all idle + banner', () => { const v = deriveView({ status: null, planMd: null, openPrs: 0, ci: 'unknown', events: [] }, now); expect(Object.values(v.agents).every(a => a.state === 'idle')).toBe(true); expect(v.banner).toBe('belum ada status'); });
test('malformed JSON → idle + banner, no throw', () => { expect(deriveView({ status: '{oops', planMd: null, openPrs: 0, ci: 'unknown', events: [] }, now).banner).toBe('status rusak'); });
test('unknown role ignored, unknown state → idle', () => {
  const raw = JSON.stringify({ updatedAt: now.toISOString(), agents: { ichigo: { state: 'ngoding', task: 'x', since: now.toISOString() }, zaraki: { state: 'kerja', task: 'y', since: now.toISOString() } } });
  const v = deriveView({ status: raw, planMd: null, openPrs: 0, ci: 'unknown', events: [] }, now);
  expect(v.agents.ichigo.state).toBe('idle'); expect(Object.keys(v.agents)).toHaveLength(6);
});
test('stale after 2h unless idle', () => {
  expect(isStale({ state: 'kerja', task: '', since: '2026-12-06T11:59:00Z' }, now)).toBe(true);
  expect(isStale({ state: 'kerja', task: '', since: '2026-12-06T12:01:00Z' }, now)).toBe(false);
  expect(isStale({ state: 'idle', task: '', since: '2026-12-01T00:00:00Z' }, now)).toBe(false);
});
test('checkboxes', () => { expect(countCheckboxes('- [x] a\n- [ ] b\n- [X] c')).toEqual({ done: 2, total: 3 }); expect(countCheckboxes('no boxes')).toBeNull(); });
test('activeCount counts non-idle', () => { const raw = JSON.stringify({ updatedAt: '', agents: { aizen: { state: 'kerja', task: '', since: now.toISOString() }, rukia: { state: 'nunggu', task: '', since: now.toISOString() } } }); expect(deriveView({ status: raw, planMd: null, openPrs: 0, ci: 'unknown', events: [] }, now).activeCount).toBe(2); });
test('daytime in WIB', () => { expect(isDaytime(new Date('2026-12-06T00:00:00Z'))).toBe(true); expect(isDaytime(now)).toBe(false); });
```
- [ ] **Step 2:** `npx vitest run tests/office/derive.test.ts` → FAIL.
- [ ] **Step 3:** Implement `types.ts`, `derive.ts`.
- [ ] **Step 4:** Re-run → PASS.
- [ ] **Step 5:** Commit `feat(office): status data model and derivation`.

### Task 2: GitHub fetch layer with ETag + backoff

**Files:**
- Create: `office/src/data/github.ts`
- Test: `tests/office/github.test.ts` (mock `fetch`)

**Interfaces:**
- Consumes: `deriveView`, `StatusFile.activePlan` (path of plan md; default `docs/superpowers/plans/2026-12-06-sprint1-core-runner.md`).
- Produces: `createPoller(opts: { owner: string; repo: string; fetchFn?: typeof fetch; onView: (v: OfficeView, meta: { delayed: boolean }) => void }): { tick(now?: Date): Promise<void>; nextDelayMs(): number }`.
- Calls per tick: `GET /repos/{o}/{r}/contents/status.json?ref=office-status` (Accept `application/vnd.github.raw`), `GET /repos/{o}/{r}/contents/{activePlan}?ref=development` (raw), `GET /repos/{o}/{r}/pulls?state=open&per_page=100` (length), `GET /repos/{o}/{r}/commits/development/check-runs?per_page=20` (any failure → failure, any in_progress → pending, all success → success, none → unknown), `GET /repos/{o}/{r}/events?per_page=30`. Each request sends the stored `ETag` as `If-None-Match`; on 304 reuse the cached body. 404 on status → `null`.

- [ ] **Step 1: Write failing tests**
```ts
test('sends If-None-Match and reuses body on 304', async () => { /* 1st call 200 with etag "a", 2nd call expect header If-None-Match: "a", respond 304; onView called twice with same agents */ });
test('rate limit → delayed view with last data, next delay 300000', async () => { /* 2nd tick responds 403 + x-ratelimit-remaining: 0 → meta.delayed true, nextDelayMs() === 300000 */ });
test('recovers to 60000 after success', async () => { /* 3rd tick 200 → nextDelayMs() === 60000 */ });
test('404 status.json → banner "belum ada status"', async () => {});
```
(Write the assertions in each body as described in its comment.)
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement `github.ts`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(office): github poller with etag and backoff`.

### Task 3: Office scene, chibi agents, panels, page wiring

**Files:**
- Create: `office/index.html`, `office/src/main.ts`, `office/src/scene/office.ts`, `office/src/scene/chibi.ts`, `office/src/ui/panels.ts`, `office/src/ui/office.css`
- Modify: `vite.config.ts` (multi-page input: root `index.html` + `office/index.html`, per Vite 8 multi-page docs; keep `base: './'`)

**Interfaces:**
- Consumes: `createPoller`, `OfficeView`, `isDaytime`, `ROLES`.
- Produces: `createOffice(canvas: HTMLCanvasElement): { setView(v: OfficeView): void; setTheme(t: 'day'|'night'): void }`; `createChibi(role: RoleId): THREE.Group` with `setState(s: AgentState)`; `createPanels(root: HTMLElement): { render(v: OfficeView, meta: { delayed: boolean }): void }`.
- Rules: `OrthographicCamera` isometric (rotation y 45°, x ≈ 35°), drag to pan, pinch/wheel zoom, fixed limits. Room: wooden floor, 2 walls, window (sky colour follows theme), 6 desks in 2 rows, sofa corner, kanban board. Chibi from primitives: big head (≈ 45 % height), black jacket with small dino logo decal (canvas texture), role accent colour and prop per spec table; floating name label (CSS2D or sprite). States: `kerja` at desk with typing bob; `review` at desk holding prop up; `nunggu` standing, arm raised, "!" bubble bounce; `idle` on sofa with "Zzz"; stale → "⏳" over the label. Night theme: dark ambient, desk lamps on, window dark blue. Layout responsive: ≥ 900 px wide → scene left + panel right; narrower (phone) → scene top 55 %, panel below scrolling. Header: title "Dinosaur Rush HQ", "🟢 Live"/"🟠 data tertunda", WIB clock, theme toggle Auto/Siang/Malam (persist in `localStorage`). Stats row: Aktif x/6, Sprint done/total (or "–"), PR open, CI icon. Journal: last 20, `HH:mm WIB · who · text`.

- [ ] **Step 1:** Implement files; `main.ts` builds poller for `mbintangz/dinosaur_rush`, ticks immediately then on `nextDelayMs()`, pauses polling while `document.hidden`.
- [ ] **Step 2:** `npm run lint && npm test && npm run build` → PASS; `dist/office/index.html` and `dist/index.html` both exist.
- [ ] **Step 3:** `npx vite preview` + Playwright screenshots at 1280×800 and 390×844 with a mocked `status.json` (one agent per state, one stale) → all 4 poses visible, labels readable, night theme toggle works.
- [ ] **Step 4:** Commit `feat(office): isometric office scene, chibi agents, panels`.

### Task 4: Status protocol + seed branch

**Files:**
- Create: `office/STATUS_PROTOCOL.md`, `scripts/office-status.sh`
- Branch: `office-status` (orphan, contains only `status.json`)

**Interfaces:**
- Produces: `scripts/office-status.sh <role> <kerja|review|nunggu|idle> "<task text>"` — reads `status.json` + `sha` from `office-status` via `gh api`, updates that role with `since = now (UTC ISO)` and `updatedAt`, `PUT`s back with the `sha`; on HTTP 409 re-reads and retries up to 3 times. Validates role/state; exits 1 on invalid input.
- `STATUS_PROTOCOL.md` (Indonesian, short): when each agent must call it (start task → `kerja`; asking tangbin → `nunggu`; reviewing → `review`; done/waiting for nothing → `idle`), keep task text ≤ 60 chars, never put secrets or private user info in it (file is public), how to set `activePlan`.

- [ ] **Step 1:** Create orphan branch `office-status` with `status.json` = all 6 roles `idle`, `activePlan` = Sprint 1 plan path; push.
- [ ] **Step 2:** Write the script; test manually: `scripts/office-status.sh rukia kerja "Test status"` → file updated on branch; invalid `scripts/office-status.sh zaraki kerja x` → exit 1. Run two invocations in parallel for different roles → both updates present afterwards.
- [ ] **Step 3:** Write `STATUS_PROTOCOL.md`; add one line in `README.md` linking the office URL and protocol.
- [ ] **Step 4:** Commit `feat(office): status protocol and update script`, push, open PR to `development`. After merge, tangbin opens `https://mbintangz.github.io/dinosaur_rush/office/` on phone and PC.
- [ ] **Step 5:** Hand-off to Aizen: every role adopts the protocol (save a pointer in project memory).

---

## Self-review notes
- Spec coverage: scene + chibi + states (T3), panel/stats/journal (T1, T3), theme (T1, T3), refresh 60 s + ETag + backoff (T2), stale rule (T1, T3), subpath hosting (T3), `office-status` branch + protocol (T4), originality constraint (Global Constraints, T3 rules).
- Token count intentionally absent (non-goal).
