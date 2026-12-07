import * as THREE from 'three';
import { CONFIG } from '../logic/config';
import type { GameState } from '../logic/game';
import type { DinoId } from '../logic/dinos';
import { activeAttack, isAirborne, isDucking, isStumbling, playerHeight, type Lane } from '../logic/player';
import { createDino, createGltfDino, surfacify, DINO_SKIN, type DinoView } from './dino';
import { getAsset } from './assets';
import { dinoFile, EGG_FILE, obstacleFile, OBSTACLE_KINDS } from './assetContract';
import type { Skins } from './obstacles';
import { createVfx } from './vfx';
import { groundAt, stepCrossed } from './vfxSim';
import { createDanger } from './danger';
import { createDust } from './dust';
import { getLook, setSurfaceOffset, surface, surfaceMap } from './materials';
import { createEnv, createSkyDome, type SkyDef } from './env';
import { createAmbient } from './ambient';
import { moodAt, stepLevel, WAVES, type Mood } from './mood';
import { mood as moodUniforms } from './materials';
import { createObstacleView } from './obstacles';
import { createDecor } from './decor';
import { createEggView } from './eggs';
import { THEMES, type Theme, type ThemeId } from './themes';
import { TIERS, type Tier } from './quality';

const TRACK_WIDTH = 6.6;
const GROUND_LEN = 140;
const STRIPE_PERIOD = 4; // unit dunia per satu pola garis
/** Target FOV horizontal supaya 3 lane selalu kelihatan di layar portrait. */
const TARGET_HFOV_DEG = 58;
const FAST_FALL_SECS = 0.08;

function stripeTexture(t: Theme['track']): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = t.a;
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = t.b;
  g.fillRect(0, 0, 64, 32);
  // garis pembatas lane
  g.fillStyle = t.line;
  for (const x of [20, 43]) g.fillRect(x, 0, 2, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.repeat.set(1, GROUND_LEN / STRIPE_PERIOD);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Dino dari aset glTF kalau ada & valid, kalau nggak model kode. */
function makeDino(id: DinoId): DinoView {
  const a = getAsset(dinoFile(id));
  return a ? createGltfDino(a, DINO_SKIN[id]) : createDino(id);
}

/** Skin rintangan: glTF obs_<tema>_<jenis> kalau ada, kalau nggak builder kode tema itu. */
function skinsFor(theme: Theme): Skins {
  const out = { ...theme.skins };
  for (const kind of OBSTACLE_KINDS) {
    const a = getAsset(obstacleFile(theme.id, kind));
    if (a)
      out[kind] = () => {
        const c = a.clone(true);
        surfacify(c, { pattern: 'stone', amp: 0.3, scale: 1.2 });
        return c;
      };
  }
  return out;
}

/** Bayangan bulat lembut (alpha radial), 64 px. */
function blobTexture(): THREE.DataTexture {
  const n = 64;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const dx = (x + 0.5) / n - 0.5;
      const dy = (y + 0.5) / n - 0.5;
      const r = Math.min(1, Math.hypot(dx, dy) * 2);
      const a = Math.pow(1 - r, 1.6);
      data.set([255, 255, 255, Math.round(a * 255)], (y * n + x) * 4);
    }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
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
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 3.6, 8), surface(0xff7043));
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
  /** Telur keambil: kilau kecil di posisi telur. */
  eggAt(lane: Lane, z: number, distance: number): void;
  /** force = bangun ulang (mis. aset glTF baru selesai dimuat). */
  setDino(id: DinoId, force?: boolean): void;
  /** Goyang kamera (detik). */
  shake(secs: number): void;
  /** Mulai lari baru dari awal stage. */
  reset(): void;
  /** Lanjut dari state hasil retry wave (posisi dino, efek bahaya langsung pas). */
  resetTo(s: GameState): void;
  /** Ganti tema stage (dekor & skin lama di-dispose). */
  setTheme(id: ThemeId, force?: boolean): void;
  /** Buat debug/QA: jumlah geometry & texture di GPU. */
  memory(): { geometries: number; textures: number; calls: number; triangles: number; programs: number };
  /** Aset glTF baru selesai dimuat: bangun ulang dino, skin & telur. */
  assetsReady(): void;
  /** Terapkan tier kualitas (pixel ratio, dekor, meteor, debu). */
  setTier(tier: Tier): void;
}

