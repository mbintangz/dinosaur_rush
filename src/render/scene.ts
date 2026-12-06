import * as THREE from 'three';
import { CONFIG } from '../logic/config';
import type { GameState } from '../logic/game';
import type { DinoId } from '../logic/dinos';
import { activeAttack, isAirborne, isDucking, isStumbling, playerHeight, type Lane } from '../logic/player';
import { createDino, type DinoView } from './dino';
import { createFx } from './fx';
import { createDanger } from './danger';
import { createDust } from './dust';
import { toon } from './materials';
import { createObstacleView } from './obstacles';

const SKY = 0x8fd3ff;
const TRACK_WIDTH = 6.6;
const GROUND_LEN = 140;
const STRIPE_PERIOD = 4; // unit dunia per satu pola garis
const DECOR_SPACING = 9;
const DECOR_COUNT = 16;
/** Target FOV horizontal supaya 3 lane selalu kelihatan di layar portrait. */
const TARGET_HFOV_DEG = 58;
const FAST_FALL_SECS = 0.08;

function stripeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#d9b77a';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#cba565';
  g.fillRect(0, 0, 64, 32);
  // garis pembatas lane
  g.fillStyle = '#f3e1b0';
  for (const x of [20, 43]) g.fillRect(x, 0, 2, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.repeat.set(1, GROUND_LEN / STRIPE_PERIOD);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildTree(rnd: number): THREE.Object3D {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 1.4, 6), toon(0x7a5230));
  trunk.position.y = 0.7;
  g.add(trunk);
  const crown = new THREE.Mesh(new THREE.ConeGeometry(1 + rnd * 0.5, 2.4, 7), toon(rnd > 0.5 ? 0x3fa34d : 0x2f8a3e));
  crown.position.y = 2.4;
  g.add(crown);
  return g;
}

function buildFern(): THREE.Object3D {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 0), toon(0x58b84a));
  m.scale.set(1.3, 0.7, 1.3);
  m.position.y = 0.3;
  return m;
}

function buildFinish(): THREE.Object3D {
  const g = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 16;
  const ctx = c.getContext('2d')!;
  for (let x = 0; x < 16; x++)
    for (let y = 0; y < 2; y++) {
      ctx.fillStyle = (x + y) % 2 ? '#222' : '#fff';
      ctx.fillRect(x * 8, y * 8, 8, 8);
    }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  const banner = new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH + 0.6, 0.7, 0.15), new THREE.MeshBasicMaterial({ map: tex }));
  banner.position.y = 3.3;
  g.add(banner);
  const line = new THREE.Mesh(new THREE.PlaneGeometry(TRACK_WIDTH, 0.8), new THREE.MeshBasicMaterial({ map: tex }));
  line.rotation.x = -Math.PI / 2;
  line.position.y = 0.02;
  g.add(line);
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 3.6, 8), toon(0xff7043));
    post.position.set(((TRACK_WIDTH + 0.6) / 2) * side, 1.8, 0);
    g.add(post);
  }
  return g;
}

export interface SceneView {
  render(s: GameState, dt: number): void;
  resize(): void;
  /** Efek saat kena: dino merah + kamera goyang. */
  hit(): void;
  /** Rintangan pecah: ledakan bintang di posisinya. */
  breakAt(lane: Lane, z: number, distance: number): void;
  setDino(id: DinoId): void;
  /** Goyang kamera (detik). */
  shake(secs: number): void;
  /** Mulai lari baru dari awal stage. */
  reset(): void;
  /** Lanjut dari state hasil retry wave (posisi dino, efek bahaya langsung pas). */
  resetTo(s: GameState): void;
}

