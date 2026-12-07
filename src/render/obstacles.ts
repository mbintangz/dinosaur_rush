import * as THREE from 'three';
import { CONFIG } from '../logic/config';
import type { Obstacle, ObstacleKind } from '../logic/track';
import { disposeObject } from './dispose';

const AHEAD = 70;
const BEHIND = 6;

export type Skins = Readonly<Record<ObstacleKind, () => THREE.Object3D>>;

/** Pool mesh per jenis: cuma rintangan di dekat dino yang dirender. Skin ikut tema. */
export function createObstacleView(scene: THREE.Scene, skins: Skins) {
  const pools: Record<ObstacleKind, THREE.Object3D[]> = { block: [], low: [], high: [], rock: [] };

  const get = (kind: ObstacleKind, i: number) => {
    const pool = pools[kind];
    if (!pool[i]) {
      const obj = skins[kind]();
      scene.add(obj);
      pool[i] = obj;
    }
    return pool[i];
  };

  return {
    sync(obstacles: readonly Obstacle[], distance: number, broken: ReadonlySet<number> = new Set()) {
      const used: Record<ObstacleKind, number> = { block: 0, low: 0, high: 0, rock: 0 };
      for (const o of obstacles) {
        const rel = o.z - distance;
        if (rel < -BEHIND) continue;
        if (rel > AHEAD) break;
        if (broken.has(o.id)) continue;
        const obj = get(o.kind, used[o.kind]++);
        obj.visible = true;
        obj.position.set(CONFIG.laneX[o.lane], 0, -rel);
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
