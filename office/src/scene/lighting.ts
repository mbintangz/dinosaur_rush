import * as THREE from 'three';
import type { OfficeTier } from '../data/quality';
import type { Studio } from './studio';
import { glowDecal, windowView } from './textures';

export interface Lighting {
  setTheme(t: 'day' | 'night', blendSec?: number): void;
  setTier(spec: OfficeTier): void;
  update(dt: number): void;
}

/** PointLight malam (maks 4): area kerja, lounge, pantry, lobby. */
const LAMPS: [number, number, number, number][] = [
  [-1, 2.6, -1, 0xffd59a],
  [7.5, 2.4, 1.5, 0xffc38a],
  [-8.3, 2.3, 5.2, 0xffe0a8],
  [-1, 2.4, 5.6, 0xffd59a],
];

/** Cahaya hangat + crossfade siang/malam 2 dtk. Sisa "lampu" = emissive + decal cahaya di lantai. */
export function createLighting(scene: THREE.Scene, renderer: THREE.WebGLRenderer, studio: Studio): Lighting {
  const hemi = new THREE.HemisphereLight(0xfff4e0, 0xb59a7a, 1.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d6, 1.5);
  sun.position.set(-4, 14, -10);
  sun.target.position.set(0, 0, 0);
  scene.add(sun, sun.target);
  sun.shadow.mapSize.set(1024, 1024);
  const cam = sun.shadow.camera as THREE.OrthographicCamera;
  cam.left = -13;
  cam.right = 13;
  cam.top = 10;
  cam.bottom = -10;
  cam.far = 40;
  const fill = new THREE.DirectionalLight(0xffffff, 0.5);
  fill.position.set(10, 8, 10);
  scene.add(fill);
  const points = LAMPS.map(([x, y, z, c]) => {
    const l = new THREE.PointLight(c, 0, 9, 1.6);
    l.position.set(x, y, z);
    scene.add(l);
    return l;
  });
  const decalTex = glowDecal();
  const decals = LAMPS.map(([x, , z]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ map: decalTex, transparent: true, depthWrite: false, opacity: 0 }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.03, z);
    m.renderOrder = 1;
    scene.add(m);
    return m;
  });
  const dayTex = windowView(true);
  const nightTex = windowView(false);

  let night = 0;
  let want = 0;
  let speed = 1 / 2;
  let maxPoints = 4;
  let shadows = false;
  const dayClear = new THREE.Color(0xf3e6d3);
  const nightClear = new THREE.Color(0x141a2e);
  const clear = new THREE.Color();
  const glowOff = new THREE.Color(0xd8d8d8);
  const glowOn = new THREE.Color(0xffe680);
  const glowBase: { dots: (typeof studio.nightGlow)[number]; i: number; base: THREE.Color }[] = [];
  for (const dots of studio.nightGlow) for (let i = 0; i < dots.count; i++) glowBase.push({ dots, i, base: dots.getColor(i, new THREE.Color()) });
  const glowTmp = new THREE.Color();

  const apply = () => {
    const n = night;
    hemi.intensity = THREE.MathUtils.lerp(1.5, 0.45, n);
    hemi.color.lerpColors(new THREE.Color(0xfff4e0), new THREE.Color(0x8090c0), n);
    sun.intensity = THREE.MathUtils.lerp(1.5, 0.12, n);
    fill.intensity = THREE.MathUtils.lerp(0.5, 0.15, n);
    points.forEach((l, i) => (l.intensity = i < maxPoints ? 7 * n : 0));
    decals.forEach((d) => {
      (d.material as THREE.MeshBasicMaterial).opacity = 0.55 * n;
      d.visible = n > 0.01;
    });
    renderer.setClearColor(clear.lerpColors(dayClear, nightClear, n));
    for (const g of glowBase) g.dots.setColor(g.i, n > 0.5 ? glowTmp.copy(glowOn).lerp(g.base, 0.4) : glowOff);
    const tex = n > 0.5 ? nightTex : dayTex;
    for (const w of studio.windows)
      if (w.map !== tex) {
        w.map = tex;
        w.needsUpdate = true;
      }
  };
  apply();

  return {
    setTheme(t, blendSec = 2) {
      want = t === 'night' ? 1 : 0;
      speed = blendSec > 0 ? 1 / blendSec : Infinity;
    },
    setTier(spec) {
      maxPoints = spec.pointLights;
      if (shadows !== spec.shadows) {
        shadows = spec.shadows;
        renderer.shadowMap.enabled = shadows;
        sun.castShadow = shadows;
        scene.traverse((o) => {
          if ((o as THREE.Mesh).isMesh && o.name !== 'noShadow') {
            o.castShadow = shadows && o.userData.cast === true;
            o.receiveShadow = shadows;
          }
        });
      }
      apply();
    },
    update(dt) {
      if (night === want) return;
      const step = speed === Infinity ? 1 : dt * speed;
      night = want > night ? Math.min(want, night + step) : Math.max(want, night - step);
      apply();
    },
  };
}
