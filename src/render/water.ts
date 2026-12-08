import * as THREE from 'three';
import type { Tier } from '../logic/progress';
import { noiseTexture } from './materials';

// Air stylized (art book v0.3 §2 + §7): gradient kedalaman + busa tepi + fresnel ke langit
// + highlight matahari palsu + riak saat diinjak. Tanpa refraksi / render target (murah buat Poco F5).
// Riak = ring buffer uniform di koordinat DUNIA (x,z), jadi cocok buat mode bebas. 0 draw call tambahan.

/** Umur riak (dtk) dan kecepatan cincin melebar (u/dtk). */
export const RIPPLE_LIFE = 1.2;
export const RIPPLE_SPEED = 1.2;

export interface Ripple {
  x: number;
  z: number;
  /** Waktu lahir (detik game). */
  t: number;
  /** 0 = slot kosong; Bronto ~1.4, landing ~2. */
  strength: number;
}

const SLOTS: Record<Tier, number> = { high: 16, mid: 12, low: 0 };
export const rippleSlots = (tier: Tier): number => SLOTS[tier];

export const createRipples = (n: number): Ripple[] => Array.from({ length: n }, () => ({ x: 0, z: 0, t: 0, strength: 0 }));

/** Masuk slot kosong, kalau penuh timpa yang paling tua. Pure. */
export function addRipple(buf: Ripple[], x: number, z: number, t: number, strength: number): Ripple[] {
  if (!buf.length) return buf;
  const out = buf.map((r) => ({ ...r }));
  let i = out.findIndex((r) => r.strength <= 0);
  if (i < 0) i = out.reduce((best, r, j) => (r.t < out[best].t ? j : best), 0);
  out[i] = { x, z, t, strength };
  return out;
}

/** Sama persis dengan rumus di shader (buat tes + debug). */
export function rippleState(age: number): { radius: number; fade: number } {
  if (age < 0 || age > RIPPLE_LIFE) return { radius: 0, fade: 0 };
  const k = age / RIPPLE_LIFE;
  return { radius: age * RIPPLE_SPEED, fade: (1 - k) * (1 - k) };
}

export interface WaterOpts {
  tier: Tier;
  /** Warna dangkal (tepi) dan dalam (tengah). Default sungai stage 1. */
  shallow?: THREE.ColorRepresentation;
  deep?: THREE.ColorRepresentation;
  foam?: THREE.ColorRepresentation;
  sky?: THREE.ColorRepresentation;
  /** Kuat highlight matahari, default 0.9 (lumpur/rawa 0.45). */
  spec?: number;
  /** Ukuran plane [lebar, dalam] (u): busa + dangkal dihitung dari jarak dunia ke tepi terdekat. */
  size?: [number, number];
  /** Kuat busa 0..1, default 1 (lumpur/rawa 0.6). */
  foamStrength?: number;
}

