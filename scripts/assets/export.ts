// Jalan di browser (Playwright, lewat scripts/assets/build.mjs): bangun model original dari kode,
// rekam animasinya jadi klip glTF, export GLB. Hasilnya dikembalikan ke Node sebagai base64.
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { createDino, type AnimOpts } from '../../src/render/dino';
import { THEMES } from '../../src/render/themes';
import { DINO_FILE_IDS, dinoFile, EGG_FILE, OBSTACLE_KINDS, obstacleFile, THEME_IDS } from '../../src/render/assetContract';
import { DINOS, type DinoId } from '../../src/logic/dinos';

const FPS = 30;
const base: AnimOpts = { ducking: false, airborne: false, flash: false, blink: false, attack: 'none', attackT: 0 };

function nameAll(root: THREE.Object3D) {
  let i = 0;
  root.traverse((o) => {
    // bone yang udah punya nama (mis. 'head') dipertahankan: render nyari lewat nama
    if (!o.name) o.name = i === 0 ? 'dino' : `n${i}`;
    i++;
  });
}

interface ClipSpec {
  name: string;
  dur: number;
  t: (s: number) => number;
  opts: (s: number) => AnimOpts;
}

const RUN_PERIOD = (2 * Math.PI) / 14;

function clipSpecs(id: DinoId): ClipSpec[] {
  const d = DINOS[id];
  return [
    { name: 'idle', dur: 1, t: () => 0, opts: () => base },
    { name: 'run', dur: RUN_PERIOD, t: (s) => s, opts: () => base },
    { name: 'jump', dur: 0.75, t: (s) => s, opts: () => ({ ...base, airborne: true }) },
    { name: 'duck', dur: 0.8, t: (s) => s, opts: () => ({ ...base, ducking: true }) },
    { name: 'ba', dur: d.ba.duration, t: (s) => s, opts: (s) => ({ ...base, attack: 'ba', attackT: s }) },
    { name: 'sa', dur: d.sa.duration, t: (s) => s, opts: (s) => ({ ...base, attack: 'sa', attackT: s }) },
    { name: 'hit', dur: 0.3, t: (s) => s, opts: () => base },
  ];
}

type Sample = { p: number[]; q: number[]; s: number[] };

/** Rekam transform tiap node selama klip (node tersembunyi = skala 0). */
function sample(id: DinoId, spec: ClipSpec): { times: number[]; nodes: Map<string, Sample> } {
  const v = createDino(id);
  nameAll(v.group);
  const n = Math.max(2, Math.round(spec.dur * FPS) + 1);
  const times: number[] = [];
  const nodes = new Map<string, Sample>();
  for (let k = 0; k < n; k++) {
    const s = (k / (n - 1)) * spec.dur;
    times.push(s);
    v.animate(spec.t(s), spec.opts(s));
    v.group.traverse((o) => {
      if (o === v.group) return;
      let e = nodes.get(o.name);
      if (!e) nodes.set(o.name, (e = { p: [], q: [], s: [] }));
      e.p.push(...o.position.toArray());
      e.q.push(...o.quaternion.toArray());
      const sc = o.visible ? 1 : 0;
      e.s.push(o.scale.x * sc, o.scale.y * sc, o.scale.z * sc);
    });
    // rotasi root (putar ekor Stego) dipindah ke node 'body' biar posisi root bebas
    let e = nodes.get('__root');
    if (!e) nodes.set('__root', (e = { p: [], q: [], s: [] }));
    e.q.push(...v.group.quaternion.toArray());
  }
  return { times, nodes };
}

/** Beda dari nilai referensi (frame pertama klip pertama) di frame mana pun = perlu direkam. */
const differs = (arr: number[], ref: number[]) => {
  const stride = ref.length;
  for (let i = 0; i < arr.length; i++) if (Math.abs(arr[i] - ref[i % stride]) > 1e-5) return true;
  return false;
};

async function exportGlb(root: THREE.Object3D, animations: THREE.AnimationClip[] = []): Promise<ArrayBuffer> {
  const ex = new GLTFExporter();
  return (await ex.parseAsync(root, { binary: true, animations, onlyVisible: false })) as ArrayBuffer;
}

