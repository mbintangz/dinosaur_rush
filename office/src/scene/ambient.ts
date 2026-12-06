import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { OfficeTier } from '../data/quality';
import type { AgentState } from '../data/types';
import { createDots } from './dots';
import { drawClock, type Studio } from './studio';
import { toon } from './textures';

export interface Ambient {
  setTier(spec: OfficeTier): void;
  update(dt: number, t: number, s: { ulq: AgentState; ciFailed: boolean }): void;
}

const WIB = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false });
const MASCOT_URL = new URL('../assets/dino_bronto.glb', document.baseURI).href;

/**
 * Patung maskot: semua mesh GLB digabung jadi 1 mesh warna per-vertex (±25 draw call → 1).
 * Patung diam, jadi animasi & tekstur nggak dipakai.
 */
function statue(src: THREE.Object3D): THREE.Object3D {
  src.updateMatrixWorld(true);
  const geos: THREE.BufferGeometry[] = [];
  const col = new THREE.Color();
  src.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
    const g = (mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()) as THREE.BufferGeometry;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k);
    g.applyMatrix4(mesh.matrixWorld);
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    col.copy(mat?.color ?? col.set(0x6cc25a));
    const n = g.getAttribute('position').count;
    const src = g.getAttribute('color');
    const c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.set(src ? [src.getX(i) * col.r, src.getY(i) * col.g, src.getZ(i) * col.b] : [col.r, col.g, col.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    geos.push(g);
  });
  const merged = geos.length ? mergeGeometries(geos, false) : null;
  if (!merged) return src;
  const out = new THREE.Mesh(merged, toon(0xffffff, { vertexColors: true }));
  out.userData.cast = true;
  return out;
}

/** Hidup-hidup kecil: jam WIB, layar arcade 5 fps, LED server, string lights, uap kopi, maskot Bronto. */
export function createAmbient(scene: THREE.Scene, studio: Studio): Ambient {
  let on = true;
  // uap kopi: 4 puff kecil naik
  const puffs = createDots(scene, new THREE.SphereGeometry(0.06, 6, 4), 4, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }));
  for (let i = 0; i < 4; i++) puffs.add(studio.steamAt.x, studio.steamAt.y, studio.steamAt.z, 0xffffff);

  // maskot Bronto dari aset game; gagal → primitive
  const mascot = new THREE.Group();
  mascot.position.copy(studio.mascotSpot);
  mascot.rotation.y = -0.5;
  scene.add(mascot);
  const fallback = () => {
    const g = new THREE.Group();
    const green = toon(0x6cc25a);
    const add = (geo: THREE.BufferGeometry, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(geo, green);
      m.position.set(x, y, z);
      g.add(m);
    };
    add(new THREE.SphereGeometry(0.6, 14, 10), 0, 0.8, 0);
    add(new THREE.CylinderGeometry(0.16, 0.22, 1.2, 10), 0, 1.6, 0.45);
    add(new THREE.SphereGeometry(0.25, 12, 8), 0, 2.25, 0.6);
    for (const [x, z] of [[-0.3, -0.25], [0.3, -0.25], [-0.3, 0.25], [0.3, 0.25]]) add(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 8), x, 0.25, z);
    mascot.add(g);
  };
  new GLTFLoader().load(
    MASCOT_URL,
    (gltf) => {
      const m = statue(gltf.scene);
      const box = new THREE.Box3().setFromObject(m);
      const h = box.max.y - box.min.y || 1;
      m.scale.setScalar(2.4 / h);
      m.position.y = -box.min.y * (2.4 / h);
      mascot.add(m);
    },
    undefined,
    () => fallback(),
  );

  let lastMinute = '';
  let arcadeT = 0;
  let frame = 0;
  const arcade = studio.lounge.arcade;
  const drawArcade = () => {
    const g = arcade.g;
    g.fillStyle = '#8fd3ff';
    g.fillRect(0, 0, 128, 96);
    g.fillStyle = '#6cc25a';
    g.fillRect(0, 70, 128, 26);
    // rintangan geser + dino lompat (demo Dinosaur Rush)
    const ox = 128 - ((frame * 6) % 160);
    g.fillStyle = '#8a6a5a';
    g.fillRect(ox, 58, 14, 12);
    const jump = Math.max(0, Math.sin((frame / 12) * Math.PI)) * 18;
    g.fillStyle = '#3c9a3c';
    g.fillRect(30, 50 - jump, 16, 20);
    g.fillRect(42, 42 - jump, 8, 10);
    g.fillStyle = '#ffd23f';
    g.font = 'bold 10px sans-serif';
    g.fillText(`SKOR ${String(frame * 10).padStart(5, '0')}`, 6, 12);
    arcade.tex.needsUpdate = true;
  };
  drawArcade();

  const leds = studio.serverLeds;
  return {
    setTier(spec) {
      on = spec.ambient;
      puffs.mesh.visible = on;
    },
    update(dt, t, s) {
      const m = WIB.format(new Date());
      if (m !== lastMinute) {
        lastMinute = m;
        const [hh, mm] = m.split(':').map(Number);
        drawClock(studio.clock, hh, mm);
      }
      studio.desks.setServerLeds(s.ulq, s.ciFailed, t);
      for (let i = 0; i < leds.count; i++) {
        const lit = Math.sin(t * (2 + (i % 3)) + i * 2.1) > -0.3;
        leds.setColor(i, s.ciFailed && i % 4 === 0 ? (lit ? 0xff3b30 : 0x5a1410) : lit ? 0x3ddc84 : 0x14421f);
      }
      if (!on) return;
      arcadeT += dt;
      if (arcadeT >= 0.2) {
        arcadeT = 0;
        frame++;
        drawArcade();
      }
      const sl = studio.lounge.lights;
      for (let i = 0; i < sl.count; i++) sl.setScale(i, 0.85 + 0.25 * Math.max(0, Math.sin(t * 1.5 + i * 0.9)));
      for (let i = 0; i < 4; i++) {
        const ph = i / 4;
        const k = (t * 0.5 + ph) % 1;
        puffs.setPos(i, studio.steamAt.x + Math.sin(k * 6 + ph * 9) * 0.04, studio.steamAt.y + k * 0.5, studio.steamAt.z, (0.6 + k * 1.2) * (1 - k * 0.7));
      }
    },
  };
}
