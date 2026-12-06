// Denah studio (v3) + meja per role (v2 Task 3b). Data murni, tanpa DOM/Three.
// Koordinat: x kanan, z ke depan (ke kamera). Dinding belakang di z = -ROOM.d/2, dinding kiri di x = -ROOM.w/2.
import { ROLES, type RoleId } from './types';
import type { Spot } from './idle';

export const ROOM = { w: 22, d: 15 } as const;
const X0 = -ROOM.w / 2;
const Z0 = -ROOM.d / 2;

export type ZoneId = 'lobby' | 'work' | 'aizen' | 'meeting' | 'lounge' | 'pantry' | 'server';
export interface Rect {
  readonly x: number;
  readonly z: number;
  readonly w: number;
  readonly d: number;
}
export interface Pt {
  readonly x: number;
  readonly z: number;
}

/** Persegi zona (x,z = pojok kiri-belakang). Lihat denah di spec v3. */
export const ZONES: Record<ZoneId, Rect> = {
  aizen: { x: X0, z: Z0, w: 5, d: 4.5 },
  server: { x: X0, z: -3, w: 5, d: 4 },
  pantry: { x: X0, z: 1, w: 5, d: 6.5 },
  work: { x: -6, z: Z0, w: 10, d: 11.5 },
  lobby: { x: -6, z: 4, w: 10, d: 3.5 },
  meeting: { x: 4, z: Z0, w: 7, d: 5 },
  lounge: { x: 4, z: -2.5, w: 7, d: 10 },
};

export interface Segment {
  readonly a: Pt;
  readonly b: Pt;
  readonly kind: 'glass' | 'half';
}

/** Dinding kaca / setengah dinding. Celah pintu = bagian yang nggak ada segmennya. */
export const DOORS = {
  aizen: { x: -6, z0: -4.6, z1: -3.4 },
  meeting: { x: 4, z0: -4.4, z1: -3.2 },
} as const;

export const PARTITIONS: readonly Segment[] = [
  { a: { x: X0, z: -3 }, b: { x: -6, z: -3 }, kind: 'glass' },
  { a: { x: -6, z: Z0 }, b: { x: -6, z: DOORS.aizen.z0 }, kind: 'glass' },
  { a: { x: -6, z: DOORS.aizen.z1 }, b: { x: -6, z: -3 }, kind: 'glass' },
  { a: { x: 4, z: Z0 }, b: { x: 4, z: DOORS.meeting.z0 }, kind: 'glass' },
  { a: { x: 4, z: DOORS.meeting.z1 }, b: { x: 4, z: -2.5 }, kind: 'glass' },
  { a: { x: 4, z: -2.5 }, b: { x: ROOM.w / 2, z: -2.5 }, kind: 'half' },
];

// ---- meja (v2 Task 3b) ----
export type DeskExtra = 'papers' | 'magnifier' | 'deviceRack' | 'serverRack' | 'rgbKeyboard' | 'sprintBoard' | 'bossChair';

export const DESK_PROPS: Record<RoleId, { monitors: 1 | 2 | 3; extras: readonly DeskExtra[] }> = {
  aizen: { monitors: 1, extras: ['sprintBoard', 'bossChair'] },
  rukia: { monitors: 3, extras: [] },
  ichigo: { monitors: 2, extras: ['rgbKeyboard'] },
  urahara: { monitors: 1, extras: ['magnifier', 'deviceRack'] },
  ulqiorra: { monitors: 1, extras: ['serverRack'] },
  inoue: { monitors: 1, extras: ['papers'] },
};

/** Pusat meja + lebar. Kursi di sisi -z (agent duduk menghadap kamera). */
export const DESKS: Record<RoleId, { x: number; z: number; w: number; d: number }> = {
  aizen: { x: -8.5, z: -5.4, w: 2.2, d: 1.0 },
  rukia: { x: -3.8, z: -2.6, w: 2.4, d: 0.95 },
  ichigo: { x: -0.6, z: -2.6, w: 2.0, d: 0.95 },
  inoue: { x: 2.4, z: -2.6, w: 1.9, d: 0.95 },
  ulqiorra: { x: -3.6, z: 1.2, w: 1.9, d: 0.95 },
  urahara: { x: -0.2, z: 1.2, w: 1.9, d: 0.95 },
};
export const CHAIR_OFFSET = 0.85;
/** Rak samping meja (server Ulqiorra di kiri, rak HP Urahara di kanan). */
export const SIDE_RACKS: Partial<Record<RoleId, Rect>> = {
  ulqiorra: { x: -5.35, z: 0.9, w: 0.5, d: 0.6 },
  urahara: { x: 0.85, z: 0.95, w: 0.4, d: 0.5 },
};

