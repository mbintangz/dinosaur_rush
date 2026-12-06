import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PARTITIONS, ROOM } from '../data/layout';
import { buildDesks, type DeskHandles } from './deskProps';
import type { Dots } from './dots';
import { createKit, seeded } from './kit';
import { brick, kanban, liveCanvas, toon, windowView, woodFloor } from './textures';
import { plant, texPlane } from './zones/common';
import { buildLobby } from './zones/lobby';
import { buildLounge, type LoungeHandles } from './zones/lounge';
import { buildMeeting } from './zones/meeting';
import { buildPantry } from './zones/pantry';
import { buildServer } from './zones/server';

const X0 = -ROOM.w / 2;
const Z0 = -ROOM.d / 2;
const WALL_H = 3.6;

export interface Studio {
  readonly desks: DeskHandles;
  readonly lounge: LoungeHandles;
  readonly serverLeds: Dots;
  readonly windows: THREE.MeshBasicMaterial[];
  readonly clock: ReturnType<typeof liveCanvas>;
  readonly glass: THREE.Mesh[];
  readonly mascotSpot: THREE.Vector3;
  readonly steamAt: THREE.Vector3;
  /** Bohlam yang nyala kuning pas malam (kap lampu meja + gantung pantry, string lights). */
  readonly nightGlow: Dots[];
}

