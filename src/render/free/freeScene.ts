import * as THREE from 'three';
import { CONFIG } from '../../logic/config';
import type { DinoId } from '../../logic/dinos';
import { FREE } from '../../logic/free/config';
import type { FreeGame } from '../../logic/free/freeGame';
import { freeHeight, isAirborneFree, isSlidingFree } from '../../logic/free/mover';
import { addTrauma, HIT_FEEL } from '../../logic/free/hitStop';
import { activeAttack } from '../../logic/common';
import { getAsset } from '../assets';
import { EGG_FILE } from '../assetContract';
import { createAmbient } from '../ambient';
import { createDanger } from '../danger';
import { createDecor, type Decor } from '../decor';
import type { DinoView } from '../dino';
import { createEggView } from '../eggs';
import { createLighting, SHADOW_HALF } from '../lighting';
import { addWound, clearWounds, setSurfaceOffset, setWounds, surface } from '../materials';
import { rungOf, rungSpec, TIERS, type Rung, type Tier } from '../quality';
import { blobTexture, buildFinish, makeDino, skinsFor } from '../scene';
import { setBandaged } from '../dino';
import { THEMES, type Theme, type ThemeId } from '../themes';
import { createVfx } from '../vfx';
import { groundAt } from '../vfxSim';
import { createGait, GAITS } from '../gait';
import { applyGait, landingSquash } from './gaitRig';
import { buildCorridor } from './corridor';
import { createObstacleInstances } from './obstacleInstances';
import { createDebris } from './debris';
import { splashFor, toView } from './splash';
import { createTrailMap, type TrailMap } from './trailMap';
import { wetSteps, type TrailKind } from './trailSim';
import { addRipple, createRipples, rippleSlots, updateWater } from '../water';
import { cameraPose, RIG, type Pose } from './cameraRig';

/** Titik lecet per dino: punggung atas (kamera di atas), object-space badan. z = titik tengah sepanjang punggung. */
const WOUND_AT: Record<DinoId, { x: number; y: number; z: number }> = {
  bronto: { x: 0.3, y: 1.35, z: 0.2 },
  trex: { x: 0.3, y: 1.45, z: 0.3 },
  stego: { x: 0.3, y: 1.0, z: 0.15 },
};
/** Geser z luka ke-i sepanjang punggung (biar nggak numpuk). */
const WOUND_DZ = [0, 0.45, -0.35, 0.8];
const WOUND_R = 0.6;
const BREAK_TRAUMA = 0.2;

/** Kamera tinggi → tanah di belakang dino masih kelihatan sampai ±20 u. */
const BEHIND = 24;
/** Di depan dino: sampai fog tebal (jarak kamera + 28 − mundurnya kamera). Hemat draw call. */
const AHEAD = 45;
/** Pusat frustum bayangan di depan dino (u). */
const SHADOW_AHEAD = 6;
const GRASS = 240;

export interface FreeSceneView {
  /** Render satu frame (koordinat relatif ke z pemain biar presisi float aman). */
  update(s: FreeGame, dt: number): void;
  /** Run baru / retry: bangun jalur buat map ini, kamera langsung pas. */
  reset(s: FreeGame): void;
  setTheme(id: ThemeId, force?: boolean): void;
  setDino(id: DinoId, force?: boolean): void;
  resize(): void;
  /** Kena rintangan: flash, 6 partikel, trauma kamera, luka di titik tabrak. */
  hit(s: FreeGame, obstacleId?: number): void;
  /** reduceMotion: trauma ×0.4 (maks 0.6). */
  setReduceMotion(on: boolean): void;
  /** Rintangan pecah: bongkahan + 4 puff debu + trauma 0.2. */
  breakAt(s: FreeGame, obstacleId: number): void;
  eggAt(x: number, z: number, playerZ: number): void;
  /** Titik peta (x, y, z) → piksel layar (buat koin terbang ke counter). */
  toScreen(x: number, y: number, z: number, playerZ: number): { x: number; y: number };
  /** Set telur lengkap (x2): ring emas besar + bintang/serpih di dino. */
  setBurst(s: FreeGame): void;
  setTier(t: Tier): void;
  /** Rem darurat auto-tier (S15 T5). */
  setRung(r: Rung): void;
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
  grass.receiveShadow = true;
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
  let rung: Rung = 'full';
  const decorOpts = { half: FREE.halfWidth, margin: 6, farGap: 22, behind: BEHIND, centerX: (z: number) => (map ? map.centerX(Math.max(0, z)) : 0) };
  let decor: Decor = createDecor(scene, theme, TIERS[tier].decor, { ...decorOpts, tier });

