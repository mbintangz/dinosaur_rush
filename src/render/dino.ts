import * as THREE from 'three';
import type { DinoId } from '../logic/dinos';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { surface, type SurfaceMaterial, type SurfaceOpts } from './materials';

export type AttackAnim = 'none' | 'ba' | 'sa';

export interface AnimOpts {
  ducking: boolean;
  airborne: boolean;
  flash: boolean;
  blink: boolean;
  attack: AttackAnim;
  /** Waktu sejak serangan mulai (detik). */
  attackT: number;
}

export interface DinoView {
  readonly group: THREE.Group;
  animate(t: number, opts: AnimOpts): void;
}

/**
 * Dino placeholder dari primitive (aset glTF asli masuk Sprint 6), menghadap -z.
 * Semua desain original: chunky, warna cerah, tanpa gore.
 */
interface Parts {
  group: THREE.Group;
  rig: THREE.Group; // badan yang ikut merunduk / condong
  head: THREE.Group;
  legs: THREE.Group[];
  mats: SurfaceMaterial[];
  tail: THREE.Object3D;
  /** Rahang (T-Rex) */
  jaw?: THREE.Object3D;
  /** Bola pengganti badan saat Bronto guling */
  ball?: THREE.Object3D;
}

function addEyes(head: THREE.Object3D, x: number, y: number, z: number, r = 0.1) {
  const white = surface(0xffffff, { rough: 0.15 });
  const dark = surface(0x1d1d1d, { rough: 0.1 });
  for (const side of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), white);
    e.position.set(x * side, y, z);
    head.add(e);
    const p = new THREE.Mesh(new THREE.SphereGeometry(r * 0.5, 8, 6), dark);
    p.position.set(x * side * 1.12, y + 0.02, z - r * 0.55);
    head.add(p);
  }
}

function addLegs(group: THREE.Group, mat: THREE.Material, foot: THREE.Material, spots: [number, number][], h = 0.6, r = 0.17): THREE.Group[] {
  return spots.map(([x, z]) => {
    const hip = new THREE.Group();
    hip.position.set(x, h + 0.05, z);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.1, h, 10), mat);
    leg.position.y = -h / 2;
    hip.add(leg);
    const f = new THREE.Mesh(new THREE.SphereGeometry(r * 1.2, 10, 8), foot);
    f.scale.set(1, 0.55, 1.25);
    f.position.set(0, -h, -0.04);
    hip.add(f);
    group.add(hip);
    return hip;
  });
}

function buildBronto(): Parts {
  const group = new THREE.Group();
  const body = surface(0x6cc04a, { pattern: 'skin', countershade: true });
  const belly = surface(0xc9ec7a, { pattern: 'skin', amp: 0.15, countershade: true });
  const rig = new THREE.Group();
  group.add(rig);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 0.9, 6, 12), body);
  torso.rotation.x = Math.PI / 2;
  torso.position.y = 0.95;
  rig.add(torso);
  const tummy = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), belly);
  tummy.scale.set(0.95, 0.7, 1.3);
  tummy.position.set(0, 0.72, 0);
  rig.add(tummy);

  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 1.15, -0.55);
  rig.add(neckPivot);
  const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.9, 4, 10), body);
  neck.position.set(0, 0.45, -0.18);
  neck.rotation.x = -0.4;
  neckPivot.add(neck);
  const head = new THREE.Group();
  head.position.set(0, 0.95, -0.45);
  neckPivot.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), body);
  skull.scale.set(1, 0.9, 1.25);
  head.add(skull);
  addEyes(head, 0.2, 0.1, -0.15);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.5, 10), body);
  tail.rotation.x = -Math.PI / 2 - 0.25;
  tail.position.set(0, 0.85, 1.25);
  rig.add(tail);

  const legs = addLegs(group, body, belly, [[-0.32, -0.4], [0.32, -0.4], [-0.32, 0.4], [0.32, 0.4]]);

  // bola guling: badan hijau + garis perut, muncul saat SA
  const ball = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.85, 16, 12), body);
  ball.add(shell);
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.12, 8, 24), belly);
  stripe.rotation.y = Math.PI / 2;
  ball.add(stripe);
  addEyes(ball, 0.25, 0.25, -0.75, 0.12);
  ball.position.y = 0.85;
  ball.visible = false;
  group.add(ball);

  // neckPivot dipakai buat nunduk
  head.userData.neckPivot = neckPivot;
  return { group, rig, head, legs, mats: [body, belly], tail, ball };
}

