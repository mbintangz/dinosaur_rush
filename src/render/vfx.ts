import * as THREE from 'three';
import type { Theme, ThemeId } from './themes';
import { getLook, LIT_SPRITE_FRAG, LIT_SPRITE_VERT, litSpriteUniforms } from './materials';
import { ParticlePool, SHAPE, type Ground, type Spawn } from './vfxSim';

// VFX debu + percikan (art direction Byakuya, 2026-12-07): satu pool, SATU draw call.
// Semua bentuk (puff, riak, serpihan, tetesan, bintang toon) digambar procedural di fragment shader,
// billboard di vertex shader. Nggak ada tekstur file.

export const VFX_CAP = 128;

const DUST: Record<ThemeId, number> = { land: 0xd9c49a, dirt: 0xe8c890, forest: 0x8c7a5c };
const ROCK: Record<ThemeId, number> = { land: 0x8d8a86, dirt: 0xb8794a, forest: 0x6f6b66 };
// tetesan: lumpur #6B4A30 / rawa #4E6B3A (Byakuya), dinaikin dikit biar kebaca di atas genangannya
const MUD_DROP = 0x6b4a2e;
const SWAMP_DROP = 0x4f6b3a;
const WATER = 0x9fd8f5;
const PLANK = 0xc9a77a;
const STARS = [0xffd23f, 0xff7eb6, 0x7ee8ff, 0xb6ff6b, 0xffffff, 0xffa94d];
const GOLD = 0xffd54a;
/** Pinggir jembatan (TRACK_HALF 3.3 + sedikit). */
const BRIDGE_EDGE = 3.7;

const VERT = /* glsl */ `
attribute vec3 iPos;
attribute float iSize;
attribute vec3 iColor;
attribute float iAlpha;
attribute float iShape;
attribute float iRot;
varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;
varying float vShape;
varying vec2 vScr;
${LIT_SPRITE_VERT}
#include <fog_pars_vertex>
void main() {
  vUv = position.xy;
  float cs = cos(iRot);
  float sn = sin(iRot);
  vScr = vec2(position.x * cs - position.y * sn, position.x * sn + position.y * cs) * 2.0;
  vSunV = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
  vec2 r = vec2(position.x * cs - position.y * sn, position.x * sn + position.y * cs) * iSize;
  vec4 mvPosition;
  if (iShape > 0.5 && iShape < 1.5) {
    // riak: rebah di permukaan
    mvPosition = modelViewMatrix * vec4(iPos + vec3(r.x, 0.0, r.y), 1.0);
  } else {
    mvPosition = modelViewMatrix * vec4(iPos, 1.0);
    mvPosition.xy += r;
  }
  gl_Position = projectionMatrix * mvPosition;
  vColor = iColor;
  vAlpha = iAlpha;
  vShape = iShape;
  #include <fog_vertex>
}
`;

