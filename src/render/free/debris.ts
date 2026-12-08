import * as THREE from 'three';
import type { ObstacleKind } from '../../logic/kinds';
import type { ThemeId } from '../../logic/stages';
import { surface } from '../materials';
import type { Tier } from '../quality';
import { buildChunks, isWood } from './chunks';
import { createDebrisSim, debrisScale, DEBRIS_MAX, type Vec3 } from './debrisSim';

/** Potongan per jenis × tier: batu 8/6/3, kayu 5 serpih (low 3). */
export const CHUNKS: Record<Tier, Record<ObstacleKind, number>> = {
  high: { rock: 8, block: 8, low: 5, high: 5 },
  mid: { rock: 6, block: 6, low: 5, high: 5 },
  low: { rock: 3, block: 3, low: 3, high: 3 },
};

const KINDS: readonly ObstacleKind[] = ['rock', 'block', 'low', 'high'];
/** Warna dasar per tema (vertex color 1.25 di sisi patahan bikin lebih terang). */
const COLORS: Record<ThemeId, { stone: number; wood: number }> = {
  land: { stone: 0x8d8a80, wood: 0x7a5232 },
  dirt: { stone: 0xb98a5e, wood: 0x8b6a4a },
  forest: { stone: 0x6f7468, wood: 0x5e4128 },
};

interface Piece {
  pos: Float32Array;
  nrm: Float32Array;
  col: Float32Array;
  center: Vec3;
}

interface Batch {
  mesh: THREE.Mesh;
  /** pieces[kindIndex][piece] */
  pieces: Piece[][];
}

/**
 * Bongkahan pecah: 1 Mesh dinamis per bahan (batu, kayu) = maks 2 draw call di semua device.
 * Vertex tiap potongan ditransform di CPU per frame (≤ ~4k vertex). Bukan BatchedMesh: tanpa
 * WEBGL_multi_draw (Safari iOS) three jatuh ke 1 draw call per potongan.
 */
