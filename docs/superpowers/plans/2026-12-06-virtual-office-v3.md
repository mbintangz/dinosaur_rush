# Virtual Office v3 (Cozy Game Studio) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the single office room into a 22 × 15 cozy game-studio floor with lobby, work area, Aizen's glass office, meeting room, lounge/game corner, pantry and server corner, warm day/night lighting, and auto quality tiers.

**Architecture:** Zone layout and spot positions live as pure data in `office/src/data/layout.ts` (extends Task 3b's `DESK_PROPS`); `office/src/scene/zones/*.ts` builds one zone each from merged/instanced geometry; `office/src/scene/lighting.ts` owns lights + day/night; `office/src/scene/quality.ts` applies tiers.

**Tech Stack:** unchanged (Three.js 0.187, TypeScript, Vitest, Playwright).

**Spec:** `docs/superpowers/specs/2026-12-06-virtual-office-v3-cozy-studio.md` (plus v2 spec for avatars/idle/desks).

**Order:** after the game QA-fix PR. Do v3 Tasks 1–2 before v2 Task 3/3b, then build v2 Task 3/3b directly on the new zones (no throwaway placement on the old room).

## Global Constraints
- No third-party logos, consoles, characters or snack brands; posters = Dinosaur Rush art only.
- `office/src/data/**` pure (no DOM/Three).
- Draw calls ≤ 150 high / ≤ 100 low; triangles ≤ 150k; canvas textures ≤ 512²; ≤ 4 active PointLights.
- Don't touch game `src/` except importing pure helpers (e.g. `nextTier` from `src/render/quality.ts`) and loading `public/assets/dino_bronto.glb`.

## Review Focus
1. **Phone at night, all 6 idle** — tier auto-drops instead of stuttering; ≥ 30 fps in `?quality=low`. Check in Task 4.
2. **Every idle spot reachable** without passing through glass/walls, incl. Aizen's door. Test in Task 1.
3. **Glass partitions never block taps or hide an agent** from the default camera. Check in Task 2.
4. **Mascot GLB missing/404** — primitive fallback, no console error. Check in Task 3.
5. **Day↔night switch while agents walk** — no light pop, crossfade 2 s. Check in Task 4.

---

### Task 1: Zone layout data (pure)
**Files:** Create/extend `office/src/data/layout.ts`; Test `tests/office/layout.test.ts`.
**Interfaces:** `type ZoneId = 'lobby'|'work'|'aizen'|'meeting'|'lounge'|'pantry'|'server'`; `export const ROOM = { w: 22, d: 15 }`; `export const ZONES: Record<ZoneId, { x: number; z: number; w: number; d: number }>` (rects per spec floor plan); `export const SPOTS: Record<Spot, { x: number; z: number; zone: ZoneId; cap: number }>` (v2 `Spot` names: sofa/game/rak → lounge, kopi/pantry → pantry, jendela → back wall, tengah → meeting, desk per role → work/aizen); `export const WAYPOINTS` graph + `path(from: Spot | RoleId, to: Spot | RoleId): {x:number;z:number}[]`; `export const PARTITIONS: readonly Segment[]` (glass/half walls with door gaps).
- [ ] Failing tests: zones inside room and non-overlapping; every spot inside its zone; `path` between every pair of spots/desks exists and no segment crosses a `PARTITIONS` segment except through a door gap; Aizen desk path goes through the glass door.
- [ ] Implement → PASS → commit `feat(office): v3 zone layout data`.

### Task 2: Room shell, zones, materials
**Files:** Modify `office/src/scene/office.ts` (room 22×15, back+left walls, brick accent canvas, 2 big windows, big sprint board, glass partitions: `MeshStandardMaterial` transparent opacity ≤ 0.3, `depthWrite:false`, excluded from tap raycast); create `office/src/scene/zones/{lobby,meeting,lounge,pantry,server}.ts` (each `build(parent, rnd, tier): ZoneHandles`), extend `textures.ts` (brick, rug, whiteboard, poster ×3, wall clock face). Static meshes merged per material.
- [ ] Implement → `npm run lint && npm test && npm run build` → Playwright `?demo=1` screenshots day/night at 1280×800 and 412×915 → reviewer checks spec zone table item by item + IP list → commit `feat(office): cozy studio zones`.

### Task 3: Decor instancing + small life
**Files:** Create `office/src/scene/decor.ts` (InstancedMesh: plants ×3 kinds, books, dino figures, chairs, snack cups; mascot via GLTFLoader from `../assets/dino_bronto.glb` relative to Pages base with primitive fallback), `office/src/scene/ambient.ts` (coffee steam, arcade screen canvas at 5 fps, wall clock in WIB, LED blink, string-light twinkle, leaf sway).
- [ ] Implement → `?stats=1` overlay shows draw calls/triangles → Playwright asserts `renderer.info.render.calls ≤ 150` and triangles ≤ 150k in high, ≤ 100 calls in `?quality=low`; mascot 404 route → fallback + zero console errors → commit `feat(office): decor and ambient life`.

### Task 4: Lighting, day/night, quality tiers
**Files:** Create `office/src/scene/lighting.ts` (`setTheme(t, blendSec=2)`, ≤ 4 PointLights, floor light-pool decals), `office/src/scene/quality.ts` (`applyTier(tier)`; reuse `nextTier` + `createFpsSampler` from `src/render/quality.ts`; `?quality=` override); modify `office/src/main.ts`.
- [ ] Failing tests (pure parts): tier specs per spec (high shadows on, mid 3 lights, low 0 PointLights + decor 0.5 + ambient off except clock/LED).
- [ ] Implement → PASS → Playwright: toggle night during walk, screenshot mid-blend; `?quality=low` 10 s run with CPU throttle 4× logs avg fps → commit `feat(office): warm lighting and quality tiers` → push, PR to `development`.