export function createScene(canvas: HTMLCanvasElement): SceneView {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(SKY);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(SKY, 35, 75);

  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 120);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x6a8f3a, 1.4));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(4, 10, 3);
  scene.add(sun);

  // Tanah: rumput lebar + jalur tanah bergaris yang teksturnya digeser sesuai jarak (biar kerasa lari).
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(80, GROUND_LEN), toon(0x7ccf5a));
  grass.rotation.x = -Math.PI / 2;
  grass.position.set(0, -0.01, -GROUND_LEN / 2 + 10);
  scene.add(grass);

  const stripes = stripeTexture();
  const track = new THREE.Mesh(new THREE.PlaneGeometry(TRACK_WIDTH, GROUND_LEN), toon(0xffffff));
  (track.material as THREE.MeshToonMaterial).map = stripes;
  track.rotation.x = -Math.PI / 2;
  track.position.set(0, 0, -GROUND_LEN / 2 + 10);
  scene.add(track);

  // Dekorasi pinggir jalur, di-recycle (modulo) biar hemat.
  const decor: { obj: THREE.Object3D; baseZ: number }[] = [];
  for (let i = 0; i < DECOR_COUNT; i++) {
    for (const side of [-1, 1]) {
      const r = ((i * 7 + (side > 0 ? 3 : 0)) % 10) / 10;
      const obj = r > 0.3 ? buildTree(r) : buildFern();
      obj.position.x = side * (TRACK_WIDTH / 2 + 1.6 + r * 3);
      obj.rotation.y = r * 6;
      scene.add(obj);
      decor.push({ obj, baseZ: i * DECOR_SPACING + r * 4 });
    }
  }
  const decorLoop = DECOR_COUNT * DECOR_SPACING;

  const finish = buildFinish();
  scene.add(finish);

  let dinoId: DinoId = 'bronto';
  let dino: DinoView = createDino(dinoId);
  scene.add(dino.group);

  const obstacles = createObstacleView(scene);
  const fx = createFx(scene);
  const danger = createDanger(scene, renderer, scene.fog as THREE.Fog);
  const dust = createDust(scene);
  let lastDistance = 0;
  let dustT = 0;

  let dinoX: number = CONFIG.laneX[1];
  let dinoY = 0;
  let flashT = 0;
  let shakeT = 0;
  let clock = 0;

  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const hfov = THREE.MathUtils.degToRad(TARGET_HFOV_DEG);
    const vfov = 2 * Math.atan(Math.tan(hfov / 2) / camera.aspect);
    camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(vfov), 50, 100);
    camera.updateProjectionMatrix();
  };
  resize();

  return {
    resize,
    hit() {
      flashT = 0.35;
      shakeT = 0.2;
    },
    breakAt(lane, z, distance) {
      fx.burst(CONFIG.laneX[lane], 0, -(z - distance));
      shakeT = Math.max(shakeT, 0.08);
    },
    setDino(id) {
      if (id === dinoId) return;
      scene.remove(dino.group);
      dinoId = id;
      dino = createDino(id);
      scene.add(dino.group);
    },
    shake(secs) {
      shakeT = Math.max(shakeT, secs);
    },
    reset() {
      dinoX = CONFIG.laneX[1];
      dinoY = 0;
      flashT = shakeT = 0;
      lastDistance = 0;
      fx.clear();
      danger.snap(0);
    },
    resetTo(st) {
      dinoX = CONFIG.laneX[st.player.lane];
      dinoY = 0;
      flashT = shakeT = 0;
      lastDistance = st.distance;
      fx.clear();
      danger.snap(st.wave === 2 ? 1 : 0);
    },
    render(s, dt) {
      clock += dt;
      const p = s.player;

      // lerp x ke lane target (~0.12 dtk)
      const targetX = CONFIG.laneX[p.lane];
      dinoX += (targetX - dinoX) * (1 - Math.exp(-dt / 0.035));
      // Fast-fall (nunduk di udara) turun mulus ~0.08 dtk, bukan teleport ke tanah.
      const h = playerHeight(p);
      dinoY = h < dinoY ? Math.max(h, dinoY - (CONFIG.jumpHeight / FAST_FALL_SECS) * dt) : h;
      dino.group.position.set(dinoX, dinoY, 0);
      dino.group.rotation.z = (dinoX - targetX) * 0.12;

      flashT = Math.max(0, flashT - dt);
      shakeT = Math.max(0, shakeT - dt);
      const stumbling = isStumbling(p);
      const atk = activeAttack(p);
      dino.animate(s.status === 'running' ? clock : 0, {
        ducking: isDucking(p),
        airborne: isAirborne(p),
        flash: flashT > 0 && Math.floor(flashT * 20) % 2 === 0,
        blink: stumbling && flashT <= 0 && Math.floor(clock * 12) % 2 === 0,
        attack: atk ? atk.kind : 'none',
        attackT: atk ? atk.t : 0,
      });

      // jejak debu saat dash / guling
      const dashing = atk && atk.def.strikes === 'continuous' && atk.def.lanes === 'self';
      dustT -= dt;
      if (dashing && dt > 0 && dustT <= 0) {
        fx.dust(dinoX, dinoY, 0);
        dustT = 0.05;
      }
      const worldSpeed = dt > 0 ? Math.max(0, s.distance - lastDistance) / dt : 0;
      lastDistance = s.distance;
      fx.update(dt, worldSpeed);
      danger.setLevel(s.wave === 2 ? 1 : 0);
      danger.update(dt);
      dust.update(s.chaserGap, dt);

      stripes.offset.y = s.distance / STRIPE_PERIOD;

      for (const d of decor) {
        const z = (((d.baseZ - s.distance) % decorLoop) + decorLoop) % decorLoop;
        d.obj.position.z = -(z - 10);
      }

      finish.position.z = -(s.stageLength - s.distance);
      finish.visible = s.stageLength - s.distance < 80;

      obstacles.sync(s.obstacles, s.distance, s.brokenIds);

      const shake = shakeT > 0 ? shakeT * 1.2 : 0;
      camera.position.set(dinoX * 0.45 + (Math.random() - 0.5) * shake, 6.2 + (Math.random() - 0.5) * shake, 6.8);
      camera.lookAt(dinoX * 0.3, 0, -6);

      renderer.render(scene, camera);
    },
  };
}