function buildTrex(): Parts {
  const group = new THREE.Group();
  const body = surface(0xf26b3a, { pattern: 'skin', countershade: true });
  const belly = surface(0xffd08a, { pattern: 'skin', amp: 0.15, countershade: true });
  const rig = new THREE.Group();
  group.add(rig);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.5, 0.7, 6, 12), body);
  torso.rotation.x = Math.PI / 2 - 0.5; // agak tegak
  torso.position.set(0, 1.15, 0.05);
  rig.add(torso);
  const tummy = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), belly);
  tummy.scale.set(0.9, 1.1, 0.8);
  tummy.position.set(0, 1.0, -0.25);
  rig.add(tummy);

  const head = new THREE.Group();
  head.position.set(0, 1.85, -0.45);
  rig.add(head);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.5, 0.85), body);
  skull.position.set(0, 0.05, -0.15);
  head.add(skull);
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), body);
  snout.scale.set(1.05, 0.7, 1);
  snout.position.set(0, 0.02, -0.55);
  head.add(snout);
  addEyes(head, 0.26, 0.28, -0.25, 0.11);
  // rahang + gigi segitiga putih kecil (senyum lebar, bukan seram)
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.15, -0.05);
  head.add(jaw);
  const jawMesh = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.16, 0.8), belly);
  jawMesh.position.set(0, -0.05, -0.38);
  jaw.add(jawMesh);
  const toothMat = surface(0xffffff, { rough: 0.35 });
  for (let i = 0; i < 4; i++) {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.1, 4), toothMat);
    tooth.position.set(-0.22 + i * 0.15, -0.12, -0.7);
    tooth.rotation.x = Math.PI;
    head.add(tooth);
  }
  // tangan mungil
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.22, 4, 8), body);
    arm.position.set(0.32 * side, 1.25, -0.5);
    arm.rotation.x = 1.0;
    rig.add(arm);
  }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.6, 10), body);
  tail.rotation.x = -Math.PI / 2 - 0.35;
  tail.position.set(0, 0.95, 1.05);
  rig.add(tail);
  const legs = addLegs(group, body, belly, [[-0.3, 0.1], [0.3, 0.1]], 0.75, 0.22);
  return { group, rig, head, legs, mats: [body, belly], tail, jaw };
}

function buildStego(): Parts {
  const group = new THREE.Group();
  const body = surface(0x2bb5a0, { pattern: 'scales', countershade: true });
  const belly = surface(0xbff0d8, { pattern: 'skin', amp: 0.15, countershade: true });
  const plate = surface(0xffcf3a, { rough: 0.6, pattern: 'stone', amp: 0.25, countershade: true });
  const rig = new THREE.Group();
  group.add(rig);

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.7, 16, 12), body);
  torso.scale.set(0.85, 0.75, 1.35);
  torso.position.y = 0.9;
  rig.add(torso);
  const tummy = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), belly);
  tummy.scale.set(0.9, 0.55, 1.4);
  tummy.position.y = 0.65;
  rig.add(tummy);
  // 5 lempeng punggung
  for (let i = 0; i < 5; i++) {
    const p = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 4), plate);
    const z = -0.6 + i * 0.3;
    p.position.set(0, 1.42 - Math.abs(i - 2) * 0.07, z);
    p.scale.set(0.35, 1, 1);
    rig.add(p);
  }
  const head = new THREE.Group();
  head.position.set(0, 0.85, -0.95);
  rig.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), body);
  skull.scale.set(0.95, 0.85, 1.2);
  head.add(skull);
  addEyes(head, 0.17, 0.1, -0.18, 0.09);
  // ekor berduri
  const tail = new THREE.Group();
  tail.position.set(0, 0.85, 0.9);
  rig.add(tail);
  const tailMesh = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.2, 10), body);
  tailMesh.rotation.x = -Math.PI / 2 - 0.15;
  tailMesh.position.z = 0.55;
  tail.add(tailMesh);
  for (const side of [-1, 1]) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.35, 6), plate);
    spike.position.set(0.12 * side, 0.08, 1.0);
    spike.rotation.z = -side * 1.1;
    tail.add(spike);
  }
  const legs = addLegs(group, body, belly, [[-0.35, -0.45], [0.35, -0.45], [-0.35, 0.45], [0.35, 0.45]], 0.5, 0.18);
  return { group, rig, head, legs, mats: [body, belly, plate], tail };
}

const BUILD: Record<DinoId, () => Parts> = { bronto: buildBronto, trex: buildTrex, stego: buildStego };

