import * as THREE from 'three';
import { surface, WORLD } from './materials';

const SKY_DANGER = new THREE.Color(0xff6a3d);
const FOG_DANGER = new THREE.Color(0xc2452d);
const METEORS = 8;
const FADE_SECS = 1.5;

export interface Danger {
  /** Target bahaya 0..1 (dicapai pelan-pelan dalam 1.5 dtk). */
  setLevel(t: number): void;
  /** Langsung set tanpa transisi (restart). */
  snap(t: number): void;
  update(dt: number): void;
  /** Warna langit & kabut tema (titik awal lerp ke merah). */
  setBase(sky: number, fog: number): void;
  /** Batas meteor aktif (tier kualitas). */
  setMaxMeteors(n: number): void;
  /** false = langit/kabut diurus mood per wave (look real/lite); meteor tetap jalan. */
  setTint(on: boolean): void;
}

/** Area muncul meteor di koordinat `parent`: x = ±x, y = y0..y0+dy, z = z0..z0−dz. Default = langit jauh mode lane. */
export interface MeteorSpawn {
  x: number;
  y0: number;
  dy: number;
  z0: number;
  dz: number;
}
const LANE_SPAWN: MeteorSpawn = { x: 40, y0: 22, dy: 10, z0: -55, dz: 15 };

/** Langit & kabut jadi oranye-merah + meteor lewat di langit (dekor, di-pool). */
export function createDanger(parent: THREE.Object3D, renderer: THREE.WebGLRenderer, fog: THREE.Fog, spawn: MeteorSpawn = LANE_SPAWN): Danger {
  let level = 0;
  let target = 0;
  const sky = new THREE.Color();
  const fogCol = new THREE.Color();
  const baseSky = new THREE.Color(0x8fd3ff);
  const baseFog = new THREE.Color(0x8fd3ff);

  const rockMat = surface(0x5a4036, WORLD);
  const fireMat = new THREE.MeshBasicMaterial({ color: 0xffb03a, transparent: true, opacity: 0.85 });
  const meteors = Array.from({ length: METEORS }, () => {
    const g = new THREE.Group();
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 0), rockMat);
    g.add(rock);
    const trail = new THREE.Mesh(new THREE.ConeGeometry(0.8, 6, 8, 1, true), fireMat);
    trail.rotation.z = Math.PI / 2;
    trail.position.x = 3.4;
    g.add(trail);
    g.visible = false;
    parent.add(g);
    return { g, vx: 0, vy: 0, life: 0 };
  });
  let spawnT = 0;
  let maxMeteors = METEORS;

  let tint = true;
  const apply = () => {
    if (!tint) return;
    sky.copy(baseSky).lerp(SKY_DANGER, level);
    fogCol.copy(baseFog).lerp(FOG_DANGER, level);
    renderer.setClearColor(sky);
    fog.color.copy(fogCol);
  };

  return {
    setTint(on) {
      tint = on;
      apply();
    },
    setMaxMeteors(n) {
      maxMeteors = n;
    },
    setBase(skyHex, fogHex) {
      baseSky.setHex(skyHex);
      baseFog.setHex(fogHex);
      apply();
    },
    setLevel(t) {
      target = t;
    },
    snap(t) {
      level = target = t;
      for (const m of meteors) m.g.visible = false;
      apply();
    },
    update(dt) {
      if (level !== target) {
        const step = dt / FADE_SECS;
        level = level < target ? Math.min(target, level + step) : Math.max(target, level - step);
        apply();
      }
      spawnT -= dt;
      if (level > 0.5 && spawnT <= 0) {
        const active = meteors.filter((x) => x.g.visible).length;
        const m = active < maxMeteors ? meteors.find((x) => !x.g.visible) : undefined;
        if (m) {
          const fromLeft = Math.random() < 0.5;
          m.g.position.set(fromLeft ? -spawn.x : spawn.x, spawn.y0 + Math.random() * spawn.dy, spawn.z0 - Math.random() * spawn.dz);
          m.vx = (fromLeft ? 1 : -1) * (22 + Math.random() * 10);
          m.vy = -(7 + Math.random() * 5);
          m.g.rotation.z = Math.atan2(m.vy, m.vx) + Math.PI; // ekor api di belakang arah gerak
          m.life = 3.5;
          m.g.visible = true;
        }
        spawnT = 0.35 + Math.random() * 0.5;
      }
      for (const m of meteors) {
        if (!m.g.visible) continue;
        m.life -= dt;
        m.g.position.x += m.vx * dt;
        m.g.position.y += m.vy * dt;
        if (m.life <= 0 || m.g.position.y < -2) m.g.visible = false;
      }
    },
  };
}