/** Ruangan studio 22×15 (spec v3): cangkang, zona, meja. Barang statis digabung per warna. */
export function buildStudio(scene: THREE.Scene): Studio {
  const root = new THREE.Group();
  root.name = 'studio';
  scene.add(root);
  const kit = createKit();
  const rnd = seeded(20261206);
  const ctx = { kit, parent: root, rnd };

  // lantai kayu madu
  const floorTex = woodFloor();
  floorTex.repeat.set(ROOM.w / 4, ROOM.d / 4);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(ROOM.w, 0.3, ROOM.d), [
    toon(0x9a6a3a), toon(0x9a6a3a), toon(0xffffff, { map: floorTex }), toon(0x9a6a3a), toon(0x9a6a3a), toon(0x9a6a3a),
  ]);
  floor.position.y = -0.15;
  root.add(floor);
  // dinding belakang plester krem, dinding kiri bata
  kit.box(ROOM.w, WALL_H, 0.25, 0xf4ece0, 0, WALL_H / 2, Z0 - 0.125);
  const brickTex = brick();
  brickTex.repeat.set(ROOM.d / 3, WALL_H / 3);
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.25, WALL_H, ROOM.d + 0.25), toon(0xffffff, { map: brickTex }));
  left.position.set(X0 - 0.125, WALL_H / 2, -0.125);
  root.add(left);
  kit.box(ROOM.w, 0.16, 0.05, 0xc9b79c, 0, 0.08, Z0 + 0.025);

  // 2 jendela besar + papan sprint besar + jam dinding
  const windows: THREE.MeshBasicMaterial[] = [];
  for (const [x, w] of [[-4.2, 2.6], [2.7, 2.2]] as const) {
    kit.box(w + 0.2, 1.9, 0.08, 0xffffff, x, 2.1, Z0 + 0.04);
    const win = texPlane(root, windowView(true), w, 1.7, x, 2.1, Z0 + 0.09);
    windows.push(win.material as THREE.MeshBasicMaterial);
    kit.box(0.05, 1.7, 0.03, 0xffffff, x, 2.1, Z0 + 0.11);
    kit.box(w + 0.3, 0.06, 0.25, 0xffffff, x, 1.22, Z0 + 0.12); // ambang
  }
  kit.box(3.8, 2.1, 0.05, 0x6b4a2a, -0.75, 2.05, Z0 + 0.03);
  texPlane(root, kanban(), 3.6, 1.9, -0.75, 2.05, Z0 + 0.07);
  const clock = liveCanvas(128, 128);
  kit.cyl(0.36, 0.36, 0.06, 0x3b2a1e, -0.75, 3.35, Z0 + 0.05, 20);
  const clockMesh = texPlane(root, clock.tex, 0.62, 0.62, -0.75, 3.35, Z0 + 0.09, 0, true);
  clockMesh.renderOrder = 1;

  // karpet besar area kerja (hijau zaitun)
  kit.box(9.6, 0.02, 6.4, 0x7a8a4a, -0.8, 0.01, -0.7);

  // partisi kaca (ruang kaca Aizen + ruang rapat). Kaca nggak ikut raycast tap.
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.22, depthWrite: false, roughness: 0.1, metalness: 0 });
  const glass: THREE.Mesh[] = [];
  const panes: THREE.BufferGeometry[] = [];
  for (const p of PARTITIONS) {
    if (p.kind !== 'glass') continue;
    const dx = p.b.x - p.a.x;
    const dz = p.b.z - p.a.z;
    const len = Math.hypot(dx, dz);
    const cx = (p.a.x + p.b.x) / 2;
    const cz = (p.a.z + p.b.z) / 2;
    const ry = Math.atan2(-dz, dx);
    panes.push(new THREE.PlaneGeometry(len, 2.5).rotateY(ry).translate(cx, 1.3, cz));
    const frame = cx < 0 ? 0x6b4fa3 : 0x3a404c; // rangka aksen role Aizen
    kit.at(cx, 0, cz, ry, () => {
      kit.box(len, 0.06, 0.06, frame, 0, 2.58, 0);
      kit.box(len, 0.08, 0.08, frame, 0, 0.04, 0);
      kit.box(0.06, 2.6, 0.06, frame, -len / 2, 1.3, 0);
      kit.box(0.06, 2.6, 0.06, frame, len / 2, 1.3, 0);
    });
  }
  // semua panel kaca = 1 mesh (1 draw call)
  const pane = new THREE.Mesh(mergeGeometries(panes, false)!, glassMat);
  pane.raycast = () => {};
  pane.renderOrder = 2;
  root.add(pane);
  glass.push(pane);
  // ruang kaca Aizen: rak buku mini + tanaman besar + karpet
  kit.box(3.6, 0.02, 3.2, 0x5c4a7a, -8.6, 0.012, -5.3);
  kit.box(0.35, 1.5, 1.4, 0x6b4428, -10.8, 0.75, -4.0);
  for (let i = 0; i < 8; i++) kit.box(0.2, 0.28, 0.1, [0x6b4fa3, 0xe8e2d4, 0x2c4a7a][i % 3], -10.7, 0.5 + Math.floor(i / 4) * 0.5, -4.5 + (i % 4) * 0.25);
  plant(kit, 1, -10.5, -7.0, 1.2);

  // tanaman tersebar
  const pots: [number, number, number][] = [[-5.6, -7.0, 0], [3.5, -7.0, 2], [-5.6, 3.6, 1], [3.6, 3.6, 0], [-6.4, -2.6, 2]];
  for (const [x, z, k] of pots) plant(kit, k, x, z, 0.9);

  const desks = buildDesks(kit, root, rnd);
  const { mascotSpot } = buildLobby(ctx);
  buildMeeting(ctx);
  const lounge = buildLounge(ctx);
  const { steamAt, pendantAt } = buildPantry(ctx);
  desks.bulbs.setScale(desks.bulbs.add(pendantAt.x, pendantAt.y, pendantAt.z, 0xdddddd), 2);
  const { leds: serverLeds } = buildServer(ctx);

  const merged = kit.flush(root);
  if (merged) {
    merged.matrixAutoUpdate = false;
    merged.userData.cast = true;
  }
  return {
    desks,
    lounge,
    serverLeds,
    windows,
    clock,
    glass,
    mascotSpot,
    steamAt,
    nightGlow: [desks.bulbs, lounge.lights],
  };
}

/** Gambar ulang jam dinding (jam WIB). */
export function drawClock(c: ReturnType<typeof liveCanvas>, h: number, m: number) {
  const g = c.g;
  g.clearRect(0, 0, 128, 128);
  g.fillStyle = '#fffaf0';
  g.beginPath();
  g.arc(64, 64, 60, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#3b2a1e';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.fillRect(64 + Math.sin(a) * 50 - 2, 64 - Math.cos(a) * 50 - 2, 4, 4);
  }
  const hand = (a: number, len: number, w: number) => {
    g.lineWidth = w;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(64, 64);
    g.lineTo(64 + Math.sin(a) * len, 64 - Math.cos(a) * len);
    g.stroke();
  };
  g.strokeStyle = '#3b2a1e';
  hand(((h % 12) + m / 60) * (Math.PI / 6), 30, 6);
  hand(m * (Math.PI / 30), 44, 4);
  c.tex.needsUpdate = true;
}
