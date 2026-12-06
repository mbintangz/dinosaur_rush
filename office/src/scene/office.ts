import * as THREE from 'three';
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { ROLE_INFO, ROLES, type AgentState, type OfficeView, type RoleId } from '../data/types';
import { createChibi, type Chibi } from './chibi';
import { kanban, toon, windowView, woodFloor } from './textures';

export type Theme = 'day' | 'night';

const ROOM_W = 16;
const ROOM_D = 11;
const X0 = -ROOM_W / 2;
const Z0 = -ROOM_D / 2;
const DESK_X = [-5.2, -2.2, 0.8];
const DESK_Z = [-2.6, 1.2];
/** 3 kursi sofa + 3 beanbag di area santai kanan. */
const LOUNGE: { x: number; z: number; ry: number }[] = [
  { x: 3.9, z: -4.3, ry: 0 },
  { x: 4.9, z: -4.3, ry: 0 },
  { x: 5.9, z: -4.3, ry: 0 },
  { x: 4.0, z: -0.4, ry: -0.6 },
  { x: 5.6, z: 0.6, ry: -0.9 },
  { x: 4.3, z: 1.9, ry: -0.3 },
];
const STATE_EMOJI: Record<AgentState, string> = { kerja: '⌨️', review: '🔍', nunggu: '✋', idle: '💤' };

interface Slot {
  desk: THREE.Vector3;
  seat: THREE.Vector3;
  stand: THREE.Vector3;
}

function addBox(parent: THREE.Object3D, w: number, h: number, d: number, color: THREE.ColorRepresentation, x: number, y: number, z: number) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(color));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function buildDesk(parent: THREE.Object3D, x: number, z: number, accent: string) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  parent.add(g);
  addBox(g, 1.9, 0.08, 0.95, 0xf1e4cf, 0, 0.74, 0);
  for (const [lx, lz] of [[-0.85, -0.4], [0.85, -0.4], [-0.85, 0.4], [0.85, 0.4]]) addBox(g, 0.07, 0.72, 0.07, 0x8a8f99, lx, 0.36, lz);
  // monitor menghadap ke kursi (arah -z); kamera lihat bagian belakang + layar menyala samping
  addBox(g, 0.85, 0.52, 0.05, 0x2a2d34, 0, 1.15, 0.18);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.45), new THREE.MeshBasicMaterial({ color: 0x9fd8ff }));
  screen.position.set(0, 1.15, 0.15);
  screen.rotation.y = Math.PI;
  g.add(screen);
  addBox(g, 0.1, 0.25, 0.1, 0x2a2d34, 0, 0.9, 0.18);
  addBox(g, 0.55, 0.03, 0.2, 0xdddddd, 0, 0.79, -0.18); // keyboard
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.13, 10), toon(accent));
  mug.position.set(0.7, 0.84, -0.1);
  g.add(mug);
  // lampu meja (nyala di tema malam)
  addBox(g, 0.04, 0.4, 0.04, 0x444444, -0.75, 0.98, 0.25);
  const bulb = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.16, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff1b8, side: THREE.DoubleSide }));
  bulb.position.set(-0.75, 1.2, 0.2);
  bulb.rotation.x = Math.PI;
  g.add(bulb);
  // kursi di sisi -z (agent duduk menghadap kamera)
  const chair = new THREE.Group();
  chair.position.set(0, 0, -0.85);
  g.add(chair);
  addBox(chair, 0.6, 0.08, 0.55, 0x3b3f4a, 0, 0.42, 0);
  addBox(chair, 0.6, 0.6, 0.08, 0x3b3f4a, 0, 0.75, -0.27);
  addBox(chair, 0.06, 0.4, 0.06, 0x777777, 0, 0.2, 0);
  return { screen, bulb };
}

