import * as THREE from 'three';
import { CONFIG } from '../../logic/config';
import type { DinoId } from '../../logic/dinos';
import { FREE } from '../../logic/free/config';
import type { FreeGame } from '../../logic/free/freeGame';
import { freeHeight, isAirborneFree, isSlidingFree } from '../../logic/free/mover';
import { activeAttack } from '../../logic/player';
import { getAsset } from '../assets';
import { EGG_FILE } from '../assetContract';
import { createAmbient } from '../ambient';
import { createDecor, type Decor } from '../decor';
import type { DinoView } from '../dino';
import { createEggView } from '../eggs';
import { createLighting } from '../lighting';
import { setSurfaceOffset, surface } from '../materials';
import { TIERS, type Tier } from '../quality';
import { blobTexture, buildFinish, makeDino, skinsFor } from '../scene';
import { THEMES, type Theme, type ThemeId } from '../themes';
import { createVfx } from '../vfx';
import { groundAt, stepCrossed } from '../vfxSim';
import { buildCorridor } from './corridor';
import { createObstacleInstances } from './obstacleInstances';
import { cameraPose, RIG, type Pose } from './cameraRig';

/** Kamera tinggi → tanah di belakang dino masih kelihatan sampai ±20 u. */
const BEHIND = 24;
/** Di depan dino: sampai fog tebal (jarak kamera + 28 − mundurnya kamera). Hemat draw call. */
const AHEAD = 45;
const GRASS = 240;

export interface FreeSceneView {
  /** Render satu frame (koordinat relatif ke z pemain biar presisi float aman). */
  update(s: FreeGame, dt: number): void;
  /** Run baru / retry: bangun jalur buat map ini, kamera langsung pas. */
  reset(s: FreeGame): void;
  setTheme(id: ThemeId, force?: boolean): void;
  setDino(id: DinoId, force?: boolean): void;
  resize(): void;
  hit(): void;
  breakAt(x: number, z: number, playerZ: number): void;
  eggAt(x: number, z: number, playerZ: number): void;
  setTier(t: Tier): void;
  assetsReady(): void;
  memory(): { geometries: number; textures: number; calls: number; triangles: number; programs: number };
}

