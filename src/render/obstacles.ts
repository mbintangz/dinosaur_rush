import * as THREE from 'three';
import { CONFIG } from '../logic/config';
import type { FreeObstacle } from '../logic/free/collide';
import type { Obstacle, ObstacleKind } from '../logic/track';
import { disposeObject } from './dispose';

const AHEAD = 70;
const BEHIND = 6;

export type Skins = Readonly<Record<ObstacleKind, () => THREE.Object3D>>;

/** Pool mesh per jenis: cuma rintangan di dekat dino yang dirender. Skin ikut tema. */
/** behind = jarak di belakang dino yang masih dirender (mode bebas: kamera lebih tinggi & jauh). */
export function createObstacleView(scene: THREE.Scene, skins: Skins, behind = BEHIND) {
  const pools: Record<ObstacleKind, THREE.Object3D[]> = { block: [], low: [], high: [], rock: [] };

  const get = (kind: ObstacleKind, i: number) => {
    const pool = pools[kind];
    if (!pool[i]) {
      const obj = skins[kind]();
      // setengah lebar skin asli, buat skala rintangan mode bebas (low/high 5 u)
      obj.userData.baseHw = Math.max(0.1, new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3()).x / 2);
      scene.add(obj);
      pool[i] = obj;
    }
    return pool[i];
  };

  return {
    /** Mode lane: x dari lane. Mode bebas: x dunia + skala lebar dari hw. */
    sync(obstacles: readonly (Obstacle | FreeObstacle)[], distance: number, broken: ReadonlySet<number> = new Set()) {
      const used: Record<ObstacleKind, number> = { block: 0, low: 0, high: 0, rock: 0 };
      for (const o of obstacles) {
        const rel = o.z - distance;
        if (rel < -behind) continue;
        if (rel > AHEAD) break;
        if (broken.has(o.id)) continue;
        const obj = get(o.kind, used[o.kind]++);
        obj.visible = true;
        if ('lane' in o) obj.position.set(CONFIG.laneX[o.lane], 0, -rel);
        else {
          obj.position.set(o.x, 0, -rel);
          obj.scale.x = o.hw / obj.userData.baseHw;
        }
      }
      for (const kind of Object.keys(pools) as ObstacleKind[]) {
        for (let i = used[kind]; i < pools[kind].length; i++) pools[kind][i].visible = false;
      }
    },
    /** Lepas semua mesh + geometry/material (ganti tema). */
    dispose() {
      for (const kind of Object.keys(pools) as ObstacleKind[]) {
        for (const o of pools[kind]) {
          scene.remove(o);
          disposeObject(o);
        }
        pools[kind] = [];
      }
    },
  };
}