const FRAG = /* glsl */ `
varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;
varying float vShape;
varying vec2 vScr;
${LIT_SPRITE_FRAG}
#include <common>
#include <fog_pars_fragment>
void main() {
  vec2 p = vUv * 2.0;
  float d = length(p);
  float ang = atan(p.y, p.x);
  float a = 0.0;
  vec3 col = vColor;
  if (vShape < 0.5) {
    // puff lembut, pinggir bergelombang, atas sedikit lebih terang
    float edge = 0.86 + 0.06 * sin(ang * 5.0 + vColor.g * 31.0) + 0.04 * sin(ang * 9.0 + vColor.r * 17.0);
    a = 1.0 - smoothstep(edge * 0.3, edge, d);
#ifdef LIT
    col = litSprite(col, vScr);
#else
    col *= 0.88 + 0.2 * clamp(p.y * 0.5 + 0.5, 0.0, 1.0);
#endif
  } else if (vShape < 1.5) {
    // cincin riak
    a = smoothstep(0.62, 0.78, d) * (1.0 - smoothstep(0.84, 1.0, d));
  } else if (vShape < 2.5) {
    // serpihan bersudut: segitiga tak beraturan + 2 bidang terang/gelap
    float k = max(max(dot(p, vec2(0.0, -1.0)), dot(p, vec2(0.92, 0.42))), dot(p, vec2(-0.75, 0.62)));
    a = 1.0 - smoothstep(0.5, 0.56, k);
    col *= p.x + p.y * 0.4 > 0.0 ? 1.15 : 0.72;
  } else if (vShape < 3.5) {
    // tetesan: bulat dengan highlight kecil (kesan basah/mengkilap)
    a = 1.0 - smoothstep(0.72, 0.84, d);
    float hl = 1.0 - smoothstep(0.0, 0.28, length(p - vec2(-0.28, 0.32)));
    col = col * (0.8 + 0.25 * p.y) + vec3(hl * 0.55);
  } else {
    // bintang 5 sudut (look toon)
    float f = 0.42 + 0.5 * pow(0.5 + 0.5 * cos(ang * 5.0 - 1.5708), 3.0);
    a = 1.0 - smoothstep(f, f + 0.06, d);
  }
  a *= vAlpha;
  if (a < 0.01) discard;
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

export interface Vfx {
  /** Rintangan pecah: serpihan + debu (toon: bintang kartun). */
  burst(x: number, y: number, z: number, n?: number, puffs?: number): void;
  /** Ambil telur: 8 serpih emas + 1 ring. */
  egg(x: number, y: number, z: number): void;
  /** Set telur lengkap (x2): ring emas besar + 16 bintang/serpih. */
  setBurst(x: number, y: number, z: number): void;
  /** Satu telapak napak. */
  footstep(x: number, ground: Ground): void;
  /** Cipratan air/lumpur/rawa: crown splash `drops` tetes + `foam` puff busa (jumlah dari splashFor). */
  splash(x: number, y: number, z: number, ground: Ground | 'river', drops: number, foam: number): void;
  /** Mendarat abis lompat. */
  land(x: number, ground: Ground): void;
  /** Jejak dash / guling (dipanggil berkala). */
  trail(x: number, y: number, ground: Ground): void;
  /** Lewat jembatan: riak + tetesan di air kiri-kanan jembatan. */
  bridge(x: number): void;
  setTheme(theme: Theme): void;
  setLimit(n: number): void;
  update(dt: number, worldSpeed: number): void;
  clear(): void;
  readonly mesh: THREE.Mesh;
  readonly pool: ParticlePool;
}

export function createVfx(scene: THREE.Scene, theme: Theme): Vfx {
  const pool = new ParticlePool(VFX_CAP);
  const geo = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geo.index = quad.index;
  geo.setAttribute('position', quad.getAttribute('position'));
  const attr = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(VFX_CAP * n), n).setUsage(THREE.DynamicDrawUsage);
  const iPos = attr(3);
  const iSize = attr(1);
  const iColor = attr(3);
  const iAlpha = attr(1);
  const iShape = attr(1);
  const iRot = attr(1);
  geo.setAttribute('iPos', iPos);
  geo.setAttribute('iSize', iSize);
  geo.setAttribute('iColor', iColor);
  geo.setAttribute('iAlpha', iAlpha);
  geo.setAttribute('iShape', iShape);
  geo.setAttribute('iRot', iRot);
  geo.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...litSpriteUniforms() },
    // look toon tetap flat; real/lite: puff debu kena matahari per wave.
    defines: getLook() === 'toon' ? {} : { LIT: '' },
    fog: true,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  scene.add(mesh);

  let themeId: ThemeId = theme.id;
  const rnd = (a: number, b: number) => a + Math.random() * (b - a);
  const spawn = (p: Spawn) => pool.spawn(p);
  const toon = () => getLook() === 'toon';
  const tmp = new THREE.Color();

  const puff = (x: number, y: number, z: number, color: number, size: number, o: Partial<Spawn> = {}) =>
    spawn({ x, y, z, life: 0.55, size: size * 0.4, size1: size, color, alpha: 0.5, drag: 2.5, rot: rnd(0, 6.28), ...o });

  const drops = (n: number, x: number, z: number, color: number, power = 1) => {
    for (let i = 0; i < n; i++) {
      // keluar ke samping kaki, biar nggak ketutup badan dino dari kamera belakang
      const side = i % 2 ? 1 : -1;
      spawn({
        x: x + side * rnd(0.35, 0.7),
        y: 0.12,
        z: z + rnd(-0.15, 0.3),
        vx: side * rnd(0.6, 2.2) * power,
        vy: rnd(2.8, 4.6) * power,
        vz: rnd(0.2, 1.4),
        life: 0.6,
        size: rnd(0.14, 0.22),
        color,
        alpha: 0.85,
        gravity: 14,
        shape: SHAPE.drop,
        floor: true,
      });
    }
  };

  const ripple = (x: number, z: number, color: number, big = 1) =>
    spawn({ x, y: 0.03, z, life: 0.7, size: 0.3 * big, size1: 1.4 * big, color, alpha: 0.7, shape: SHAPE.ring });

  const wet = (g: Ground) => (g === 'mud' ? MUD_DROP : g === 'swamp' ? SWAMP_DROP : null);

  return {
    mesh,
    pool,
    burst(x, y, z, count, puffs = 3) {
      if (toon()) {
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          spawn({ x, y: y + 0.6, z, vx: Math.cos(a) * 3, vy: 3 + Math.sin(a) * 2.5, vz: -Math.abs(Math.sin(a)) * 1.5, life: 0.5, size: 0.45, size1: 0.3, color: STARS[i % STARS.length], gravity: 9, shape: SHAPE.star, rot: a });
        }
      } else {
        const n = count ?? 6 + Math.floor(Math.random() * 5);
        for (let i = 0; i < n; i++) {
          const a = rnd(0, Math.PI * 2);
          spawn({ x: x + rnd(-0.3, 0.3), y: y + rnd(0.3, 0.9), z, vx: Math.cos(a) * rnd(1.5, 3.2), vy: rnd(3, 5.5), vz: -Math.abs(Math.sin(a)) * rnd(0.5, 2), life: 0.75, size: rnd(0.2, 0.34), color: ROCK[themeId], gravity: 14, shape: SHAPE.shard, rot: a, spin: rnd(-9, 9), floor: true });
        }
      }
      for (let i = 0; i < puffs; i++) {
        const o = i - (puffs - 1) / 2;
        puff(x + o * 0.4, y + 0.35, z, DUST[themeId], 0.9, { vx: o * 0.8, vy: 0.6, life: 0.6 });
      }
    },
    egg(x, y, z) {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        spawn({ x, y, z, vx: Math.cos(a) * 1.6, vy: 1.8 + Math.sin(a) * 0.8, vz: Math.sin(a) * 0.6, life: 0.45, size: 0.16, size1: 0.05, color: GOLD, gravity: 4, shape: toon() ? SHAPE.star : SHAPE.shard, rot: a, spin: rnd(-8, 8) });
      }
      spawn({ x, y, z, life: 0.35, size: 0.2, size1: 0.9, color: GOLD, alpha: 0.8, shape: SHAPE.ring });
    },
    setBurst(x, y, z) {
      spawn({ x, y: 0.05, z, life: 0.6, size: 0.6, size1: 3, color: GOLD, alpha: 0.9, shape: SHAPE.ring });
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        spawn({ x, y, z, vx: Math.cos(a) * 3.2, vy: 2.5 + (i % 2) * 1.5, vz: Math.sin(a) * 3.2, life: 0.7, size: 0.3, size1: 0.1, color: GOLD, gravity: 6, shape: toon() ? SHAPE.star : SHAPE.shard, rot: a, spin: rnd(-6, 6) });
      }
    },
    footstep(x, ground) {
      const w = wet(ground);
      const fx = x + rnd(-0.3, 0.3);
      if (w) {
        drops(5, fx, 0.25, w, 0.9);
        ripple(fx, 0.3, w === MUD_DROP ? 0x9a7656 : 0x8fae7a, 0.8);
        return;
      }
      const c = ground === 'bridge' ? PLANK : DUST[themeId];
      puff(fx, 0.1, rnd(0.15, 0.45), c, ground === 'bridge' ? 0.5 : 0.8, { vy: 0.6, vz: 0.6, alpha: ground === 'bridge' ? 0.35 : 0.55, life: 0.55 });
    },
    splash(x, y, z, ground, n, foam) {
      const c = ground === 'mud' ? MUD_DROP : ground === 'swamp' ? SWAMP_DROP : WATER;
      // crown splash: radial ke atas 2–4 u/dtk (art book §7)
      for (let i = 0; i < n; i++) {
        const a = (i / Math.max(1, n)) * Math.PI * 2 + rnd(-0.3, 0.3);
        const v = rnd(0.8, 1.6);
        spawn({ x: x + Math.cos(a) * 0.2, y: y + 0.08, z: z + Math.sin(a) * 0.2, vx: Math.cos(a) * v, vy: rnd(2, 4), vz: Math.sin(a) * v, life: 0.55, size: rnd(0.12, 0.2), color: c, alpha: 0.85, gravity: 14, shape: SHAPE.drop, floor: true });
      }
      const fc = ground === 'swamp' ? 0xb9c08a : 0xf2f6f2;
      for (let i = 0; i < foam; i++) puff(x + rnd(-0.3, 0.3), y + 0.05, z + rnd(-0.3, 0.3), fc, 0.6, { vy: 0.2, alpha: 0.6, life: 0.5 });
    },
    land(x, ground) {
      const w = wet(ground);
      if (w) {
        drops(9, x, 0.1, w, 1.25);
        ripple(x, 0.1, w === MUD_DROP ? 0x9a7656 : 0x8fae7a, 1.3);
        ripple(x, 0.1, w === MUD_DROP ? 0x9a7656 : 0x8fae7a, 0.8);
        return;
      }
      const c = ground === 'bridge' ? PLANK : DUST[themeId];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        spawn({ x: x + Math.cos(a) * 0.35, y: 0.1, z: Math.sin(a) * 0.35, vx: Math.cos(a) * 2.2, vy: 0.25, vz: Math.sin(a) * 2.2, life: 0.6, size: 0.3, size1: 0.9, color: c, alpha: 0.55, drag: 4, rot: a });
      }
    },
    trail(x, y, ground) {
      const w = wet(ground);
      if (w) drops(2, x, 0.5, w, 0.9);
      else puff(x + rnd(-0.3, 0.3), y + 0.15, rnd(0.5, 0.8), ground === 'bridge' ? PLANK : DUST[themeId], 0.85, { vy: 0.5, vz: 1.2 });
    },
    bridge(x) {
      for (const side of [-1, 1]) {
        const sx = side * rnd(BRIDGE_EDGE, BRIDGE_EDGE + 0.6);
        ripple(sx, rnd(-1, 0.5), 0xd8f0ff, 0.9);
        drops(2, sx, rnd(-1, 0), WATER, 0.8);
      }
      void x;
    },
    setTheme(t) {
      themeId = t.id;
      pool.clear();
    },
    setLimit(n) {
      pool.limit = Math.max(8, Math.min(VFX_CAP, n));
    },
    update(dt, worldSpeed) {
      pool.step(dt, worldSpeed);
      const c = tmp;
      let n = 0;
      for (let i = 0; i < pool.cap; i++) {
        if (pool.life[i] <= 0) continue;
        iPos.setXYZ(n, pool.x[i], pool.y[i], pool.z[i]);
        iSize.setX(n, pool.size(i));
        c.setHex(pool.color[i]);
        iColor.setXYZ(n, c.r, c.g, c.b);
        iAlpha.setX(n, pool.alpha(i));
        iShape.setX(n, pool.shape[i]);
        iRot.setX(n, pool.rot[i]);
        n++;
      }
      geo.instanceCount = n;
      mesh.visible = n > 0;
      if (n > 0) for (const a of [iPos, iSize, iColor, iAlpha, iShape, iRot]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, n * a.itemSize);
        a.needsUpdate = true;
      }
    },
    clear() {
      pool.clear();
      geo.instanceCount = 0;
      mesh.visible = false;
    },
  };
}
