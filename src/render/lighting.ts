import * as THREE from 'three';
import { createEnv, createSkyDome, type SkyDef } from './env';
import { getLook, mood as moodUniforms, setParticleLight } from './materials';
import { moodAt, stepLevel, WAVES, type Mood } from './mood';
import type { Theme } from './themes';

/**
 * Lampu + langit + fog + mood per wave (art bible bagian 12), dipakai scene mode bebas.
 * look real/lite = tone mapping netral + langit gradient; toon = gaya lama.
 */
export function createLighting(renderer: THREE.WebGLRenderer, scene: THREE.Scene, initial: Theme) {
  let theme = initial;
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

  const fog = new THREE.Fog(theme.fog, theme.fogNear, theme.fogFar);
  scene.fog = fog;

  const HEMI = look === 'real' ? 0.5 : look === 'lite' ? 1.0 : 1.4;
  const SUN = lit ? 2.2 : 1.6;
  const hemi = new THREE.HemisphereLight(0xffffff, theme.bounce, HEMI);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(lit ? 0xfff1d6 : 0xffffff, SUN);
  sun.position.set(...SUN_DIR);
  scene.add(sun);
  const skyDome = createSkyDome();
  skyDome.mesh.visible = lit;
  scene.add(skyDome.mesh);

  let envs: THREE.Texture[] = [];
  let level = 0;
  let shown = -1;
  /** Mode bebas: fog dihitung dari jarak kamera, bukan dari tema. */
  let fogOverride: { near: number; far: number } | null = null;

  const applyEnv = () => {
    // env PMREM (3, satu per wave) cuma buat 'real'; 'lite' (HP lemah / renderer software) cukup hemi + sun.
    envs = look === 'real' ? env.build(WAVES.map((_, i) => skyOfMood(theme, moodAt(moodBase(theme), i)))) : [];
    shown = -1;
  };
  const applyMood = () => {
    if (!lit || shown === level) return;
    shown = level;
    const m = moodAt(moodBase(theme), level);
    skyDome.set(skyOfMood(theme, m));
    renderer.setClearColor(m.horizon);
    fog.color.setHex(m.fog);
    fog.far = fogOverride ? fogOverride.far : m.fogFar;
    sun.color.setHex(m.sunColor);
    sun.intensity = SUN * m.sun;
    const e = THREE.MathUtils.degToRad(m.sunElev);
    sun.position.set(SUN_DIR[0], Math.tan(e) * 5, SUN_DIR[2]);
    hemi.intensity = HEMI * m.fill;
    scene.environmentIntensity = 0.75 * m.fill;
    scene.environment = envs.length ? envs[Math.round(level)] : null;
    moodUniforms.rimColor.value.setHex(m.rimColor);
    moodUniforms.rimStrength.value = m.rimStrength;
    setParticleLight(sun.position, m.sunColor, m.sun, m.fog, m.fill);
  };
  applyEnv();

  return {
    look,
    lit,
    fog,
    sun,
    skyDome,
    get level() {
      return level;
    },
    /** Lompat langsung ke level mood (reset / retry). */
    snap(l: number) {
      level = l;
      applyMood();
    },
    /** Geser mood pelan ke wave sekarang. */
    step(wave: number, dt: number) {
      level = stepLevel(level, wave, dt);
      applyMood();
    },
    apply: applyMood,
    lava: () => moodAt(moodBase(theme), level).lava,
    setTheme(t: Theme) {
      theme = t;
      hemi.groundColor.setHex(theme.bounce);
      applyEnv();
      fog.near = fogOverride ? fogOverride.near : theme.fogNear;
      fog.far = fogOverride ? fogOverride.far : theme.fogFar;
    },
    setFog(near: number, far: number) {
      fogOverride = { near, far };
      fog.near = near;
      fog.far = far;
    },
  };
}

export type Lighting = ReturnType<typeof createLighting>;