export const seatOf = (r: RoleId): Pt => ({ x: DESKS[r].x, z: DESKS[r].z - CHAIR_OFFSET });

// ---- spot idle ----
export type IdleSpot = Exclude<Spot, 'desk'>;
export interface SpotDef {
  readonly x: number;
  readonly z: number;
  readonly zone: ZoneId;
  readonly cap: number;
  /** Posisi + arah hadap (ry) tiap slot. */
  readonly slots: readonly { x: number; z: number; ry: number; seated: boolean }[];
}

export const SPOTS: Record<IdleSpot, SpotDef> = {
  game: { x: 6.2, z: 0.4, zone: 'lounge', cap: 2, slots: [{ x: 5.8, z: 0.2, ry: Math.PI / 2, seated: true }, { x: 5.8, z: 1.2, ry: Math.PI / 2, seated: true }] },
  sofa: { x: 8.6, z: 2.6, zone: 'lounge', cap: 2, slots: [{ x: 8.1, z: 2.5, ry: 0, seated: true }, { x: 9.1, z: 2.5, ry: 0, seated: true }] },
  rak: { x: 5.4, z: 5.2, zone: 'lounge', cap: 2, slots: [{ x: 5.0, z: 5.3, ry: Math.PI / 2, seated: false }, { x: 5.0, z: 6.2, ry: Math.PI / 2, seated: false }] },
  kopi: { x: -9.4, z: 2.6, zone: 'pantry', cap: 2, slots: [{ x: -9.6, z: 2.3, ry: -Math.PI / 2, seated: false }, { x: -9.6, z: 3.2, ry: -Math.PI / 2, seated: false }] },
  pantry: { x: -8.3, z: 4.6, zone: 'pantry', cap: 2, slots: [{ x: -8.9, z: 5.2, ry: Math.PI / 2, seated: true }, { x: -7.7, z: 5.2, ry: -Math.PI / 2, seated: true }] },
  jendela: { x: -4.2, z: -6.6, zone: 'work', cap: 2, slots: [{ x: -4.7, z: -6.6, ry: Math.PI, seated: false }, { x: -3.7, z: -6.6, ry: Math.PI, seated: false }] },
  tengah: { x: 7.4, z: -4.8, zone: 'meeting', cap: 2, slots: [{ x: 6.8, z: -3.6, ry: Math.PI / 2, seated: false }, { x: 7.9, z: -3.6, ry: -Math.PI / 2, seated: false }] },
};

// ---- graf waypoint ----
const ROW_Z = [-4.6, -1.0, 2.8] as const;
const COL_X = [-5.7, -2.1, 3.7] as const;
type NodeId = string;
const NODES = new Map<NodeId, Pt>();
const EDGES = new Map<NodeId, Set<NodeId>>();
const node = (id: NodeId, p: Pt) => {
  NODES.set(id, p);
  if (!EDGES.has(id)) EDGES.set(id, new Set());
  return id;
};
const link = (a: NodeId, b: NodeId) => {
  EDGES.get(a)!.add(b);
  EDGES.get(b)!.add(a);
};