  const finish = buildFinish(FREE.halfWidth * 2);
  scene.add(finish);

  let dinoId: DinoId = 'bronto';
  let dino: DinoView = makeDino(dinoId);
  scene.add(dino.group);

  let obstacles = createObstacleInstances(scene, skinsFor(theme), BEHIND, AHEAD);
  const fx = createVfx(scene, theme);
  const debris = createDebris(scene, tier, theme.id);
  let ripples = createRipples(rippleSlots(tier));
  // jejak kaki (high/mid saja; low + software renderer nggak bikin plane)
  let trail: TrailMap | null = TIERS[tier].trail ? createTrailMap(scene) : null;
  let wetLeft = 0;
  const eggView = createEggView(scene, BEHIND);
  lighting.apply();
  const ambient = createAmbient(scene);
  ambient.setVisible(lit);
  ambient.setTheme(theme.id);
  const DENSITY: Record<Tier, number> = { high: 1, mid: 0.7, low: 0.35 };
  // wave 3: meteor lewat di depan dino (kamera tinggi, langit jarang keliatan) + langit/kabut merah
  const dangerRoot = new THREE.Group();
  scene.add(dangerRoot);
  const danger = createDanger(dangerRoot, renderer, lighting.fog, { x: 26, y0: 9, dy: 4, z0: -18, dz: 14 });
  danger.setBase(theme.sky, theme.fog);
  danger.setTint(!lit);

