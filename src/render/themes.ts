import * as THREE from 'three';
import type { ThemeId } from '../logic/stages';
import type { Skins } from './obstacles';
import * as S from './skins';

export type { ThemeId };

export interface DecorPart {
  readonly geo: () => THREE.BufferGeometry;
  readonly color: number;
  readonly pos: readonly [number, number, number];
  readonly scale?: readonly [number, number, number];
}

export interface DecorType {
  readonly parts: readonly DecorPart[];
  /** Bobot kemunculan di slotnya. */
  readonly weight: number;
  /** Rentang skala acak. */
  readonly size: readonly [number, number];
  /** true = latar jauh (bukit/bukit pasir), x 13-22 dari tengah. */
  readonly far?: boolean;
}

export interface Theme {
  readonly id: ThemeId;
  readonly sky: number;
  readonly fog: number;
  readonly fogNear: number;
  readonly fogFar: number;
  /** Warna tanah di luar jalur. */
  readonly ground: number;
  /** Jalur: dua warna strip + garis lajur. */
  readonly track: { readonly a: string; readonly b: string; readonly line: string };
  /** Warna bawah hemisphere light (pantulan tanah). */
  readonly bounce: number;
  /** Tiap berapa unit jalur melintasi sungai / lumpur / rawa. */
  readonly stripEvery: number;
  readonly strip: 'river' | 'mud' | 'swamp';
  readonly stripColor: number;
  readonly skins: Skins;
  readonly decor: readonly DecorType[];
}

const ico = (r: number, d = 0) => () => new THREE.IcosahedronGeometry(r, d);
const cone = (r: number, h: number, seg = 7) => () => new THREE.ConeGeometry(r, h, seg);
const cyl = (r0: number, r1: number, h: number, seg = 6) => () => new THREE.CylinderGeometry(r0, r1, h, seg);
const dome = (r: number) => () => new THREE.SphereGeometry(r, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2);
const dode = (r: number) => () => new THREE.DodecahedronGeometry(r, 0);

const tree = (crown: number): DecorType => ({
  weight: 3,
  size: [0.9, 1.3],
  parts: [
    { geo: cyl(0.18, 0.25, 1.4), color: 0x7a5230, pos: [0, 0.7, 0] },
    { geo: cone(1.2, 2.4), color: crown, pos: [0, 2.4, 0] },
  ],
});

export const THEMES: Record<ThemeId, Theme> = {
  land: {
    id: 'land',
    sky: 0x8fd3ff,
    fog: 0x8fd3ff,
    fogNear: 35,
    fogFar: 75,
    ground: 0x6cc04a,
    track: { a: '#d9b77a', b: '#cba565', line: '#f3e1b0' },
    bounce: 0x6a8f3a,
    stripEvery: 120,
    strip: 'river',
    stripColor: 0x4fb3e8,
    skins: { block: S.buildBoulder, low: S.buildLog, high: S.buildVineArch, rock: S.buildMossyPile },
    decor: [
      tree(0x3fa34d),
      tree(0x2f8a3e),
      { weight: 3, size: [0.8, 1.4], parts: [{ geo: ico(0.7, 1), color: 0x4fae45, pos: [0, 0.45, 0], scale: [1.3, 0.9, 1.3] }] },
      { weight: 2, size: [0.8, 1.2], parts: [{ geo: ico(0.6), color: 0x58b84a, pos: [0, 0.3, 0], scale: [1.3, 0.7, 1.3] }] },
      { weight: 1, size: [4, 7], far: true, parts: [{ geo: dome(1), color: 0x5fb84a, pos: [0, 0, 0], scale: [1.6, 0.8, 1.2] }] },
    ],
  },
  dirt: {
    id: 'dirt',
    sky: 0xffd59a,
    fog: 0xf5d3a0,
    fogNear: 32,
    fogFar: 75,
    ground: 0xe8c27a,
    track: { a: '#c9955a', b: '#bb8649', line: '#f2d9a8' },
    bounce: 0xb08a4a,
    stripEvery: 150,
    strip: 'mud',
    stripColor: 0x6b4426,
    skins: { block: S.buildSandstonePillar, low: S.buildDeadTrunk, high: S.buildRopeVine, rock: S.buildClayPile },
    decor: [
      // sikas: batang gemuk + kipas daun
      {
        weight: 3,
        size: [0.9, 1.3],
        parts: [
          { geo: cyl(0.3, 0.38, 1.2, 7), color: 0x8a6a3e, pos: [0, 0.6, 0] },
          { geo: cone(1.1, 0.9, 8), color: 0x7fa33a, pos: [0, 1.55, 0], scale: [1, -1, 1] },
        ],
      },
      { weight: 3, size: [0.7, 1.4], parts: [{ geo: dode(0.6), color: 0xe9dcc2, pos: [0, 0.35, 0], scale: [1.3, 0.8, 1] }] },
      { weight: 2, size: [0.7, 1.1], parts: [{ geo: cyl(0.08, 0.1, 1.2, 5), color: 0x5f8a3a, pos: [0, 0.6, 0] }, { geo: ico(0.3), color: 0x6f9a3a, pos: [0, 1.25, 0] }] },
      { weight: 1, size: [4, 8], far: true, parts: [{ geo: dome(1), color: 0xf0c98a, pos: [0, 0, 0], scale: [2, 0.6, 1.2] }] },
    ],
  },
  forest: {
    id: 'forest',
    sky: 0xa8e6b0,
    fog: 0x9fd8a6,
    fogNear: 20,
    fogFar: 60,
    ground: 0x3e7d3a,
    track: { a: '#8a6a45', b: '#7c5e3c', line: '#c9b085' },
    bounce: 0x2f5f2a,
    stripEvery: 100,
    strip: 'swamp',
    stripColor: 0x2f5a3a,
    skins: { block: S.buildForestBoulder, low: S.buildRottenLog, high: S.buildVineCurtain, rock: S.buildMushroomRocks },
    decor: [
      // konifer tinggi: 2 kerucut tumpuk
      {
        weight: 4,
        size: [1, 1.5],
        parts: [
          { geo: cyl(0.2, 0.28, 1.6), color: 0x5a3a22, pos: [0, 0.8, 0] },
          { geo: cone(1.3, 2.4), color: 0x1f6b32, pos: [0, 2.3, 0] },
          { geo: cone(0.95, 2), color: 0x2a7f3c, pos: [0, 3.5, 0] },
        ],
      },
      { weight: 3, size: [1, 1.6], parts: [{ geo: cone(0.9, 1.2, 6), color: 0x3c9a3e, pos: [0, 0.5, 0], scale: [1.4, 1, 1.4] }] },
      {
        weight: 2,
        size: [0.8, 1.5],
        parts: [
          { geo: cyl(0.12, 0.16, 0.7, 6), color: 0xf3ead6, pos: [0, 0.35, 0] },
          { geo: dome(0.45), color: 0xd9412f, pos: [0, 0.68, 0] },
        ],
      },
      { weight: 1, size: [1.6, 2.4], far: true, parts: [{ geo: cyl(0.4, 0.6, 6), color: 0x4a3524, pos: [0, 3, 0] }, { geo: cone(2.4, 6), color: 0x195a2b, pos: [0, 7, 0] }] },
    ],
  },
};