// koridor: tiap baris diisi node di kolom + titik akses meja/spot, lalu disambung berurutan
const rowExtra: Record<number, { id: NodeId; x: number }[]> = {
  0: [
    { id: 'via:jendela', x: SPOTS.jendela.x },
    { id: 'via:rukia', x: DESKS.rukia.x },
    { id: 'via:ichigo', x: DESKS.ichigo.x },
    { id: 'via:inoue', x: DESKS.inoue.x },
  ],
  1: [
    { id: 'server', x: -7.5 },
    { id: 'via:ulqiorra', x: DESKS.ulqiorra.x },
    { id: 'via:urahara', x: DESKS.urahara.x },
    { id: 'lounge:a', x: 5.2 },
  ],
  2: [
    { id: 'pantry', x: -7.5 },
    { id: 'lobby', x: -1.0 },
    { id: 'lounge:b', x: 5.2 },
  ],
};
ROW_Z.forEach((z, r) => {
  const pts = [...COL_X.map((x, c) => ({ id: `n${r}${c}`, x })), ...rowExtra[r]].sort((a, b) => a.x - b.x);
  pts.forEach((p) => node(p.id, { x: p.x, z }));
  for (let i = 1; i < pts.length; i++) link(pts[i - 1].id, pts[i].id);
});
// kolom
node('door:aizen:out', { x: COL_X[0], z: (DOORS.aizen.z0 + DOORS.aizen.z1) / 2 });
node('door:meeting:out', { x: COL_X[2], z: (DOORS.meeting.z0 + DOORS.meeting.z1) / 2 });
link('n00', 'door:aizen:out');
link('door:aizen:out', 'n10');
link('n02', 'door:meeting:out');
link('door:meeting:out', 'n12');
link('n10', 'n20');
link('n01', 'n11');
link('n11', 'n21');
link('n12', 'n22');
// ruang kaca Aizen (lewat pintu)
node('door:aizen:in', { x: -6.7, z: NODES.get('door:aizen:out')!.z });
node('via:aizen', { x: -7.0, z: seatOf('aizen').z });
link('door:aizen:out', 'door:aizen:in');
link('door:aizen:in', 'via:aizen');
// ruang rapat (lewat pintu)
node('door:meeting:in', { x: 4.8, z: NODES.get('door:meeting:out')!.z });
node('via:tengah', { x: 5.6, z: -3.6 });
link('door:meeting:out', 'door:meeting:in');
link('door:meeting:in', 'via:tengah');

const VIA: Record<IdleSpot | RoleId, NodeId> = {
  jendela: 'via:jendela',
  kopi: 'pantry',
  pantry: 'pantry',
  tengah: 'via:tengah',
  game: 'lounge:a',
  sofa: 'lounge:b',
  rak: 'lounge:b',
  aizen: 'via:aizen',
  rukia: 'via:rukia',
  ichigo: 'via:ichigo',
  inoue: 'via:inoue',
  ulqiorra: 'via:ulqiorra',
  urahara: 'via:urahara',
};

export type Place = IdleSpot | RoleId;
const isRole = (p: Place): p is RoleId => (ROLES as readonly string[]).includes(p);
/** Titik tujuan akhir tempat (slot 0 buat spot, kursi buat meja). */
export const placePos = (p: Place, slot = 0): Pt => {
  if (isRole(p)) return seatOf(p);
  const s = SPOTS[p].slots[Math.min(slot, SPOTS[p].slots.length - 1)];
  return { x: s.x, z: s.z };
};

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);

function shortest(from: NodeId, to: NodeId): NodeId[] {
  const d = new Map<NodeId, number>([[from, 0]]);
  const prev = new Map<NodeId, NodeId>();
  const open = new Set<NodeId>([from]);
  while (open.size) {
    let cur: NodeId | null = null;
    for (const n of open) if (cur === null || d.get(n)! < d.get(cur)!) cur = n;
    open.delete(cur!);
    if (cur === to) break;
    for (const nb of EDGES.get(cur!)!) {
      const nd = d.get(cur!)! + dist(NODES.get(cur!)!, NODES.get(nb)!);
      if (nd < (d.get(nb) ?? Infinity)) {
        d.set(nb, nd);
        prev.set(nb, cur!);
        open.add(nb);
      }
    }
  }
  if (!d.has(to)) return [];
  const out = [to];
  while (out[0] !== from) out.unshift(prev.get(out[0])!);
  return out;
}

/** Jalur dari tempat ke tempat lewat waypoint (nggak nembus kaca/meja). Titik pertama = posisi asal. */
export function path(from: Place, to: Place, fromSlot = 0, toSlot = 0): Pt[] {
  const a = placePos(from, fromSlot);
  const b = placePos(to, toSlot);
  if (from === to) return [a, b];
  const mid = shortest(VIA[from], VIA[to]).map((id) => NODES.get(id)!);
  return [a, ...mid, b];
}

/** Buat tes / debug: semua sisi graf. */
export function graphEdges(): [Pt, Pt][] {
  const out: [Pt, Pt][] = [];
  for (const [a, nbs] of EDGES) for (const b of nbs) if (a < b) out.push([NODES.get(a)!, NODES.get(b)!]);
  return out;
}
export const PLACES: readonly Place[] = [...(Object.keys(SPOTS) as IdleSpot[]), ...ROLES];