const VERT = /* glsl */ `
#include <fog_pars_vertex>
varying vec3 vWorld;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const FRAG = /* glsl */ `
#include <fog_pars_fragment>
uniform sampler2D uNoise;
uniform vec3 uShallow;
uniform vec3 uDeep;
uniform vec3 uFoam;
uniform vec3 uSky;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSpec;
uniform vec2 uSize;
uniform float uFoamK;
uniform float uTime;
#if RIPPLES > 0
uniform vec4 uRipples[RIPPLES];
#endif
varying vec3 vWorld;
varying vec2 vUv;
void main() {
  // uv.x = melintang strip: 0/1 = tepi (dangkal + busa), 0.5 = tengah (dalam).
  vec2 dEdge = min(vUv, 1.0 - vUv) * uSize;
  float dmin = min(dEdge.x, dEdge.y);
  float edge = 1.0 - smoothstep(0.0, 1.4, dmin);
  float depthK = smoothstep(0.0, 3.5, dmin); // 0 tepi, 1 tengah
  vec2 p = vWorld.xz;
  vec4 n1 = texture2D(uNoise, p * 0.09 + vec2(uTime * 0.020, uTime * 0.013));
  vec4 n2 = texture2D(uNoise, p * 0.23 - vec2(uTime * 0.017, uTime * 0.031));
  vec4 n3 = texture2D(uNoise, p.yx * 0.11 + vec2(uTime * 0.024, -uTime * 0.018));
  // Cuma channel fbm (R): voronoi (G) bikin pola retak kayak ubin.
  vec3 nrm = normalize(vec3((n1.r - 0.5) * 0.3 + (n2.r - 0.5) * 0.15, 1.0, (n3.r - 0.5) * 0.3));
  float foam = smoothstep(0.80, 0.97, edge + (n2.r - 0.5) * 0.3 + sin(uTime * 1.3 + p.y * 0.8) * 0.03);
#if RIPPLES > 0
  for (int i = 0; i < RIPPLES; i++) {
    vec4 r = uRipples[i];
    if (r.w <= 0.0) continue;
    float age = uTime - r.z;
    if (age < 0.0 || age > ${RIPPLE_LIFE.toFixed(2)}) continue;
    float k = age / ${RIPPLE_LIFE.toFixed(2)};
    vec2 d = p - r.xy;
    float dist = length(d);
    float x = (dist - age * ${RIPPLE_SPEED.toFixed(2)}) / (0.07 + 0.05 * k);
    float ring = exp(-x * x) * (1.0 - k) * (1.0 - k) * r.w;
    nrm.xz += (d / max(dist, 1e-3)) * ring * 0.55;
    foam = max(foam, ring * 0.45 * (1.0 - k));
  }
  nrm = normalize(nrm);
#endif
  vec3 view = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - clamp(dot(nrm, view), 0.0, 1.0), 4.0);
  vec3 base = mix(uShallow, uDeep, depthK);
  base *= 0.75 + 0.25 * clamp(dot(nrm, uSunDir), 0.0, 1.0);
  vec3 col = mix(base, uSky, 0.15 + 0.55 * fres);
  float spec = pow(clamp(dot(reflect(-uSunDir, nrm), view), 0.0, 1.0), 120.0);
  col += uSunColor * spec * uSpec;
  col = mix(col, uFoam, foam * 0.85 * uFoamK);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

export type WaterMaterial = THREE.ShaderMaterial & {
  uniforms: {
    uTime: { value: number };
    uRipples: { value: THREE.Vector4[] };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uSky: { value: THREE.Color };
  };
};

export function createWaterMaterial(o: WaterOpts): WaterMaterial {
  const n = rippleSlots(o.tier);
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    defines: { RIPPLES: n },
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uNoise: { value: noiseTexture() },
      uShallow: { value: new THREE.Color(o.shallow ?? 0x5fb8b0) },
      uDeep: { value: new THREE.Color(o.deep ?? 0x1f5f78) },
      uFoam: { value: new THREE.Color(o.foam ?? 0xf2f6f2) },
      uSky: { value: new THREE.Color(o.sky ?? 0x9fd4f0) },
      uSunDir: { value: new THREE.Vector3(0.4, 0.8, -0.45).normalize() },
      uSunColor: { value: new THREE.Color(0xfff2dc) },
      uSpec: { value: o.spec ?? 0.9 },
      uFoamK: { value: o.foamStrength ?? 1 },
      uSize: { value: new THREE.Vector2(...(o.size ?? [80, 5])) },
      uTime: { value: 0 },
      uRipples: { value: Array.from({ length: Math.max(n, 1) }, () => new THREE.Vector4()) },
    },
  });
  return mat as WaterMaterial;
}

/** Panggil tiap frame: waktu game + isi buffer riak (koordinat dunia). */
export function updateWater(mat: WaterMaterial, ripples: Ripple[], time: number): void {
  mat.uniforms.uTime.value = time;
  const u = mat.uniforms.uRipples.value;
  for (let i = 0; i < u.length; i++) {
    const r = ripples[i];
    if (r) u[i].set(r.x, r.z, r.t, r.strength);
    else u[i].set(0, 0, 0, 0);
  }
}