function buildRoom(scene: THREE.Scene) {
  const floorTex = woodFloor();
  floorTex.repeat.set(ROOM_W / 4, ROOM_D / 4);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W, 0.3, ROOM_D), [
    toon(0x9a6a3a), toon(0x9a6a3a), toon(0xffffff, { map: floorTex }), toon(0x9a6a3a), toon(0x9a6a3a), toon(0x9a6a3a),
  ]);
  floor.position.y = -0.15;
  scene.add(floor);

  const wallMat = toon(0xf4efe6);
  const back = new THREE.Mesh(new THREE.BoxGeometry(ROOM_W, 4, 0.25), wallMat);
  back.position.set(0, 2, Z0 - 0.125);
  scene.add(back);
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4, ROOM_D + 0.25), wallMat);
  left.position.set(X0 - 0.125, 2, -0.125);
  scene.add(left);
  addBox(scene, ROOM_W, 0.18, 0.06, 0xc9b79c, 0, 0.09, Z0 + 0.03);
  addBox(scene, 0.06, 0.18, ROOM_D, 0xc9b79c, X0 + 0.03, 0.09, 0);

  // jendela di dinding belakang
  const frame = addBox(scene, 3.4, 1.9, 0.1, 0xffffff, -2.5, 2.3, Z0 + 0.05);
  frame.scale.z = 1;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.6), new THREE.MeshBasicMaterial({ map: windowView(true) }));
  glass.position.set(-2.5, 2.3, Z0 + 0.11);
  scene.add(glass);
  addBox(scene, 0.06, 1.6, 0.04, 0xffffff, -2.5, 2.3, Z0 + 0.13);

  // logo besar + nama di dinding
  const sign = document.createElement('canvas');
  sign.width = 512;
  sign.height = 96;
  const sg = sign.getContext('2d')!;
  sg.fillStyle = '#2f7d32';
  sg.font = 'bold 60px system-ui, sans-serif';
  sg.fillText('DINOSAUR RUSH HQ', 10, 70);
  const signTex = new THREE.CanvasTexture(sign);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.68), new THREE.MeshBasicMaterial({ map: signTex, transparent: true }));
  signMesh.position.set(3.2, 3.1, Z0 + 0.02);
  scene.add(signMesh);

  // papan kanban di dinding kiri
  const board = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.9), new THREE.MeshBasicMaterial({ map: kanban() }));
  board.rotation.y = Math.PI / 2;
  board.position.set(X0 + 0.02, 2.2, -1);
  scene.add(board);
  addBox(scene, 0.04, 2.0, 3.1, 0x6b4a2a, X0 + 0.01, 2.2, -1);
  board.position.x = X0 + 0.04;

  // area santai: sofa + beanbag + tanaman + karpet
  const rug = new THREE.Mesh(new THREE.CircleGeometry(2, 32), toon(0xe7c6a0));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(4.9, 0.01, -1.4);
  scene.add(rug);
  const sofa = new THREE.Group();
  sofa.position.set(4.9, 0, -4.6);
  scene.add(sofa);
  addBox(sofa, 3.4, 0.45, 0.95, 0x5d7fd6, 0, 0.32, 0.1);
  addBox(sofa, 3.4, 0.8, 0.3, 0x4d6cc0, 0, 0.7, -0.3);
  addBox(sofa, 0.3, 0.65, 0.95, 0x4d6cc0, -1.7, 0.45, 0.1);
  addBox(sofa, 0.3, 0.65, 0.95, 0x4d6cc0, 1.7, 0.45, 0.1);
  for (const b of LOUNGE.slice(3)) {
    const bag = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), toon(0xff9f5a));
    bag.scale.set(1, 0.6, 1);
    bag.position.set(b.x, 0.3, b.z - 0.1);
    scene.add(bag);
  }
  addBox(scene, 0.9, 0.4, 0.6, 0xd8b98d, 4.9, 0.2, -2.6); // meja kopi
  for (const [px, pz] of [[7.2, -4.8], [-7.3, 4.6], [7.3, 4.6]]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.45, 10), toon(0xc0643c));
    pot.position.set(px, 0.22, pz);
    scene.add(pot);
    const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 0), toon(0x3fa34d));
    leaves.position.set(px, 0.85, pz);
    scene.add(leaves);
  }
  // rak dino (properti dekor)
  addBox(scene, 0.5, 1.6, 2.2, 0xa8784a, X0 + 0.35, 0.8, 3.4);
  return { glass };
}