export function createScene(canvas: HTMLCanvasElement): SceneView {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  let theme: Theme = THEMES.land;
  renderer.setClearColor(theme.sky);
  // Art bible v0.2: look 'real'/'lite' = tone mapping netral + env langit procedural; 'toon' = gaya lama (A/B).
  const look = getLook();
  const lit = look !== 'toon';
  if (lit) {
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 0.9;
  }
  const env = createEnv(renderer);
  const SUN_DIR: [number, number, number] = [4, 10, 3];
  // Matahari "keliatan" di langit ada di depan (biar senja dramatis); cahaya kunci tetap dari belakang-kanan
  // supaya muka rintangan yang ngadep pemain nggak gelap.
  const visualSun = (elev: number): [number, number, number] => {
    const e = THREE.MathUtils.degToRad(elev);
    return [-0.35, Math.tan(e), -1];
  };
  const skyOfMood = (t: Theme, m: Mood): SkyDef => ({ top: m.skyTop, horizon: m.horizon, ground: t.bounce, sun: m.sunColor, sunDir: visualSun(m.sunElev) });
  const moodBase = (t: Theme) => ({ sky: t.sky, fog: t.fog, fogFar: t.fogFar });

  const scene = new THREE.Scene();
  const fog = new THREE.Fog(theme.fog, theme.fogNear, theme.fogFar);
  scene.fog = fog;

  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 120);

  const HEMI = look === 'real' ? 0.5 : look === 'lite' ? 1.0 : 1.4;
  const SUN = lit ? 2.2 : 1.6;
  const hemi = new THREE.HemisphereLight(0xffffff, theme.bounce, HEMI);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(lit ? 0xfff1d6 : 0xffffff, SUN);
  sun.position.set(...SUN_DIR);
  scene.add(sun);
  // Langit gradient + mood per wave (art bible bagian 12) cuma buat look real/lite; toon = gaya lama.
  const skyDome = createSkyDome();
  skyDome.mesh.visible = lit;
  scene.add(skyDome.mesh);
  let envs: THREE.Texture[] = [];
  let moodLevel = 0;
  let moodShown = -1;
  const applyEnv = () => {
    // env PMREM (3, satu per wave) cuma buat 'real'; 'lite' (HP lemah / renderer software) cukup hemi + sun.
    envs = look === 'real' ? env.build(WAVES.map((_, i) => skyOfMood(theme, moodAt(moodBase(theme), i)))) : [];
    moodShown = -1;
  };
  const applyMood = () => {
    if (!lit || moodShown === moodLevel) return;
    moodShown = moodLevel;
    const m = moodAt(moodBase(theme), moodLevel);
    skyDome.set(skyOfMood(theme, m));
    renderer.setClearColor(m.horizon);
    fog.color.setHex(m.fog);
    fog.far = m.fogFar;
    sun.color.setHex(m.sunColor);
    sun.intensity = SUN * m.sun;
    const e = THREE.MathUtils.degToRad(m.sunElev);
    sun.position.set(SUN_DIR[0], Math.tan(e) * 5, SUN_DIR[2]);
    hemi.intensity = HEMI * m.fill;
    scene.environmentIntensity = 0.75 * m.fill;
    scene.environment = envs.length ? envs[Math.round(moodLevel)] : null;
    moodUniforms.rimColor.value.setHex(m.rimColor);
    moodUniforms.rimStrength.value = m.rimStrength;
  };
  applyEnv();

  // Tanah: rumput lebar + jalur tanah bergaris yang teksturnya digeser sesuai jarak (biar kerasa lari).
  const grassMat = surface(theme.ground, { pattern: 'ground', amp: 0.4, scale: 0.3, rough: 0.95 });
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(80, GROUND_LEN), grassMat);
  grass.rotation.x = -Math.PI / 2;
  grass.position.set(0, -0.03, -GROUND_LEN / 2 + 10);
  scene.add(grass);

  let stripes = stripeTexture(theme.track);
  const trackMat = surfaceMap(stripes, { pattern: 'ground', amp: 0.3, scale: 0.7, rough: 0.9 });
  const track = new THREE.Mesh(new THREE.PlaneGeometry(TRACK_WIDTH, GROUND_LEN), trackMat);
  track.rotation.x = -Math.PI / 2;
  track.position.set(0, 0, -GROUND_LEN / 2 + 10);
  scene.add(track);

  // Blob shadow di bawah dino (kontak ke tanah = kesan "beneran berdiri"); look toon tetap tanpa.
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 2.7),
    new THREE.MeshBasicMaterial({ color: 0x000000, map: blobTexture(), transparent: true, depthWrite: false, opacity: 0.5 }),
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.02;
  blob.renderOrder = 1;
  blob.visible = lit;
  scene.add(blob);

  let tier: Tier = 'high';
  let decor = createDecor(scene, theme, TIERS[tier].decor);

  const finish = buildFinish();
  scene.add(finish);

  let dinoId: DinoId = 'bronto';
  let dino: DinoView = makeDino(dinoId);
  scene.add(dino.group);

  let obstacles = createObstacleView(scene, skinsFor(theme));
  const fx = createVfx(scene, theme);
  const eggView = createEggView(scene);
  const danger = createDanger(scene, renderer, fog);
  danger.setBase(theme.sky, theme.fog);
  danger.setTint(!lit);
  applyMood();
  // Partikel atmosfer (serbuk / pasir / kunang-kunang, bara + abu di wave 3); look toon = gaya lama tanpa ini.
  const ambient = createAmbient(scene);
  ambient.setVisible(lit);
  ambient.setTheme(theme.id);
  const DENSITY: Record<Tier, number> = { high: 1, mid: 0.7, low: 0.35 };
  const dust = createDust(scene);
  let lastDistance = 0;
  let dustT = 0;
  let bridgeT = 0;
  let wasAirborne = false;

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
    eggAt(lane, z, distance) {
      fx.egg(CONFIG.laneX[lane], 0.6, -(z - distance));
    },
    setDino(id, force = false) {
      if (id === dinoId && !force) return;
      scene.remove(dino.group);
      dinoId = id;
      dino = makeDino(id);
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
      moodLevel = 0;
      applyMood();
    },
    resetTo(st) {
      dinoX = CONFIG.laneX[st.player.lane];
      dinoY = 0;
      flashT = shakeT = 0;
      lastDistance = st.distance;
      fx.clear();
      danger.snap(st.wave === 2 ? 1 : 0);
      moodLevel = st.wave;
      applyMood();
    },
    setTheme(id, force = false) {
      if (id === theme.id && !force) return;
      theme = THEMES[id];
      decor.dispose();
      decor = createDecor(scene, theme, TIERS[tier].decor);
      obstacles.dispose();
      obstacles = createObstacleView(scene, skinsFor(theme));
      stripes.dispose();
      stripes = stripeTexture(theme.track);
      trackMat.map = stripes;
      trackMat.needsUpdate = true;
      grassMat.color.setHex(theme.ground);
      hemi.groundColor.setHex(theme.bounce);
      applyEnv();
      fog.near = theme.fogNear;
      fog.far = theme.fogFar;
      danger.setBase(theme.sky, theme.fog);
      applyMood();
      ambient.setTheme(theme.id);
      fx.setTheme(theme);
    },
    setTier(t) {
      const prevDecor = TIERS[tier].decor;
      tier = t;
      const spec = TIERS[t];
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, spec.pixelRatioCap));
      resize();
      danger.setMaxMeteors(spec.meteors);
      dust.setLimit(spec.puffs);
      ambient.setDensity(DENSITY[t]);
      fx.setLimit(spec.vfx);
      if (spec.decor !== prevDecor) {
        decor.dispose();
        decor = createDecor(scene, theme, spec.decor);
      }
    },
    assetsReady() {
      const egg = getAsset(EGG_FILE);
      if (egg) eggView.setModel(egg);
      const d = dinoId;
      this.setDino(d, true);
      this.setTheme(theme.id, true);
    },
    memory() {
      return {
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        programs: renderer.info.programs?.length ?? 0,
      };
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
      const lift = Math.min(1, dinoY / 2.5);
      blob.position.x = dinoX;
      blob.scale.setScalar(1 - lift * 0.35);
      (blob.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - lift * 0.6);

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

      // VFX: langkah, mendarat, jejak dash/guling, percikan strip
      const ground = groundAt(s.distance, theme.stripEvery, theme.strip);
      const airborne = isAirborne(p);
      const runningNow = s.status === 'running' && dt > 0;
      const dashing = atk && atk.def.speedFactor > 1;
      dustT -= dt;
      bridgeT -= dt;
      if (runningNow) {
        if (wasAirborne && !airborne) fx.land(dinoX, ground);
        else if (dashing && !airborne && dustT <= 0) {
          fx.trail(dinoX, dinoY, ground);
          dustT = 0.06;
        } else if (!airborne && !dashing && stepCrossed(clock - dt, clock)) fx.footstep(dinoX, ground);
        if (ground === 'bridge' && bridgeT <= 0) {
          fx.bridge(dinoX);
          bridgeT = 0.12;
        }
      }
      wasAirborne = airborne;
      const worldSpeed = dt > 0 ? Math.max(0, s.distance - lastDistance) / dt : 0;
      lastDistance = s.distance;
      fx.update(dt, worldSpeed);
      danger.setLevel(s.wave === 2 ? 1 : 0);
      danger.update(dt);
      moodLevel = stepLevel(moodLevel, s.wave, dt);
      applyMood();
      if (lit) ambient.update(dt, worldSpeed, moodLevel, moodAt(moodBase(theme), moodLevel).lava);
      dust.update(s.chaserGap, dt);

      stripes.offset.y = s.distance / STRIPE_PERIOD;
      // pola tanah ikut jalan (plane diputar -90° di x: object y = -world z)
      setSurfaceOffset(grassMat, 0, s.distance, 0);
      setSurfaceOffset(trackMat, 0, s.distance, 0);

      decor.update(s.distance);

      finish.position.z = -(s.stageLength - s.distance);
      // QA S2–5 L5: gerbang disembunyiin pas layar hasil
      finish.visible = s.status !== 'finished' && s.stageLength - s.distance < 80;

      obstacles.sync(s.obstacles, s.distance, s.brokenIds);
      eggView.sync(s.eggs, s.collected, s.distance, clock);

      const shake = shakeT > 0 ? shakeT * 1.2 : 0;
      camera.position.set(dinoX * 0.45 + (Math.random() - 0.5) * shake, 6.2 + (Math.random() - 0.5) * shake, 6.8);
      camera.lookAt(dinoX * 0.3, 0, -6);

      skyDome.mesh.position.copy(camera.position);
      renderer.render(scene, camera);
    },
  };
}