export function createDino(id: DinoId = 'bronto'): DinoView {
  const parts = BUILD[id]();
  const { group, rig, head, legs, mats, tail, jaw, ball } = parts;
  const neckPivot = head.userData.neckPivot as THREE.Group | undefined;
  const headBase = head.position.clone();
  const red = new THREE.Color(0xff3b3b);
  const baseColors = mats.map((m) => m.color.clone());

  return {
    group,
    animate(t, o) {
      const stride = o.airborne ? 0.6 : Math.sin(t * 14) * 0.7;
      const quad = legs.length === 4;
      legs.forEach((leg, i) => {
        leg.rotation.x = o.airborne ? (i < 2 ? -0.6 : 0.6) : quad ? (i === 0 || i === 3 ? stride : -stride) : i === 0 ? stride : -stride;
      });

      // nunduk
      if (neckPivot) neckPivot.rotation.x += ((o.ducking ? 1.15 : 0) - neckPivot.rotation.x) * 0.3;
      rig.scale.y += ((o.ducking ? 0.72 : 1) - rig.scale.y) * 0.3;
      rig.position.y = o.airborne || o.ducking ? 0 : Math.abs(Math.sin(t * 14)) * 0.06;

      // reset pose serangan
      rig.rotation.set(0, 0, 0);
      group.rotation.y = 0;
      head.position.copy(headBase);
      if (jaw) jaw.rotation.x = 0;
      if (ball) {
        ball.visible = false;
        rig.visible = true;
        legs.forEach((l) => (l.visible = true));
      }
      tail.rotation.y = Math.sin(t * 7) * 0.25;

      const a = o.attackT;
      if (o.attack === 'ba') {
        if (id === 'trex') {
          // sundul: kepala maju lalu balik (0.35 dtk)
          head.position.z = headBase.z - Math.sin(Math.min(1, a / 0.35) * Math.PI) * 0.45;
          rig.rotation.x = -Math.sin(Math.min(1, a / 0.35) * Math.PI) * 0.25;
        } else {
          rig.rotation.x = -0.28; // condong maju saat dash
        }
      } else if (o.attack === 'sa') {
        if (id === 'bronto' && ball) {
          rig.visible = false;
          legs.forEach((l) => (l.visible = false));
          ball.visible = true;
          ball.rotation.x = -(a / 1.6) * Math.PI * 4; // guling 2x
        } else if (id === 'trex' && jaw) {
          // gigit 2x: buka-tutup di t=0 dan 0.4
          const phase = (a % 0.4) / 0.4;
          jaw.rotation.x = Math.sin(phase * Math.PI) * 0.7;
          head.position.z = headBase.z - Math.sin(phase * Math.PI) * 0.3;
        } else if (id === 'stego') {
          group.rotation.y = (a / 0.8) * Math.PI * 2; // putar 360°
        }
      }

      const glow = o.attack === 'sa' ? 0.35 + Math.sin(t * 20) * 0.15 : 0;
      mats.forEach((m, i) => {
        m.color.copy(o.flash ? red : baseColors[i]);
        m.emissive.setScalar(glow);
      });
      group.visible = !o.blink;
    },
  };
}

/** Pola kulit per dino (art bible bagian 4). */
export const DINO_SKIN: Record<DinoId, SurfaceOpts> = {
  bronto: { pattern: 'skin', countershade: true },
  trex: { pattern: 'skin', amp: 0.3, countershade: true },
  stego: { pattern: 'scales', countershade: true },
};

/** Lumayan putih / hitam = mata, gigi, kuku: licin tanpa pola. Sisanya kulit. */
function partOpts(c: THREE.Color, skin: SurfaceOpts): SurfaceOpts {
  const l = c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
  const sat = Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b);
  if (l > 0.85 && sat < 0.12) return { rough: 0.3 };
  if (l < 0.04) return { rough: 0.12 };
  return skin;
}

/** Material glTF -> surface() (gaya sesuai look aktif), warna & vertex color dipertahankan. */
export function surfacify(root: THREE.Object3D, skin: SurfaceOpts = DINO_SKIN.bronto): SurfaceMaterial[] {
  const out: SurfaceMaterial[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const src = m.material as THREE.MeshStandardMaterial;
    const color = src.color ? src.color.clone() : new THREE.Color(0xffffff);
    const t = surface(color, partOpts(color, skin));
    t.vertexColors = !!m.geometry.attributes.color;
    m.material = t;
    out.push(t);
  });
  return out;
}

/** Dino dari glTF: klip run/jump/duck/ba/sa/hit/idle diputar lewat AnimationMixer. */
export function createGltfDino(source: THREE.Group & { animations: THREE.AnimationClip[] }, skin?: SurfaceOpts): DinoView {
  const group = new THREE.Group();
  const model = cloneSkinned(source);
  group.add(model);
  const mats = surfacify(model, skin);
  const base = mats.map((m) => m.color.clone());
  const red = new THREE.Color(0xff3b3b);
  const mixer = new THREE.AnimationMixer(model);
  const actions = new Map(source.animations.map((c) => [c.name, mixer.clipAction(c)]));
  for (const name of ['jump', 'ba', 'sa', 'hit']) {
    const a = actions.get(name);
    if (a) {
      a.setLoop(THREE.LoopOnce, 1);
      a.clampWhenFinished = true;
    }
  }
  let current = '';
  let lastT = 0;
  const play = (name: string) => {
    if (name === current) return;
    const next = actions.get(name);
    if (!next) return;
    next.reset().play();
    const prev = actions.get(current);
    if (prev) next.crossFadeFrom(prev, 0.08, false);
    current = name;
  };
  return {
    group,
    animate(t, o) {
      const dt = Math.max(0, Math.min(0.1, t - lastT));
      lastT = t;
      play(o.attack === 'sa' ? 'sa' : o.attack === 'ba' ? 'ba' : o.airborne ? 'jump' : o.ducking ? 'duck' : t === 0 ? 'idle' : 'run');
      mixer.update(dt);
      const glow = o.attack === 'sa' ? 0.35 + Math.sin(t * 20) * 0.15 : 0;
      mats.forEach((m, i) => {
        m.color.copy(o.flash ? red : base[i]);
        m.emissive.setScalar(glow);
      });
      group.visible = !o.blink;
    },
  };
}
