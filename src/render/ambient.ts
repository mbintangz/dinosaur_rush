import * as THREE from 'three';
import type { ThemeId } from '../logic/stages';
import { LIT_SPRITE_FRAG, LIT_SPRITE_VERT, litSpriteUniforms } from './materials';
import { ambientCounts, AMBIENT_KINDS, type AmbientKind, type KindId } from './ambientKinds';

// Partikel atmosfer per tema + wave (art bible bagian 12): serbuk di land, angin pasir di dirt,
// kunang-kunang di forest, bara naik + abu turun di wave 3. 2 InstancedMesh (normal + additive)
// = 2 draw call total; billboard + bentuk bulat lembut dibikin di shader, tanpa tekstur.

const VERT = /* glsl */ `
attribute vec4 aColor;
attribute vec2 aSize;
varying vec4 vColor;
varying vec2 vUv;
${LIT_SPRITE_VERT}
#include <fog_pars_vertex>
void main() {
  vUv = uv;
  vSunV = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
  vColor = aColor;
  vec4 mvPosition = viewMatrix * modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  mvPosition.xy += position.xy * aSize;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FRAG = /* glsl */ `
varying vec4 vColor;
varying vec2 vUv;
${LIT_SPRITE_FRAG}
#include <fog_pars_fragment>
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float a = smoothstep(1.0, 0.15, length(p)) * vColor.a;
  if (a < 0.01) discard;
#ifdef LIT
  gl_FragColor = vec4(litSprite(vColor.rgb, p), a);
#else
  gl_FragColor = vec4(vColor.rgb, a);
#endif
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

const CAP = 96;
/** Area hidup partikel (relatif ke dino di z=0). */
const Z_FAR = -42;
const Z_NEAR = 7;

interface Pool {
  mesh: THREE.InstancedMesh;
  color: THREE.InstancedBufferAttribute;
  size: THREE.InstancedBufferAttribute;
}

function makePool(additive: boolean): Pool {
  const geo = new THREE.PlaneGeometry(1, 1);
  const color = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4);
  const size = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 2), 2);
  color.setUsage(THREE.DynamicDrawUsage);
  size.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aColor', color);
  geo.setAttribute('aSize', size);
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...litSpriteUniforms() },
    // Debu/pasir/abu (normal blend) kena cahaya matahari; bara + kunang-kunang (additive) tetap nyala sendiri.
    defines: additive ? {} : { LIT: '' },
    fog: true,
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, CAP);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.renderOrder = 2;
  return { mesh, color, size };
}

interface P {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  phase: number;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

function spawn(k: AmbientKind, p: P, anywhereZ: boolean) {
  const side = Math.random() < 0.5 ? -1 : 1;
  // kamera sempit di dekat dino (±4 unit di z=0), jadi partikel dikumpulin di ±9 biar kebaca
  p.x = k.nearTrack ? rand(-8, 8) : side * rand(1.8, 9);
  p.y = rand(k.y[0], k.y[1]);
  p.z = anywhereZ ? rand(Z_FAR, Z_NEAR) : rand(Z_FAR, Z_FAR + 10);
  p.vx = rand(k.vx[0], k.vx[1]);
  p.vy = rand(k.vy[0], k.vy[1]);
  p.vz = rand(-0.3, 0.3);
  p.phase = Math.random() * Math.PI * 2;
}

export interface Ambient {
  setTheme(id: ThemeId): void;
  /** Pengali kepadatan per tier (high 1, mid 0.7, low 0.35). */
  setDensity(k: number): void;
  setVisible(v: boolean): void;
  /** level 0..2 (wave), lava 0..1 dari mood. */
  update(dt: number, worldSpeed: number, level: number, lava: number): void;
}

export function createAmbient(scene: THREE.Scene): Ambient {
  const pools = { n: makePool(false), a: makePool(true) };
  scene.add(pools.n.mesh, pools.a.mesh);
  const parts = new Map<KindId, P[]>(
    (Object.keys(AMBIENT_KINDS) as KindId[]).map((id) => [id, Array.from({ length: AMBIENT_KINDS[id].max }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, phase: 0 }))]),
  );
  for (const [id, list] of parts) for (const p of list) spawn(AMBIENT_KINDS[id], p, true);
  let theme: ThemeId = 'land';
  let density = 1;
  let t = 0;
  const col = new THREE.Color();

  return {
    setTheme(id) {
      theme = id;
      for (const [k, list] of parts) for (const p of list) spawn(AMBIENT_KINDS[k], p, true);
    },
    setDensity(k) {
      density = k;
    },
    setVisible(v) {
      pools.n.mesh.visible = pools.a.mesh.visible = v;
    },
    update(dt, worldSpeed, level, lava) {
      t += dt;
      const counts = ambientCounts(theme, level, lava, density);
      const n = { n: 0, a: 0 };
      for (const [id, count] of counts) {
        const k = AMBIENT_KINDS[id];
        const pool = pools[k.additive ? 'a' : 'n'];
        const list = parts.get(id)!;
        col.setHex(k.color);
        for (let i = 0; i < count && n[k.additive ? 'a' : 'n'] < CAP; i++) {
          const p = list[i];
          p.x += (p.vx + Math.sin(t * k.wobble + p.phase) * k.sway) * dt;
          p.y += (p.vy + Math.cos(t * k.wobble * 0.7 + p.phase) * k.sway * 0.5) * dt;
          p.z += (p.vz + worldSpeed) * dt;
          if (p.z > Z_NEAR || p.y < 0 || p.y > 9 || Math.abs(p.x) > 12) spawn(k, p, false);
          const j = n[k.additive ? 'a' : 'n']++;
          const m = pool.mesh.instanceMatrix.array as Float32Array;
          const o = j * 16;
          m[o] = m[o + 5] = m[o + 10] = m[o + 15] = 1;
          m[o + 12] = p.x;
          m[o + 13] = p.y;
          m[o + 14] = p.z;
          // kedip (kunang-kunang / bara) + fade masuk dari kabut
          const flick = k.flicker ? 0.55 + 0.45 * Math.sin(t * k.flicker + p.phase * 3) : 1;
          const fadeIn = Math.min(1, (p.z - Z_FAR) / 8);
          const c = pool.color.array as Float32Array;
          c[j * 4] = col.r;
          c[j * 4 + 1] = col.g;
          c[j * 4 + 2] = col.b;
          c[j * 4 + 3] = k.alpha * flick * fadeIn;
          const s = pool.size.array as Float32Array;
          s[j * 2] = k.size[0];
          s[j * 2 + 1] = k.size[1];
        }
      }
      for (const key of ['n', 'a'] as const) {
        const pool = pools[key];
        pool.mesh.count = n[key];
        pool.mesh.instanceMatrix.needsUpdate = true;
        pool.color.needsUpdate = true;
        pool.size.needsUpdate = true;
      }
    },
  };
}