async function buildDino(id: DinoId): Promise<ArrayBuffer> {
  const specs = clipSpecs(id);
  const samples = specs.map((sp) => sample(id, sp));
  // properti yang berubah di klip mana pun ikut direkam di SEMUA klip (biar nggak "nyangkut" antar klip)
  const keys = new Set<string>();
  const ref = samples[0].nodes;
  for (const sm of samples)
    for (const [name, e] of sm.nodes) {
      const r = ref.get(name)!;
      if (name === '__root') {
        if (differs(e.q, r.q.slice(0, 4))) keys.add('__root.q');
        continue;
      }
      if (differs(e.p, r.p.slice(0, 3))) keys.add(`${name}.p`);
      if (differs(e.q, r.q.slice(0, 4))) keys.add(`${name}.q`);
      if (differs(e.s, r.s.slice(0, 3))) keys.add(`${name}.s`);
    }
  // model diam: pose idle, node tersembunyi -> skala 0 & visible
  const v = createDino(id);
  nameAll(v.group);
  v.animate(0, base);
  v.group.traverse((o) => {
    if (!o.visible) {
      o.visible = true;
      o.scale.setScalar(0);
    }
  });
  // root 'dino' dibungkus 'pivot' supaya rotasi root bisa dianimasikan
  const pivot = new THREE.Group();
  pivot.name = 'pivot';
  pivot.add(v.group);
  const clips = specs.map((sp, i) => {
    const { times, nodes } = samples[i];
    const tracks: THREE.KeyframeTrack[] = [];
    for (const key of keys) {
      const [node, prop] = key.split('.');
      const e = nodes.get(node)!;
      if (node === '__root') tracks.push(new THREE.QuaternionKeyframeTrack('dino.quaternion', times, e.q));
      else if (prop === 'p') tracks.push(new THREE.VectorKeyframeTrack(`${node}.position`, times, e.p));
      else if (prop === 'q') tracks.push(new THREE.QuaternionKeyframeTrack(`${node}.quaternion`, times, e.q));
      else tracks.push(new THREE.VectorKeyframeTrack(`${node}.scale`, times, e.s));
    }
    return new THREE.AnimationClip(sp.name, sp.dur, tracks);
  });
  return exportGlb(pivot, clips);
}

function buildEgg(): THREE.Object3D {
  const geo = new THREE.SphereGeometry(0.28, 12, 8);
  geo.scale(1, 1.3, 1);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xffc93c }));
  m.name = 'egg';
  return m;
}

const b64 = (buf: ArrayBuffer) => {
  let s = '';
  const u = new Uint8Array(buf);
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
};

async function run(): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const id of DINO_FILE_IDS) out[dinoFile(id)] = b64(await buildDino(id));
  for (const t of THEME_IDS)
    for (const k of OBSTACLE_KINDS) {
      const g = THEMES[t].skins[k]();
      g.name = `obs_${t}_${k}`;
      out[obstacleFile(t, k)] = b64(await exportGlb(g));
    }
  out[EGG_FILE] = b64(await exportGlb(buildEgg()));
  return out;
}

/** Ikon app: Bronto di lingkaran hijau, dirender ke PNG. */
function renderIcon(size: number): string {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false });
  renderer.setSize(size, size);
  renderer.setClearColor(0x2f7d32);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x6a8f3a, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.8);
  sun.position.set(3, 6, 4);
  scene.add(sun);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(2.6, 48), new THREE.MeshBasicMaterial({ color: 0x8fd3ff }));
  disc.position.set(0, 1.4, -2);
  scene.add(disc);
  const d = createDino('bronto');
  d.animate(0, base);
  d.group.rotation.y = Math.PI * 0.72; // 3/4 dari samping, kepala ke kanan
  scene.add(d.group);
  const cam = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
  cam.position.set(0, 1.6, 7);
  cam.lookAt(0, 1.2, 0);
  renderer.render(scene, cam);
  const url = renderer.domElement.toDataURL('image/png');
  renderer.dispose();
  return url.split(',')[1];
}

(window as unknown as { exportIcons: () => Record<string, string> }).exportIcons = () => ({ 'icon-192.png': renderIcon(192), 'icon-512.png': renderIcon(512) });
(window as unknown as { exportAssets: typeof run }).exportAssets = run;
(window as unknown as { exportReady: boolean }).exportReady = true;