export interface Office {
  setView(v: OfficeView): void;
  setTheme(t: Theme): void;
  dispose(): void;
}

export function createOffice(container: HTMLElement, canvas: HTMLCanvasElement): Office {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const labels = new CSS2DRenderer();
  labels.domElement.className = 'labels';
  container.append(labels.domElement);

  const scene = new THREE.Scene();
  const hemi = new THREE.HemisphereLight(0xffffff, 0xb59a7a, 1.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(6, 12, 8);
  scene.add(sun);
  const lamps: THREE.PointLight[] = [];
  for (const x of DESK_X) {
    const l = new THREE.PointLight(0xffd59a, 0, 7, 1.5);
    l.position.set(x, 2.2, -0.7);
    scene.add(l);
    lamps.push(l);
  }

  const { glass } = buildRoom(scene);
  const dayView = windowView(true);
  const nightView = windowView(false);

  const slots = {} as Record<RoleId, Slot>;
  const screens: THREE.Mesh[] = [];
  const bulbs: THREE.Mesh[] = [];
  ROLES.forEach((role, i) => {
    const x = DESK_X[i % 3];
    const z = DESK_Z[Math.floor(i / 3)];
    const d = buildDesk(scene, x, z, ROLE_INFO[role].accent);
    screens.push(d.screen);
    bulbs.push(d.bulb);
    slots[role] = {
      desk: new THREE.Vector3(x, 0, z),
      seat: new THREE.Vector3(x, 0.22, z - 0.85),
      stand: new THREE.Vector3(x + 0.55, 0, z + 1.05), // berdiri di depan meja, menghadap kamera
    };
  });

  // agent + label
  const agents = {} as Record<RoleId, { chibi: Chibi; label: HTMLDivElement; bubble: HTMLDivElement; target: THREE.Vector3; targetRy: number; seated: boolean }>;
  ROLES.forEach((role, i) => {
    const chibi = createChibi(role);
    scene.add(chibi.group);
    const el = document.createElement('div');
    el.className = 'agent-label';
    el.style.setProperty('--accent', ROLE_INFO[role].accent);
    const label = document.createElement('div');
    label.className = 'name';
    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    el.append(bubble, label);
    chibi.labelAnchor.add(new CSS2DObject(el));
    const lounge = LOUNGE[i];
    chibi.group.position.set(lounge.x, 0.25, lounge.z);
    agents[role] = { chibi, label, bubble, target: new THREE.Vector3(lounge.x, 0.25, lounge.z), targetRy: lounge.ry, seated: true };
  });

  // kamera isometrik (ortho), pan & zoom
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  const target = new THREE.Vector3(0, 0.8, -0.5);
  const ISO_DIR = new THREE.Vector3(1, 0.95, 1).normalize();
  let zoom = 1;
  let userZoomed = false;
  const placeCamera = () => {
    camera.position.copy(target).addScaledVector(ISO_DIR, 40);
    camera.lookAt(target);
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
  };

  const resize = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    renderer.setSize(w, h, false);
    labels.setSize(w, h);
    const aspect = w / h;
    // jaga seluruh ruangan muat: lebar ruangan iso ≈ 19 unit
    const viewH = Math.max(12.5, 19 / aspect);
    camera.left = (-viewH * aspect) / 2;
    camera.right = (viewH * aspect) / 2;
    camera.top = viewH / 2;
    camera.bottom = -viewH / 2;
    // Di HP (portrait) ruangan kecil banget kalau muat semua: zoom awal lebih dekat, bisa digeser.
    if (!userZoomed) zoom = w < 700 ? 1.6 : 1;
    placeCamera();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  // input: drag pan, wheel/pinch zoom
  const pointers = new Map<number, { x: number; y: number }>();
  let pinchDist = 0;
  const el = labels.domElement;
  el.style.touchAction = 'none';
  const right = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const pan = (dx: number, dy: number) => {
    const unitsPerPx = (camera.top - camera.bottom) / zoom / container.clientHeight;
    right.set(1, 0, -1).normalize();
    fwd.set(-1, 0, -1).normalize();
    target.addScaledVector(right, -dx * unitsPerPx);
    target.addScaledVector(fwd, dy * unitsPerPx * 1.6);
    target.x = THREE.MathUtils.clamp(target.x, -7, 7);
    target.z = THREE.MathUtils.clamp(target.z, -5, 5);
    placeCamera();
  };
  const setZoom = (z: number) => {
    userZoomed = true;
    zoom = THREE.MathUtils.clamp(z, 0.8, 2.6);
    placeCamera();
  };
  el.addEventListener('pointerdown', (e) => {
    el.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
    }
  });
  el.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    pointers.set(e.pointerId, cur);
    if (pointers.size === 1) pan(cur.x - prev.x, cur.y - prev.y);
    else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDist > 0) setZoom(zoom * (d / pinchDist));
      pinchDist = d;
    }
  });
  const up = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    pinchDist = 0;
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    setZoom(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
  }, { passive: false });

  let running = true;
  const clock = new THREE.Clock();
  const loop = () => {
    if (!running) return;
    const dt = Math.min(clock.getDelta(), 0.1);
    const t = clock.elapsedTime;
    for (const role of ROLES) {
      const a = agents[role];
      const g = a.chibi.group;
      const dist = g.position.distanceTo(a.target);
      g.position.lerp(a.target, 1 - Math.exp(-dt * 4));
      let dRy = a.targetRy - g.rotation.y;
      dRy = Math.atan2(Math.sin(dRy), Math.cos(dRy));
      g.rotation.y += dRy * (1 - Math.exp(-dt * 6));
      a.chibi.animate(t, a.seated && dist < 0.3);
    }
    renderer.render(scene, camera);
    labels.render(scene, camera);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  return {
    setView(v) {
      ROLES.forEach((role, i) => {
        const a = agents[role];
        const s = v.agents[role];
        a.chibi.setState(s.state);
        const slot = slots[role];
        if (s.state === 'kerja' || s.state === 'review') {
          a.target.copy(slot.seat);
          a.targetRy = 0;
          a.seated = true;
        } else if (s.state === 'nunggu') {
          a.target.copy(slot.stand);
          a.targetRy = 0.5;
          a.seated = false;
        } else {
          const l = LOUNGE[i];
          a.target.set(l.x, i < 3 ? 0.25 : 0.2, l.z);
          a.targetRy = l.ry;
          a.seated = true;
        }
        a.label.textContent = `${STATE_EMOJI[s.state]} ${ROLE_INFO[role].name}${s.stale ? ' ⏳' : ''}`;
        a.label.title = s.task;
        a.bubble.textContent = s.state === 'nunggu' ? '!' : s.state === 'idle' ? 'Zzz' : '';
        a.bubble.dataset.kind = s.state;
        screens[i].visible = s.state === 'kerja' || s.state === 'review';
      });
    },
    setTheme(theme) {
      const night = theme === 'night';
      (glass.material as THREE.MeshBasicMaterial).map = night ? nightView : dayView;
      (glass.material as THREE.MeshBasicMaterial).needsUpdate = true;
      renderer.setClearColor(night ? 0x141a2e : 0xdff1ff);
      hemi.intensity = night ? 0.45 : 1.5;
      hemi.color.set(night ? 0x8090c0 : 0xffffff);
      sun.intensity = night ? 0.15 : 1.4;
      for (const l of lamps) l.intensity = night ? 6 : 0;
      for (const b of bulbs) (b.material as THREE.MeshBasicMaterial).color.set(night ? 0xffe680 : 0xdddddd);
    },
    dispose() {
      running = false;
      ro.disconnect();
      renderer.dispose();
    },
  };
}
