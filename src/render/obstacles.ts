import * as THREE from 'three';
import { CONFIG } from '../logic/config';
import type { Obstacle, ObstacleKind } from '../logic/track';
import { toon } from './materials';

const AHEAD = 70;
const BEHIND = 6;

function buildBoulder(): THREE.Object3D {
  const g = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), toon(0x8d8a86));
  rock.scale.set(1, 1.1, 0.9);
  rock.position.y = 0.85;
  rock.rotation.set(0.3, 0.5, 0);
  g.add(rock);
  const chip = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4, 0), toon(0x6f6b66));
  chip.position.set(0.55, 0.3, 0.2);
  g.add(chip);
  return g;
}

function buildLog(): THREE.Object3D {
  const g = new THREE.Group();
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.7, 12), toon(0x8a5a2b));
  log.rotation.z = Math.PI / 2;
  log.position.y = 0.34;
  g.add(log);
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.CircleGeometry(0.3, 12), toon(0xe0b075));
    ring.rotation.y = (side * Math.PI) / 2;
    ring.position.set(0.851 * side, 0.34, 0);
    g.add(ring);
  }
  return g;
}

function buildVineArch(): THREE.Object3D {
  const g = new THREE.Group();
  const wood = toon(0x6b4a2a);
  const leaf = toon(0x2e9e48);
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.1, 8), wood);
    post.position.set(0.85 * side, 1.05, 0);
    g.add(post);
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.55, 0.35), leaf);
  bar.position.y = 1.65;
  g.add(bar);
  for (let i = 0; i < 4; i++) {
    const v = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.45, 6), leaf);
    v.rotation.x = Math.PI;
    v.position.set(-0.6 + i * 0.4, 1.2, 0);
    g.add(v);
  }
  return g;
}

/** Tumpukan 3 batu bulat abu-cokelat dengan retakan: tanda "bisa dipecahin". */
function buildRockPile(): THREE.Object3D {
  const g = new THREE.Group();
  const stone = toon(0x9c8b78);
  const crack = toon(0x4a3f35);
  for (const [x, y, z, r] of [
    [-0.35, 0.38, 0, 0.42],
    [0.38, 0.34, 0.08, 0.38],
    [0.02, 0.85, -0.02, 0.36],
  ]) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), stone);
    m.position.set(x, y, z);
    m.scale.y = 0.85;
    g.add(m);
    const c = new THREE.Mesh(new THREE.BoxGeometry(r * 0.9, 0.04, 0.04), crack);
    c.position.set(x, y + 0.05, z + r * 0.9);
    c.rotation.z = 0.6;
    g.add(c);
  }
  return g;
}

const BUILDERS: Record<ObstacleKind, () => THREE.Object3D> = {
  rock: buildRockPile,
  block: buildBoulder,
  low: buildLog,
  high: buildVineArch,
};

/** Pool mesh per jenis: cuma rintangan di dekat dino yang dirender. */
export function createObstacleView(scene: THREE.Scene) {
  const pools: Record<ObstacleKind, THREE.Object3D[]> = { block: [], low: [], high: [], rock: [] };

  const get = (kind: ObstacleKind, i: number) => {
    const pool = pools[kind];
    if (!pool[i]) {
      const obj = BUILDERS[kind]();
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
  };
}