export function createDebris(scene: THREE.Scene, tier: Tier, themeId: ThemeId) {
  let sim = createDebrisSim(DEBRIS_MAX[tier]);
  let batches: Record<'stone' | 'wood', Batch> | null = null;
  let curTier = tier;
  const m4 = new THREE.Matrix4();
  const n3 = new THREE.Matrix3();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const s = new THREE.Vector3();

  function build(): void {
    dispose();
    const max = DEBRIS_MAX[curTier];
    const make = (wood: boolean): Batch => {
      const pieces = KINDS.map((k, i) =>
        isWood(k) !== wood
          ? []
          : buildChunks(k, CHUNKS[curTier][k], 1000 + i).map((g): Piece => {
              g.computeBoundingBox();
              const c = g.boundingBox!.getCenter(new THREE.Vector3());
              g.translate(-c.x, -c.y, -c.z);
              const p: Piece = {
                pos: g.attributes.position.array as Float32Array,
                nrm: g.attributes.normal.array as Float32Array,
                col: g.attributes.color.array as Float32Array,
                center: { x: c.x, y: c.y, z: c.z },
              };
              g.dispose();
              return p;
            }),
      );
      let most = 0;
      for (const ps of pieces) for (const p of ps) most = Math.max(most, p.pos.length);
      const g = new THREE.BufferGeometry();
      for (const name of ['position', 'normal', 'color']) {
        const a = new THREE.BufferAttribute(new Float32Array(most * max), 3);
        a.setUsage(THREE.DynamicDrawUsage);
        g.setAttribute(name, a);
      }
      g.setDrawRange(0, 0);
      const mat = surface(0xffffff, { pattern: wood ? 'bark' : 'stone', rough: 0.9, amp: 0.3 });
      mat.vertexColors = true;
      const mesh = new THREE.Mesh(g, mat);
      mesh.frustumCulled = false;
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, pieces };
    };
    batches = { stone: make(false), wood: make(true) };
    setTheme(themeId);
  }

  function dispose(): void {
    if (!batches) return;
    for (const b of Object.values(batches)) {
      scene.remove(b.mesh);
      b.mesh.geometry.dispose();
      (b.mesh.material as THREE.Material).dispose();
    }
    batches = null;
  }

  function setTheme(id: ThemeId): void {
    themeId = id;
    if (!batches) return;
    (batches.stone.mesh.material as THREE.MeshLambertMaterial).color.setHex(COLORS[id].stone);
    (batches.wood.mesh.material as THREE.MeshLambertMaterial).color.setHex(COLORS[id].wood);
  }

  build();

  return {
    /** Pecahin rintangan di (x, z) logika; `dir` = arah serangan (xz logika). */
    spawn(kind: ObstacleKind, x: number, z: number, dir: Vec3, seed: number, sx = 1): void {
      if (!batches) return;
      const k = KINDS.indexOf(kind);
      const b = isWood(kind) ? batches.wood : batches.stone;
      // logika z maju = render −z; potongan dibikin di ruang render, jadi z dibalik
      const offs = b.pieces[k].map(({ center: c }) => ({ x: c.x * sx, y: c.y, z: -c.z }));
      sim.spawn({ x, y: 0, z }, dir, offs.length, seed, k, offs);
    },
    /** dt game (berhenti pas pause / hit-stop). `ref` = z pemain. */
    update(dt: number, ref: number): void {
      sim.step(dt);
      if (!batches) return;
      const used = { stone: 0, wood: 0 };
      for (const d of sim.items) {
        const key = isWood(KINDS[d.set]) ? 'wood' : 'stone';
        const b = batches[key];
        const piece = b.pieces[d.set][d.piece];
        const g = b.mesh.geometry;
        const P = g.attributes.position.array as Float32Array;
        const N = g.attributes.normal.array as Float32Array;
        const k = debrisScale(d);
        m4.compose(v.set(d.pos.x, d.pos.y, -(d.pos.z - ref)), q.setFromEuler(e.set(d.rot.x, d.rot.y, d.rot.z)), s.set(k, k, k));
        n3.setFromMatrix4(m4);
        const me = m4.elements;
        const ne = n3.elements;
        const o = used[key];
        for (let i = 0; i < piece.pos.length; i += 3) {
          const x = piece.pos[i], y = piece.pos[i + 1], z = piece.pos[i + 2];
          P[o + i] = me[0] * x + me[4] * y + me[8] * z + me[12];
          P[o + i + 1] = me[1] * x + me[5] * y + me[9] * z + me[13];
          P[o + i + 2] = me[2] * x + me[6] * y + me[10] * z + me[14];
          // rotasi murni × skala seragam: normal cukup dirotasi, dinormalisasi ulang di shader
          const nx = piece.nrm[i], ny = piece.nrm[i + 1], nz = piece.nrm[i + 2];
          N[o + i] = ne[0] * nx + ne[3] * ny + ne[6] * nz;
          N[o + i + 1] = ne[1] * nx + ne[4] * ny + ne[7] * nz;
          N[o + i + 2] = ne[2] * nx + ne[5] * ny + ne[8] * nz;
        }
        (g.attributes.color.array as Float32Array).set(piece.col, o);
        used[key] = o + piece.pos.length;
      }
      for (const key of ['stone', 'wood'] as const) {
        const g = batches[key].mesh.geometry;
        const n = used[key];
        g.setDrawRange(0, n / 3);
        for (const name of ['position', 'normal', 'color']) {
          const a = g.attributes[name] as THREE.BufferAttribute;
          a.clearUpdateRanges();
          a.addUpdateRange(0, n);
          a.needsUpdate = n > 0;
        }
        batches[key].mesh.visible = n > 0;
      }
    },
    clear(): void {
      sim.clear();
      this.update(0, 0);
    },
    setTier(t: Tier): void {
      if (t === curTier) return;
      curTier = t;
      sim = createDebrisSim(DEBRIS_MAX[t]);
      build();
    },
    setTheme,
    get count(): number {
      return sim.items.length;
    },
  };
}