  let pose: Pose | null = null;
  let lastRef = 0;
  let dinoY = 0;
  let flashT = 0;
  let trauma = 0;
  let reduceMotion = false;
  let wounds = clearWounds();
  /** 0..1 progres kepala raksasa T-Rex (ease 0.15 dtk). */
  let bigHead = 0;
  let clock = 0;
  let dustT = 0;
  let bridgeT = 0;
  let wasAirborne = false;
  let gait = createGait(GAITS[dinoId]);
  let lastHeading = 0;
  /** Detik sejak mendarat (null = nggak lagi squash). */
  let landT: number | null = null;
  let contactN = 0;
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
    corridor = buildCorridor(map, theme, rungSpec(rung).flatTrack);
    corridor.receiveShadow = true;
    scene.add(corridor);
  };
  /** Bayangan per tier (art book §3): high = dino + rintangan, mid = dino saja, low = blob. */
  const applyShadow = () => {
    const size = rungSpec(rung).shadow;
    lighting.setShadow(lit ? size : 0);
    const on = lighting.shadow > 0;
    dino.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = on;
    });
    obstacles.setCast(on && size === 1024);
    obstacles.setBlob(!lit ? 'off' : size === 1024 && on ? 'outside' : size === 512 && on ? 'all' : 'off');
    blob.visible = lit && !on;
  };

  applyShadow();

  return {
    resize,
    hit(s, obstacleId) {
      const p = s.player;
      flashT = HIT_FEEL.flash;
      trauma = addTrauma(trauma, HIT_FEEL.trauma, reduceMotion);
      fx.burst(p.x, 0.3, 0, HIT_FEEL.particles);
      // perban muncul: puff kecil
      if (p.hearts === 1) fx.land(p.x, 'ground');
      // luka di punggung atas, sisi yang kena (koordinat lokal badan, model ngadep −z) biar keliatan dari kamera atas
      const o = s.obstacles.find((q) => q.id === obstacleId);
      const side = o ? (o.x - p.x) * Math.cos(p.heading) - (o.z - p.z) * Math.sin(p.heading) : 0;
      const at = WOUND_AT[p.dino];
      const wounded = 3 - Math.max(0, p.hearts);
      for (let i = wounds.filter((w) => w.r > 0).length; i < wounded; i++) {
        const sx = Math.abs(side) > 0.3 ? Math.sign(side) : i % 2 === 0 ? 1 : -1;
        wounds = addWound(wounds, { x: sx * at.x, y: at.y, z: at.z + WOUND_DZ[i % WOUND_DZ.length] }, WOUND_R, clock);
      }
    },
    setReduceMotion(on) {
      reduceMotion = on;
    },
    breakAt(s, obstacleId) {
      const p = s.player;
      const o = s.obstacles.find((q) => q.id === obstacleId);
      if (!o) return;
      fx.burst(o.x, 0, -(o.z - p.z), 0, 4);
      trauma = addTrauma(trauma, BREAK_TRAUMA, reduceMotion);
      // lempar searah dino → rintangan (SA putar Stego nyebar ke segala arah), fallback arah hadap
      const dx = o.x - p.x;
      const dz = o.z - p.z;
      const far = Math.hypot(dx, dz) > 0.3;
      const dir = far ? { x: dx, y: 0, z: dz } : { x: Math.sin(p.heading), y: 0, z: Math.cos(p.heading) };
      debris.spawn(o.kind, o.x, o.z, dir, obstacleId * 7919);
    },
    eggAt(x, z, playerZ) {
      fx.egg(x, 0.6, -(z - playerZ));
    },
    toScreen(x, y, z, playerZ) {
      const v = new THREE.Vector3(x, y, -(z - playerZ)).project(camera);
      const r = canvas.getBoundingClientRect();
      return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
    },
    setBurst(s) {
      fx.setBurst(s.player.x, 1, 0);
    },
    setDino(id, force = false) {
      if (id === dinoId && !force) return;
      scene.remove(dino.group);
      dinoId = id;
      dino = makeDino(id);
      scene.add(dino.group);
      applyShadow();
      if (!force) gait = createGait(GAITS[id]);
    },
    reset(s) {
      if (s.map !== map) {
        map = s.map;
        rebuildCorridor();
      }
      pose = null;
      lastRef = s.player.z;
      dinoY = 0;
      flashT = trauma = 0;
      bigHead = 0;
      gait = createGait(GAITS[dinoId]);
      lastHeading = s.player.heading;
      landT = null;
      fx.clear();
      debris.clear();
      ripples = createRipples(rippleSlots(tier));
      trail?.clear();
      wetLeft = 0;
      lighting.snap(s.wave);
      danger.snap(s.wave === 2 && !s.tutorial ? 1 : 0);
      // luka ikut nyawa sekarang (retry / stage baru = bersih)
      wounds = clearWounds();
      if (dino.body) setWounds(dino.body, wounds, clock);
      setBandaged(dino, false, 1);
    },
    setTheme(id, force = false) {
      if (id === theme.id && !force) return;
      theme = THEMES[id];
      decor.dispose();
      decor = createDecor(scene, theme, TIERS[tier].decor, { ...decorOpts, tier });
      obstacles.dispose();
      obstacles = createObstacleInstances(scene, skinsFor(theme), BEHIND, AHEAD);
      applyShadow();
      grassMat.color.setHex(theme.ground);
      lighting.setTheme(theme);
      lighting.apply();
      ambient.setTheme(theme.id);
      fx.setTheme(theme);
      debris.setTheme(theme.id);
      danger.setBase(theme.sky, theme.fog);
      rebuildCorridor();
    },
    setTier(t) {
      this.setRung(rungOf(t));
    },
    setRung(r) {
      const flat = rungSpec(rung).flatTrack;
      rung = r;
      const t = rungSpec(r).tier;
      const prev = TIERS[tier].decor;
      const prevSlots = rippleSlots(tier);
      tier = t;
      const spec = TIERS[t];
      if (rungSpec(r).flatTrack !== flat) rebuildCorridor();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, rungSpec(r).pixelRatioCap));
      resize();
      ambient.setDensity(DENSITY[t]);
      danger.setMaxMeteors(spec.meteors);
      fx.setLimit(spec.vfx);
      debris.setTier(t);
      applyShadow();
      if (spec.trail !== !!trail) {
        trail?.dispose();
        trail = spec.trail ? createTrailMap(scene) : null;
      }
      // jumlah slot riak = #define di shader air → material dibikin ulang
      if (spec.decor !== prev || rippleSlots(t) !== prevSlots) {
        decor.dispose();
        decor = createDecor(scene, theme, spec.decor, { ...decorOpts, tier: t });
        ripples = createRipples(rippleSlots(t));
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
      // wave 3: getar tipis terus (trauma minimal)
      const floor = s.wave === 2 && !s.tutorial && s.status === 'running' ? (reduceMotion ? 0.06 : 0.15) : 0;
      trauma = Math.max(floor, trauma - 1.6 * dt);
      const atk = activeAttack(p);
      // T-Rex Kepala Raksasa: bone kepala 1 → 2.2, ease in/out 0.15 dtk
      const big = p.dino === 'trex' && atk?.kind === 'sa';
      bigHead = Math.min(1, Math.max(0, bigHead + (big ? dt : -dt) / 0.15));
      dino.setHeadScale(1 + 1.2 * bigHead * bigHead * (3 - 2 * bigHead));
      if (dino.body) setWounds(dino.body, wounds, clock);
      const moving = s.status === 'running' && p.speed > 0.5;
      const airborne = isAirborneFree(p);
      dino.animate(moving ? clock : 0, {
        ducking: isSlidingFree(p),
        airborne,
        flash: flashT > 0,
        blink: p.stumbleT !== null && flashT <= 0 && Math.floor(clock * 12) % 2 === 0,
        attack: atk ? atk.kind : 'none',
        attackT: atk ? atk.t : 0,
        gait: dino.bones !== null,
      });
      // gait prosedural sesudah pose serangan: kaki napak, ekor pegas, condong pas belok, pincang di nyawa 1
      const turnRate = dt > 0 ? (p.heading - lastHeading) / dt : 0;
      lastHeading = p.heading;
      const g = gait.step(dt, { speed: s.status === 'running' ? p.speed : 0, turnRate, limp: p.hearts === 1 ? 1 : 0, airborne });
      if (dino.bones) {
        applyGait(dino.bones, g.pose, { attackOwnsHead: atk !== null });
        if (landT !== null) landT += dt;
        dino.bones.rig.scale.y *= landingSquash(landT);
      }
      // perban + pincang di nyawa 1 (pincang diurus gait lewat limp)
      setBandaged(dino, p.hearts === 1, dt);

      // VFX: langkah, mendarat, jejak dash, percikan strip
      const ground = groundAt(ref, theme.stripEvery, theme.strip);
      const dashing = atk && atk.def.speedFactor > 1;
      dustT -= dt;
      bridgeT -= dt;
      const wet = ground === 'mud' || ground === 'swamp';
      // cap kaki di trail map: pasir (stage gurun), lumpur, atau kaki basah 4 langkah abis keluar air
      const footprint = (leg: number) => {
        const wetPrev = wetLeft;
        wetLeft = wetSteps(wetLeft, ground);
        const kind: TrailKind | null = ground === 'mud' ? 'mud' : ground === 'swamp' ? null : wetPrev > 0 && ground !== 'bridge' ? 'wet' : theme.id === 'dirt' && ground === 'ground' ? 'sand' : null;
        if (!trail || !kind) return;
        const side = leg % 2 ? -0.3 : 0.3;
        trail.stamp(p.x + Math.cos(p.heading) * side, ref - Math.sin(p.heading) * side, kind, clock, p.heading, dinoId === 'trex');
      };
      const weight = GAITS[dinoId].weight;
      // cipratan di strip basah + riak di shader air (koordinat peta, dikonversi tiap frame)
      const splash = (landing: boolean, strength = weight) => {
        const sp = splashFor(ground, tier, { weight: strength, landing, dash: !!dashing });
        fx.splash(p.x, 0, 0, ground, sp.drops, sp.foam);
        if (sp.ripple > 0) ripples = addRipple(ripples, p.x, ref, clock, sp.ripple);
      };
      if (moving && dt > 0) {
        if (wasAirborne && !airborne) {
          if (wet) splash(true);
          else fx.land(p.x, ground);
          landT = 0;
          trauma = addTrauma(trauma, 0.1, reduceMotion);
        } else if (dashing && !airborne && dustT <= 0) {
          // dash di air: semburan depan tiap 0.1 dtk
          if (wet) splash(false);
          else fx.trail(p.x, dinoY, ground);
          dustT = wet ? 0.1 : 0.06;
        } else if (!dashing)
          for (const c of g.contacts) {
            footprint(c.leg);
            if (wet) {
              splash(false, c.strength);
              continue;
            }
            // debu kontak: high tiap kontak (berat = 2 puff), mid tiap 2 kontak, low nggak ada
            if (tier === 'low' || (tier === 'mid' && contactN++ % 2)) continue;
            fx.footstep(p.x, ground);
            if (tier === 'high' && c.strength >= 1.3) fx.footstep(p.x, ground);
          }
        if (ground === 'bridge' && bridgeT <= 0) {
          fx.bridge(p.x);
          // sungai di samping jembatan ikut beriak
          const cx = map ? map.centerX(Math.max(0, ref)) : 0;
          const side = Math.random() < 0.5 ? -1 : 1;
          ripples = addRipple(ripples, cx + side * (FREE.halfWidth + 0.8), ref + (Math.random() - 0.5) * 2, clock, 0.8);
          bridgeT = 0.12;
        }
      }
      trail?.update(dt, p.x, ref, clock);
      updateWater(
        decor.water,
        ripples.map((r) => ({ ...r, ...toView(r.x, r.z, ref) })),
        clock,
      );
      wasAirborne = airborne;
      const worldSpeed = dt > 0 ? (ref - lastRef) / dt : 0;
      lastRef = ref;
      fx.update(dt, worldSpeed);
      debris.update(dt, ref);
      lighting.step(s.wave, dt);
      danger.setLevel(s.wave === 2 && !s.tutorial ? 1 : 0);
      danger.update(dt);
      dangerRoot.position.set(p.x, 0, 0);
      dangerRoot.rotation.y = -p.heading;
      if (lit) ambient.update(dt, Math.max(0, worldSpeed), lighting.level, lighting.lava());

      if (corridor) corridor.position.z = ref;
      grass.position.set(p.x, -0.04, 0);
      setSurfaceOffset(grassMat, p.x, ref, 0);
      decor.update(ref);

      const len = s.map.length;
      finish.position.set(s.map.centerX(len), 0, -(len - ref));
      finish.visible = s.status !== 'finished' && len - ref < 80;

      // frustum bayangan: pusat 6 u di depan dino (Byakuya), dipasang sebelum sync buat blob rintangan
      const sx = p.x + Math.sin(p.heading) * SHADOW_AHEAD;
      const sz = -Math.cos(p.heading) * SHADOW_AHEAD;
      lighting.follow(sx, sz);
      obstacles.setShade(sx, sz, SHADOW_HALF);
      obstacles.sync(s.obstacles, ref, s.brokenIds);
      eggView.sync(s.eggs, s.collected, ref, clock);

      // kamera 3/4 tinggi (koordinat logic → render: z dibalik, relatif ke ref)
      pose = cameraPose({ x: p.x, z: p.z, heading: p.heading }, pose, dt, aspect);
      lighting.setFog(pose.dist + 4, Math.min(RIG.far - 2, pose.dist + 40));
      const sh = trauma * trauma * 1.6;
      camera.position.set(pose.eye.x + (Math.random() - 0.5) * sh, pose.eye.y + (Math.random() - 0.5) * sh, -(pose.eye.z - ref));
      camera.lookAt(pose.look.x, 0, -(pose.look.z - ref));
      skyDome.mesh.position.copy(camera.position);
      renderer.render(scene, camera);
    },
  };
}
