import { describe, expect, test } from 'vitest';
import {
  DESKS,
  DESK_PROPS,
  graphEdges,
  PARTITIONS,
  path,
  PLACES,
  ROOM,
  SIDE_RACKS,
  SPOTS,
  ZONES,
  type Pt,
  type Rect,
  type ZoneId,
} from '../../office/src/data/layout';
import { ROLES } from '../../office/src/data/types';

const inRect = (p: Pt, r: Rect) => p.x >= r.x && p.x <= r.x + r.w && p.z >= r.z && p.z <= r.z + r.d;
const cross = (p: Pt, q: Pt, r: Pt) => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
function segHit(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const d1 = cross(c, d, a), d2 = cross(c, d, b), d3 = cross(a, b, c), d4 = cross(a, b, d);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}
/** sisi persegi (diperbesar m) */
function rectSides(r: Rect, m: number): [Pt, Pt][] {
  const x0 = r.x - m, z0 = r.z - m, x1 = r.x + r.w + m, z1 = r.z + r.d + m;
  return [
    [{ x: x0, z: z0 }, { x: x1, z: z0 }],
    [{ x: x1, z: z0 }, { x: x1, z: z1 }],
    [{ x: x1, z: z1 }, { x: x0, z: z1 }],
    [{ x: x0, z: z1 }, { x: x0, z: z0 }],
  ];
}
const deskRect = (r: (typeof ROLES)[number]): Rect => {
  const d = DESKS[r];
  return { x: d.x - d.w / 2, z: d.z - d.d / 2, w: d.w, d: d.d };
};
const obstacles: Rect[] = [...ROLES.map(deskRect), ...Object.values(SIDE_RACKS)];

describe('zones', () => {
  test('inside the room and not overlapping', () => {
    const room: Rect = { x: -ROOM.w / 2, z: -ROOM.d / 2, w: ROOM.w, d: ROOM.d };
    const zs = Object.entries(ZONES) as [ZoneId, Rect][];
    let area = 0;
    for (const [, z] of zs) {
      expect(inRect({ x: z.x, z: z.z }, room) && inRect({ x: z.x + z.w, z: z.z + z.d }, room)).toBe(true);
      area += z.w * z.d;
    }
    for (let i = 0; i < zs.length; i++)
      for (let j = i + 1; j < zs.length; j++) {
        const a = zs[i][1], b = zs[j][1];
        const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const oz = Math.min(a.z + a.d, b.z + b.d) - Math.max(a.z, b.z);
        expect(ox <= 1e-9 || oz <= 1e-9, `${zs[i][0]} vs ${zs[j][0]}`).toBe(true);
      }
    expect(area).toBeCloseTo(ROOM.w * ROOM.d);
  });

  test('every spot and its slots inside its zone; desks in work / aizen', () => {
    for (const [id, s] of Object.entries(SPOTS)) {
      expect(inRect(s, ZONES[s.zone]), id).toBe(true);
      expect(s.slots).toHaveLength(s.cap);
      for (const sl of s.slots) expect(inRect(sl, ZONES[s.zone]), `${id} slot`).toBe(true);
    }
    for (const r of ROLES) expect(inRect(DESKS[r], ZONES[r === 'aizen' ? 'aizen' : 'work']), r).toBe(true);
  });
});

describe('paths', () => {
  test('graph edges never cross glass/half walls or desks', () => {
    for (const [a, b] of graphEdges()) {
      for (const p of PARTITIONS) expect(segHit(a, b, p.a, p.b), `${JSON.stringify(a)}→${JSON.stringify(b)}`).toBe(false);
      for (const o of obstacles) for (const [c, d] of rectSides(o, 0.15)) expect(segHit(a, b, c, d)).toBe(false);
    }
  });

  test('every pair of places is connected and no leg crosses a partition', () => {
    for (const from of PLACES)
      for (const to of PLACES) {
        const pts = path(from, to);
        expect(pts.length, `${from}→${to}`).toBeGreaterThanOrEqual(2);
        for (let i = 1; i < pts.length; i++)
          for (const p of PARTITIONS) expect(segHit(pts[i - 1], pts[i], p.a, p.b), `${from}→${to} leg ${i}`).toBe(false);
      }
  });

  test('Aizen walks through the glass door', () => {
    const pts = path('aizen', 'kopi');
    const crossesDoor = pts.some((p, i) => i > 0 && (pts[i - 1].x + 6) * (p.x + 6) < 0 && Math.abs(p.z - -4) < 0.6);
    expect(crossesDoor).toBe(true);
  });
});

describe('desk layout (v2 Task 3b)', () => {
  test('monitor counts per spec', () => {
    expect(Object.fromEntries(ROLES.map((r) => [r, DESK_PROPS[r].monitors]))).toEqual({ aizen: 1, rukia: 3, ichigo: 2, urahara: 1, ulqiorra: 1, inoue: 1 });
    expect(ROLES.reduce((n, r) => n + DESK_PROPS[r].monitors, 0)).toBeLessThanOrEqual(9);
  });
  test('extras per spec', () => {
    expect(DESK_PROPS.inoue.extras).toContain('papers');
    expect(DESK_PROPS.urahara.extras).toEqual(expect.arrayContaining(['magnifier', 'deviceRack']));
    expect(DESK_PROPS.ulqiorra.extras).toContain('serverRack');
    expect(DESK_PROPS.aizen.extras).toEqual(expect.arrayContaining(['sprintBoard', 'bossChair']));
    expect(DESK_PROPS.ichigo.extras).toContain('rgbKeyboard');
  });
});
