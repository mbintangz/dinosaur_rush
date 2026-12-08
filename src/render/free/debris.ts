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

interface Batch {
  mesh: THREE.BatchedMesh;
  /** geoId[kindIndex][piece] */
  geo: number[][];
  centers: Vec3[][];
  ids: number[];
}

/**
 * Bongkahan pecah: 1 BatchedMesh per bahan (batu, kayu) = maks 2 draw call.
 * BatchedMesh (bukan InstancedMesh) biar tiap potongan Voronoi beda bentuk tapi tetap 1 draw call.
 */
export function createDebris(scene: THREE.Scene, tier: Tier, themeId: ThemeId) {
  let sim = createDebrisSim(DEBRIS_MAX[tier]);
  let batches: Record<'stone' | 'wood', Batch> | null = null;
  let curTier = tier;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const s = new THREE.Vector3();

  function build(): void {
    dispose();
    const max = DEBRIS_MAX[curTier];
    const make = (wood: boolean): Batch => {
      const geos = KINDS.map((k, i) => (isWood(k) === wood ? buildChunks(k, CHUNKS[curTier][k], 1000 + i) : []));
      const centers = geos.map((gs) =>
        gs.map((g) => {
          g.computeBoundingBox();
          const c = g.boundingBox!.getCenter(new THREE.Vector3());
          g.translate(-c.x, -c.y, -c.z);
          return { x: c.x, y: c.y, z: c.z };
        }),
      );
      let verts = 0;
      for (const gs of geos) for (const g of gs) verts += g.attributes.position.count;
      const mat = surface(0xffffff, { pattern: wood ? 'bark' : 'stone', rough: 0.9, amp: 0.3 });
      mat.vertexColors = true;
      const mesh = new THREE.BatchedMesh(max, Math.max(3, verts), undefined, mat);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
      mesh.perObjectFrustumCulled = false;
      const geo = geos.map((gs) => gs.map((g) => mesh.addGeometry(g)));
      for (const gs of geos) for (const g of gs) g.dispose();
      const first = geo.flat()[0] ?? 0;
      const ids: number[] = [];
      for (let i = 0; i < max; i++) {
        const id = mesh.addInstance(first);
        mesh.setVisibleAt(id, false);
        ids.push(id);
      }
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, geo, centers, ids };
    };
    batches = { stone: make(false), wood: make(true) };
    setTheme(themeId);
  }

  function dispose(): void {
    if (!batches) return;
    for (const b of Object.values(batches)) {
      scene.remove(b.mesh);
      b.mesh.dispose();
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
      const offs = b.centers[k].map((c) => ({ x: c.x * sx, y: c.y, z: -c.z }));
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
        const id = b.ids[used[key]++];
        if (id === undefined) continue;
        b.mesh.setGeometryIdAt(id, b.geo[d.set][d.piece]);
        const k = debrisScale(d);
        m4.compose(v.set(d.pos.x, d.pos.y, -(d.pos.z - ref)), q.setFromEuler(e.set(d.rot.x, d.rot.y, d.rot.z)), s.set(k, k, k));
        b.mesh.setMatrixAt(id, m4);
        b.mesh.setVisibleAt(id, true);
      }
      for (const key of ['stone', 'wood'] as const) {
        const b = batches[key];
        for (let i = used[key]; i < b.ids.length; i++) b.mesh.setVisibleAt(b.ids[i], false);
        b.mesh.visible = used[key] > 0;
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
