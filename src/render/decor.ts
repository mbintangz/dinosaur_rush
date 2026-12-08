import * as THREE from 'three';
import { createRng } from '../logic/rng';
import { disposeObject } from './dispose';
import { surface, surfaceMap, WORLD } from './materials';
import type { DecorType, Theme } from './themes';
import type { Tier } from '../logic/progress';
import { createWaterMaterial, type WaterMaterial, type WaterOpts } from './water';

const TRACK_HALF = 3.3;
const NEAR_ROWS = 18;
const NEAR_SPACING = 8;
const FAR_ROWS = 6;
const FAR_SPACING = 24;
const STRIP_DEPTH = 5;
/** Strip (sungai/lumpur/rawa) yang di-pool; jarak antar strip ≥ 100 u, kelihatan ≤ 75 u. */
const STRIP_POOL = 2;
/** Objek di belakang kamera masih kelihatan segini. */
const BEHIND = 10;

interface Slot {
  type: number;
  index: number;
  baseZ: number;
  x: number;
  rotY: number;
  scale: number;
}

export interface Decor {
  update(distance: number): void;
  dispose(): void;
  /** Material air strip (1, dipakai semua strip): riak di-update dari luar. */
  readonly water: WaterMaterial;
}

/** Warna air per strip (Byakuya, S15): lumpur & rawa lebih gelap + spec ×0.5 biar nggak kayak kaca. */
const WATER: Record<Theme['strip'], (theme: Theme) => Omit<WaterOpts, 'tier'>> = {
  river: (th) => ({ shallow: 0x5fc0c8, deep: 0x1f6a86, foam: 0xf2f6f2, sky: th.sky }),
  mud: () => ({ shallow: 0xa07a4c, deep: 0x5b3b22, foam: 0xd8c4a0, sky: new THREE.Color(0xf6c98a).multiplyScalar(0.6), spec: 0.45, foamStrength: 0.6 }),
  // dalam = stripColor rawa (0x2f3a30, PR 71)
  swamp: (th) => ({ shallow: 0x6b6a45, deep: th.stripColor, foam: 0xb9c08a, sky: new THREE.Color(0x8fc7a0).multiplyScalar(0.5), spec: 0.45, foamStrength: 0.6 }),
};

function pickType(types: readonly DecorType[], r: number): number {
  const total = types.reduce((a, t) => a + t.weight, 0);
  let acc = 0;
  for (let i = 0; i < types.length; i++) {
    acc += types[i].weight / total;
    if (r < acc) return i;
  }
  return types.length - 1;
}

function plankTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 32;
  const g = c.getContext('2d')!;
  for (let i = 0; i < 4; i++) {
    g.fillStyle = i % 2 ? '#9c6b3c' : '#a8774a';
    g.fillRect(0, i * 8, 64, 8);
    g.fillStyle = '#6e4724';
    g.fillRect(0, i * 8 + 7, 64, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  return tex;
}

function buildStrip(theme: Theme, half: number, mat: THREE.Material): THREE.Object3D {
  const g = new THREE.Group();
  const water = new THREE.Mesh(new THREE.PlaneGeometry(80, STRIP_DEPTH), mat);
  water.rotation.x = -Math.PI / 2;
  // sungai di bawah jalur (ada jembatan); lumpur & rawa nutup jalur biar dino beneran nyebur.
  // 0.06: di mode bebas (kamera ~34 u) 0.015 kalah depth sama jalur → strip nggak keliatan sama sekali.
  water.position.y = theme.strip === 'river' ? -0.006 : 0.06;
  g.add(water);
  const rnd = createRng(theme.stripEvery);
  if (theme.strip === 'river') {
    // jembatan papan di atas jalur
    const bridge = new THREE.Mesh(new THREE.PlaneGeometry(half * 2 + 0.4, STRIP_DEPTH), surfaceMap(plankTexture(), { rough: 0.85, pattern: 'bark', amp: 0.3 }));
    bridge.rotation.x = -Math.PI / 2;
    bridge.position.y = 0.07; // di atas jalur (lihat catatan 0.06 di atas)
    g.add(bridge);
    const post = surface(0x6e4724, WORLD);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.7, 6), post);
        p.position.set(sx * (half + 0.35), 0.35, sz * (STRIP_DEPTH / 2 - 0.3));
        g.add(p);
      }
  } else {
    const extra = theme.strip === 'mud' ? surface(0x8a5a33, WORLD) : surface(0x5fae4a, WORLD);
    for (let i = 0; i < 10; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side * (half + 0.8 + rnd() * 9);
      const z = (rnd() - 0.5) * (STRIP_DEPTH - 1);
      const m =
        theme.strip === 'mud'
          ? new THREE.Mesh(new THREE.SphereGeometry(0.18 + rnd() * 0.15, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), extra)
          : new THREE.Mesh(new THREE.CylinderGeometry(0.4 + rnd() * 0.3, 0.4, 0.04, 10, 1, false, 0.4, Math.PI * 1.8), extra);
      m.position.set(x, 0, z);
      g.add(m);
    }
  }
  return g;
}