export function createFreeScene(canvas: HTMLCanvasElement): FreeSceneView {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  let theme: Theme = THEMES.land;
  renderer.setClearColor(theme.sky);
  const scene = new THREE.Scene();
  const lighting = createLighting(renderer, scene, theme);
  const { lit, skyDome } = lighting;
  const camera = new THREE.PerspectiveCamera(RIG.vfovDeg, 1, 0.1, RIG.far);

  const grassMat = surface(theme.ground, { pattern: 'ground', amp: 0.4, scale: 0.3, rough: 0.95 });
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(GRASS, GRASS), grassMat);
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.04;
  scene.add(grass);

  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 2.7),
    new THREE.MeshBasicMaterial({ color: 0x000000, map: blobTexture(), transparent: true, depthWrite: false, opacity: 0.5 }),
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.02;
  blob.renderOrder = 1;
  blob.visible = lit;
  scene.add(blob);

  let map: FreeGame['map'] | null = null;
  let corridor: THREE.Mesh | null = null;
  let tier: Tier = 'high';
  const decorOpts = { half: FREE.halfWidth, margin: 6, behind: BEHIND, centerX: (z: number) => (map ? map.centerX(Math.max(0, z)) : 0) };
  let decor: Decor = createDecor(scene, theme, TIERS[tier].decor, decorOpts);

  const finish = buildFinish(FREE.halfWidth * 2);
  scene.add(finish);

  let dinoId: DinoId = 'bronto';
  let dino: DinoView = makeDino(dinoId);
  scene.add(dino.group);

  let obstacles = createObstacleInstances(scene, skinsFor(theme), BEHIND, AHEAD);
  const fx = createVfx(scene, theme);
  const eggView = createEggView(scene, BEHIND);
  lighting.apply();
  const ambient = createAmbient(scene);
  ambient.setVisible(lit);
  ambient.setTheme(theme.id);
  const DENSITY: Record<Tier, number> = { high: 1, mid: 0.7, low: 0.35 };

  let pose: Pose | null = null;
  let lastRef = 0;
  let dinoY = 0;
  let flashT = 0;
  let shakeT = 0;
  let clock = 0;
  let dustT = 0;
  let bridgeT = 0;
  let wasAirborne = false;
  let aspect = 1;

  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    aspect = w / h;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  };
  resize();

  const rebuildCorridor = () => {
    if (corridor) {
      scene.remove(corridor);
      corridor.geometry.dispose();
      const m = corridor.material as THREE.MeshStandardMaterial;
      m.map?.dispose();
      m.dispose();
      corridor = null;
    }
    if (!map) return;
    corridor = buildCorridor(map, theme);
    scene.add(corridor);
  };

  return {
    resize,
    hit() {
      flashT = 0.35;
      shakeT = 0.2;
    },
    breakAt(x, z, playerZ) {
      fx.burst(x, 0, -(z - playerZ));
      shakeT = Math.max(shakeT, 0.08);
    },
    eggAt(x, z, playerZ) {
      fx.egg(x, 0.6, -(z - playerZ));
    },
    setDino(id, force = false) {
      if (id === dinoId && !force) return;
      scene.remove(dino.group);
      dinoId = id;
      dino = makeDino(id);
      scene.add(dino.group);
    },
    reset(s) {
      if (s.map !== map) {
        map = s.map;
        rebuildCorridor();
      }
      pose = null;
      lastRef = s.player.z;
      dinoY = 0;
      flashT = shakeT = 0;
      fx.clear();
      lighting.snap(s.wave);
    },
    setTheme(id, force = false) {
      if (id === theme.id && !force) return;
      theme = THEMES[id];
      decor.dispose();
      decor = createDecor(scene, theme, TIERS[tier].decor, decorOpts);
      obstacles.dispose();
      obstacles = createObstacleInstances(scene, skinsFor(theme), BEHIND, AHEAD);
      grassMat.color.setHex(theme.ground);
      lighting.setTheme(theme);
      lighting.apply();
      ambient.setTheme(theme.id);
      fx.setTheme(theme);
      rebuildCorridor();
    },
    setTier(t) {
      const prev = TIERS[tier].decor;
      tier = t;
      const spec = TIERS[t];
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, spec.pixelRatioCap));
      resize();
      ambient.setDensity(DENSITY[t]);
      fx.setLimit(spec.vfx);
      if (spec.decor !== prev) {
        decor.dispose();
        decor = createDecor(scene, theme, spec.decor, decorOpts);
      }
    },
    assetsReady() {
      const egg = getAsset(EGG_FILE);
      if (egg) eggView.setModel(egg);
      this.setDino(dinoId, true);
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
    update(s, dt) {
      if (s.map !== map) this.reset(s);
      clock += dt;
      const p = s.player;
      const ref = p.z;

      // dino di (x, h, 0), muka ke arah heading (model ngadep −z render)
      const h = freeHeight(p);
      dinoY = h < dinoY ? Math.max(h, dinoY - (CONFIG.jumpHeight / 0.08) * dt) : h;
      dino.group.position.set(p.x, dinoY, 0);
      dino.group.rotation.y = -p.heading;
      const lift = Math.min(1, dinoY / 2.5);
      blob.position.x = p.x;
      blob.rotation.z = -p.heading;
      blob.scale.setScalar(1 - lift * 0.35);
      (blob.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - lift * 0.6);

      flashT = Math.max(0, flashT - dt);
      shakeT = Math.max(0, shakeT - dt);
      const atk = activeAttack(p);
      const moving = s.status === 'running' && p.speed > 0.5;
      dino.animate(moving ? clock : 0, {
        ducking: isSlidingFree(p),
        airborne: isAirborneFree(p),
        flash: flashT > 0 && Math.floor(flashT * 20) % 2 === 0,
        blink: p.stumbleT !== null && flashT <= 0 && Math.floor(clock * 12) % 2 === 0,
        attack: atk ? atk.kind : 'none',
        attackT: atk ? atk.t : 0,
      });

      // VFX: langkah, mendarat, jejak dash, percikan strip
      const ground = groundAt(ref, theme.stripEvery, theme.strip);
      const airborne = isAirborneFree(p);
      const dashing = atk && atk.def.speedFactor > 1;
      dustT -= dt;
      bridgeT -= dt;
      if (moving && dt > 0) {
        if (wasAirborne && !airborne) fx.land(p.x, ground);
        else if (dashing && !airborne && dustT <= 0) {
          fx.trail(p.x, dinoY, ground);
          dustT = 0.06;
        } else if (!airborne && !dashing && stepCrossed(clock - dt, clock)) fx.footstep(p.x, ground);
        if (ground === 'bridge' && bridgeT <= 0) {
          fx.bridge(p.x);
          bridgeT = 0.12;
        }
      }
      wasAirborne = airborne;
      const worldSpeed = dt > 0 ? (ref - lastRef) / dt : 0;
      lastRef = ref;
      fx.update(dt, worldSpeed);
      lighting.step(s.wave, dt);
      if (lit) ambient.update(dt, Math.max(0, worldSpeed), lighting.level, lighting.lava());

      if (corridor) corridor.position.z = ref;
      grass.position.set(p.x, -0.04, 0);
      setSurfaceOffset(grassMat, p.x, ref, 0);
      decor.update(ref);

      const len = s.map.length;
      finish.position.set(s.map.centerX(len), 0, -(len - ref));
      finish.visible = s.status !== 'finished' && len - ref < 80;

      obstacles.sync(s.obstacles, ref, s.brokenIds);
      eggView.sync(s.eggs, s.collected, ref, clock);

      // kamera 3/4 tinggi (koordinat logic → render: z dibalik, relatif ke ref)
      pose = cameraPose({ x: p.x, z: p.z, heading: p.heading }, pose, dt, aspect);
      lighting.setFog(pose.dist + 4, Math.min(RIG.far - 2, pose.dist + 40));
      const sh = shakeT > 0 ? shakeT * 1.2 : 0;
      camera.position.set(pose.eye.x + (Math.random() - 0.5) * sh, pose.eye.y + (Math.random() - 0.5) * sh, -(pose.eye.z - ref));
      camera.lookAt(pose.look.x, 0, -(pose.look.z - ref));
      skyDome.mesh.position.copy(camera.position);
      renderer.render(scene, camera);
    },
  };
}
