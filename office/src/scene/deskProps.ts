import * as THREE from 'three';
import { CHAIR_OFFSET, DESKS, DESK_PROPS, SIDE_RACKS } from '../data/layout';
import { ROLE_INFO, type AgentState, type RoleId } from '../data/types';
import { createDots, type Dots } from './dots';
import type { Kit } from './kit';
import { kanban } from './textures';

const hex = (c: string) => parseInt(c.slice(1), 16);
const SCREEN_ON = 0x9fd8ff;
const SCREEN_OFF = 0x2a3140;

export interface DeskHandles {
  /** Index layar per role di `screenDots` (total ≤ 9, 1 draw call). */
  readonly screens: Record<RoleId, number[]>;
  readonly screenDots: Dots;
  /** Kap lampu meja (+ lampu gantung pantry ditambah studio), 1 draw call. */
  readonly bulbs: Dots;
  readonly leds: Dots;
  setScreens(role: RoleId, on: boolean): void;
  setServerLeds(state: AgentState, ciFailed: boolean, t: number): void;
}

/** Meja tiap role sesuai v2 Task 3b. Barang statis lewat kit (digabung), layar/LED/lampu terpisah. */
export function buildDesks(kit: Kit, parent: THREE.Object3D, rnd: () => number): DeskHandles {
  const screens = {} as Record<RoleId, number[]>;
  const screenDots = createDots(parent, new THREE.PlaneGeometry(0.74, 0.42), 12);
  const bulbs = createDots(parent, new THREE.ConeGeometry(0.12, 0.14, 10, 1, true), 8, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
  const leds = createDots(parent, new THREE.BoxGeometry(0.04, 0.03, 0.01), 8);

  for (const role of Object.keys(DESKS) as RoleId[]) {
    const d = DESKS[role];
    const accent = hex(ROLE_INFO[role].accent);
    const props = DESK_PROPS[role];
    const boss = role === 'aizen';
    screens[role] = [];

    kit.at(d.x, 0, d.z, 0, () => {
      // meja
      kit.box(d.w, 0.08, d.d, boss ? 0x6b4a2e : 0xe9d6b6, 0, 0.74, 0);
      if (boss) kit.box(d.w - 0.1, 0.7, 0.06, 0x5a3d25, 0, 0.36, d.d / 2 - 0.05); // panel depan meja bos
      for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) kit.box(0.06, 0.72, 0.06, 0x7d828c, lx * (d.w / 2 - 0.08), 0.36, lz * (d.d / 2 - 0.08));
      // monitor menghadap kursi (-z); kamera lihat punggung monitor
      const n = props.monitors;
      const xs = n === 1 ? [0] : n === 2 ? [-0.42, 0.42] : [-0.8, 0, 0.8];
      xs.forEach((mx, i) => {
        const ry = n === 3 && i !== 1 ? (mx < 0 ? -1 : 1) * (20 * Math.PI) / 180 : 0;
        kit.at(mx, 0, 0.18, ry, () => {
          kit.box(0.82, 0.5, 0.05, 0x23262d, 0, 1.13, 0);
          kit.box(0.08, 0.26, 0.08, 0x23262d, 0, 0.9, 0.02);
          kit.box(0.3, 0.02, 0.2, 0x23262d, 0, 0.79, 0.02);
          kit.box(0.08, 0.08, 0.005, [0xffe066, 0x8ce99a, 0xffa8a8][i % 3], 0.33, 1.3, 0.028); // sticky note di punggung
        });
        screens[role].push(screenDots.add(d.x + mx - Math.sin(ry) * 0.03, 1.13, d.z + 0.18 - 0.03 * Math.cos(ry), SCREEN_OFF, 0, Math.PI + ry));
      });
      // keyboard + mouse
      kit.box(0.55, 0.03, 0.18, 0xdedede, 0, 0.795, -0.2);
      kit.box(0.08, 0.03, 0.12, 0xdedede, 0.42, 0.795, -0.2);
      if (props.extras.includes('rgbKeyboard')) kit.box(0.57, 0.012, 0.012, accent, 0, 0.8, -0.11);
      // mug warna role
      kit.cyl(0.06, 0.06, 0.13, accent, -d.w / 2 + 0.25, 0.84, -0.15, 10);
      // lampu meja
      kit.box(0.035, 0.42, 0.035, 0x444444, d.w / 2 - 0.18, 0.99, 0.25);
      kit.cyl(0.08, 0.08, 0.02, 0x444444, d.w / 2 - 0.18, 0.79, 0.25, 10);
      // tanaman kecil di bawah meja
      kit.cyl(0.12, 0.1, 0.22, 0xc0643c, d.w / 2 - 0.25, 0.11, 0.25, 8);
      kit.ball(0.2, 0x3fa34d, d.w / 2 - 0.25, 0.36, 0.25, 1, 0.9, 1);
      if (props.extras.includes('papers')) {
        for (let k = 0; k < 4; k++) {
          const px = -0.75 + k * 0.42 + (rnd() - 0.5) * 0.1;
          const sheets = 3 + Math.floor(rnd() * 4);
          for (let h = 0; h < sheets; h++) kit.box(0.3, 0.012, 0.22, h % 2 ? 0xffffff : 0xf3f0e6, px, 0.785 + h * 0.014, -0.32 + (rnd() - 0.5) * 0.06, (rnd() - 0.5) * 0.3);
        }
        kit.cyl(0.05, 0.05, 0.12, 0x5c6b8a, d.w / 2 - 0.45, 0.84, -0.3, 8); // gelas pulpen
      }
      if (props.extras.includes('magnifier')) {
        kit.geo(new THREE.TorusGeometry(0.08, 0.018, 6, 14), 0xd4a017, new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(-0.55, 0.8, -0.3));
        kit.box(0.04, 0.02, 0.18, 0x5b3a1e, -0.55, 0.8, -0.16);
      }
      // kursi (gaming chair warna aksen; Aizen kursi bos sandaran tinggi)
      kit.at(0, 0, -CHAIR_OFFSET, 0, () => {
        const tall = props.extras.includes('bossChair');
        kit.box(0.62, 0.1, 0.56, 0x2b2e36, 0, 0.44, 0);
        kit.box(0.62, tall ? 1.05 : 0.68, 0.1, tall ? 0x3a2a4a : 0x2b2e36, 0, tall ? 1.0 : 0.82, -0.3);
        kit.box(0.5, 0.08, 0.02, accent, 0, tall ? 1.4 : 1.05, -0.24);
        kit.cyl(0.04, 0.04, 0.36, 0x777777, 0, 0.22, 0, 8);
        kit.box(0.6, 0.04, 0.06, 0x333333, 0, 0.04, 0);
        kit.box(0.06, 0.04, 0.6, 0x333333, 0, 0.04, 0);
      });
    });
    bulbs.add(d.x + d.w / 2 - 0.18, 1.2, d.z + 0.2, 0xdddddd, Math.PI);
  }

  // rak samping: server mini Ulqiorra (LED) dan rak HP uji Urahara
  const sr = SIDE_RACKS.ulqiorra!;
  kit.box(sr.w, 1.3, sr.d, 0x1f232b, sr.x + sr.w / 2, 0.65, sr.z + sr.d / 2);
  for (let i = 0; i < 5; i++) kit.box(sr.w - 0.06, 0.02, 0.01, 0x3a404c, sr.x + sr.w / 2, 0.25 + i * 0.22, sr.z + sr.d + 0.001);
  for (let i = 0; i < 5; i++) leds.add(sr.x + 0.1 + (i % 2) * 0.08, 0.32 + i * 0.22, sr.z + sr.d + 0.01, 0x3ddc84);
  const dr = SIDE_RACKS.urahara!;
  kit.box(dr.w, 0.9, dr.d, 0x8a6a4a, dr.x + dr.w / 2, 0.45, dr.z + dr.d / 2);
  for (let i = 0; i < 3; i++) {
    kit.box(0.14, 0.24, 0.02, 0x1a1a1a, dr.x + dr.w / 2, 0.98, dr.z + 0.1 + i * 0.15, 0);
    kit.box(0.12, 0.2, 0.005, [0x7ce0ff, 0xffd86b, 0x9dff8a][i], dr.x + dr.w / 2, 0.98, dr.z + 0.1 + i * 0.15 + 0.012);
  }

  // papan sprint kecil di ruang kaca Aizen
  const sb = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.0), new THREE.MeshBasicMaterial({ map: kanban() }));
  sb.position.set(DESKS.aizen.x, 2.0, -7.5 + 0.02);
  parent.add(sb);
  kit.box(1.7, 1.1, 0.03, 0x5a3d25, DESKS.aizen.x, 2.0, -7.5 + 0.01);

  return {
    screens,
    screenDots,
    bulbs,
    leds,
    setScreens(role, on) {
      for (const i of screens[role]) screenDots.setColor(i, on ? SCREEN_ON : SCREEN_OFF);
    },
    setServerLeds(state, ciFailed, t) {
      const hz = state === 'kerja' ? 6 : 1.5;
      for (let i = 0; i < leds.count; i++) {
        const on = Math.sin(t * hz * Math.PI * 2 + i * 1.3) > -0.2;
        leds.setColor(i, ciFailed ? (on ? 0xff3b30 : 0x5a1410) : on ? 0x3ddc84 : 0x14421f);
      }
    },
  };
}