/** Dekor pinggir jalur (InstancedMesh per bagian, di-recycle) + strip sungai/lumpur/rawa. */
/** density < 1 (tier low): baris dekor lebih sedikit, jarak lebih lebar (panjang loop tetap). */
/** Mode bebas: `half` = setengah lebar jalur, `margin` = jarak dekor dari tepi, `centerX(z)` = jalur berkelok. */
export interface DecorOptions {
  readonly half?: number;
  readonly margin?: number;
  readonly centerX?: (z: number) => number;
  /** Dekor di belakang dino masih kelihatan segini. */
  readonly behind?: number;
  /** Jarak dekor jauh (bukit) dari tepi jalur. Kamera tinggi mode bebas butuh lebih jauh biar bukit nggak nutup layar. */
  readonly farGap?: number;
  /** Jumlah slot riak air ikut tier (low = 0). */
  readonly tier?: Tier;
}

export function createDecor(scene: THREE.Scene, theme: Theme, density = 1, opts: DecorOptions = {}): Decor {
  const half = opts.half ?? TRACK_HALF;
  const margin = opts.margin ?? 1.4;
  const centerX = opts.centerX ?? (() => 0);
  const behind = opts.behind ?? BEHIND;
  const farGap = opts.farGap ?? 9.7;
  const root = new THREE.Group();
  scene.add(root);
  const rnd = createRng(7);
  const water = createWaterMaterial({ tier: opts.tier ?? 'high', size: [80, STRIP_DEPTH], ...WATER[theme.strip](theme) });

  const slots: Slot[] = [];
  const counts = theme.decor.map(() => 0);
  const addSlots = (rows: number, spacing: number, far: boolean) => {
    const candidates = theme.decor.map((t, i) => ({ t, i })).filter((c) => !!c.t.far === far);
    for (let r = 0; r < rows; r++)
      for (const side of [-1, 1]) {
        const pick = candidates[pickType(candidates.map((c) => c.t), rnd())].i;
        const [s0, s1] = theme.decor[pick].size;
        slots.push({
          type: pick,
          index: counts[pick]++,
          baseZ: r * spacing + rnd() * spacing * 0.6,
          x: side * (far ? half + farGap + rnd() * 9 : half + margin + rnd() * 4),
          rotY: rnd() * Math.PI * 2,
          scale: s0 + rnd() * (s1 - s0),
        });
      }
  };
  const nearRows = Math.max(1, Math.round(NEAR_ROWS * density));
  const farRows = Math.max(1, Math.round(FAR_ROWS * density));
  addSlots(nearRows, (NEAR_ROWS * NEAR_SPACING) / nearRows, false);
  addSlots(farRows, (FAR_ROWS * FAR_SPACING) / farRows, true);

  // Satu InstancedMesh per bagian per tipe.
  const meshes: { mesh: THREE.InstancedMesh; local: THREE.Matrix4 }[][] = theme.decor.map((t, ti) =>
    t.parts.map((p) => {
      const mesh = new THREE.InstancedMesh(p.geo(), surface(p.color, WORLD), Math.max(1, counts[ti]));
      mesh.count = counts[ti];
      mesh.frustumCulled = false; // posisi instance berubah tiap frame
      root.add(mesh);
      const local = new THREE.Matrix4().compose(
        new THREE.Vector3(...p.pos),
        new THREE.Quaternion(),
        new THREE.Vector3(...(p.scale ?? [1, 1, 1])),
      );
      return { mesh, local };
    }),
  );

  const strips = Array.from({ length: STRIP_POOL }, () => {
    const s = buildStrip(theme, half, water);
    root.add(s);
    return s;
  });

  const m = new THREE.Matrix4();
  const out = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const nearLoop = NEAR_ROWS * NEAR_SPACING;
  const farLoop = FAR_ROWS * FAR_SPACING;

  return {
    update(distance) {
      for (const s of slots) {
        const loop = theme.decor[s.type].far ? farLoop : nearLoop;
        const z = (((s.baseZ - distance) % loop) + loop) % loop;
        pos.set(s.x + centerX(distance + z - behind), 0, -(z - behind));
        q.setFromAxisAngle(up, s.rotY);
        scl.setScalar(s.scale);
        m.compose(pos, q, scl);
        for (const part of meshes[s.type]) {
          out.multiplyMatrices(m, part.local);
          part.mesh.setMatrixAt(s.index, out);
        }
      }
      for (const parts of meshes) for (const p of parts) p.mesh.instanceMatrix.needsUpdate = true;

      // strip berikutnya: kelipatan stripEvery (mulai di 0.6 × stripEvery)
      const first = theme.stripEvery * 0.6;
      const k0 = Math.max(0, Math.ceil((distance - behind - STRIP_DEPTH - first) / theme.stripEvery));
      strips.forEach((st, i) => {
        const z = first + (k0 + i) * theme.stripEvery;
        st.position.z = -(z - distance);
        st.position.x = centerX(z);
        st.visible = z - distance < 90;
      });
    },
    water,
    dispose() {
      scene.remove(root);
      disposeObject(root);
      water.dispose();
    },
  };
}
