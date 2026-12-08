import * as THREE from 'three';
import { generateNoise, NOISE_SIZE } from './noise';

// Material factory "stylized realism" (art bible v0.2 bagian 3).
// - real: MeshStandardMaterial + pola procedural triplanar + countershade + rim (dino).
// - lite: MeshLambertMaterial + pola yang sama (HP lemah / tier low pas boot).
// - toon: gaya lama (MeshToonMaterial 3-step) buat A/B lewat ?look=toon.

export type Look = 'real' | 'lite' | 'toon';
export type Pattern = 'none' | 'skin' | 'scales' | 'stone' | 'bark' | 'ground';

export interface SurfaceOpts {
  /** Kekasaran PBR, default 0.8. */
  rough?: number;
  pattern?: Pattern;
  /** Kuat pola 0..1, default 0.35. */
  amp?: number;
  /** Frekuensi pola di object-space, default 1.5. */
  scale?: number;
  /** Punggung gelap -> perut terang + rim light (buat makhluk). */
  countershade?: boolean;
  /** Slot luka lecet (art book v0.3 §9), cuma buat body dino. */
  wounds?: boolean;
}

export type SurfaceMaterial = THREE.MeshStandardMaterial | THREE.MeshToonMaterial | THREE.MeshLambertMaterial;

let look: Look = 'real';
export const setLook = (l: Look) => {
  look = l;
};
export const getLook = (): Look => look;

let patterns = true;
/** false = tanpa pola noise (renderer software / CI): fragment shader jauh lebih murah. */
export const setPatterns = (on: boolean) => {
  patterns = on;
};

/** Renderer software (SwiftShader / llvmpipe di CI & emulator) nggak kuat shader per-pixel yang berat. */
export function isSoftwareRenderer(name: string | null | undefined): boolean {
  return !!name && /swiftshader|llvmpipe|softpipe|software/i.test(name);
}

/** Uniform bareng semua material makhluk (rim light ikut mood wave, PR C). */
export const mood = {
  rimColor: { value: new THREE.Color(0xffffff) },
  rimStrength: { value: 0.18 },
  /** Arah ke matahari (dunia, ternormalisasi) + warna cahaya buat partikel lit (debu, pasir, abu). */
  sunDir: { value: new THREE.Vector3(4, 10, 3).normalize() },
  sunLit: { value: new THREE.Color(0.75, 0.72, 0.66) },
  ambLit: { value: new THREE.Color(0.5, 0.52, 0.55) },
};

/** Isi warna partikel lit dari mood wave (dipanggil lighting.applyMood). Pure terhadap input. */
export function setParticleLight(sunDir: THREE.Vector3, sunColor: number, sunPower: number, fogColor: number, fill: number): void {
  mood.sunDir.value.copy(sunDir).normalize();
  mood.sunLit.value.setHex(sunColor).multiplyScalar(0.45 * sunPower);
  mood.ambLit.value.setHex(fogColor).lerp(new THREE.Color(1, 1, 1), 0.6).multiplyScalar(0.6 * fill);
}

/**
 * Partikel lit (riset VFX: debu ref 3). Normal bola palsu dari posisi di sprite (layar),
 * diffuse wrap + forward scatter pas matahari di belakang partikel (debu nyala kena cahaya dari belakang).
 * Vertex: set vSunV = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz).
 */
export const LIT_SPRITE_VERT = /* glsl */ `
uniform vec3 uSunDir;
varying vec3 vSunV;
`;
export const LIT_SPRITE_FRAG = /* glsl */ `
uniform vec3 uSunLit;
uniform vec3 uAmbLit;
varying vec3 vSunV;
vec3 litSprite(vec3 col, vec2 p) {
  float r2 = clamp(dot(p, p), 0.0, 1.0);
  vec3 n = vec3(p, sqrt(1.0 - r2));
  float diff = clamp(dot(n, vSunV) * 0.6 + 0.4, 0.0, 1.0);
  float back = pow(clamp(-vSunV.z, 0.0, 1.0), 2.0) * (1.0 - r2);
  return col * (uAmbLit + uSunLit * (diff * 1.6 + back * 1.2));
}
`;
export const litSpriteUniforms = () => ({ uSunDir: mood.sunDir, uSunLit: mood.sunLit, uAmbLit: mood.ambLit });

let gradient: THREE.DataTexture | null = null;
function toonGradient(): THREE.DataTexture {
  if (!gradient) {
    gradient = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat);
    gradient.minFilter = THREE.NearestFilter;
    gradient.magFilter = THREE.NearestFilter;
    gradient.needsUpdate = true;
  }
  return gradient;
}

let noiseTex: THREE.DataTexture | null = null;
/** Dibikin sekali per sesi (~10 ms), dipakai semua material. */
export function noiseTexture(): THREE.DataTexture {
  if (!noiseTex) {
    noiseTex = new THREE.DataTexture(generateNoise(NOISE_SIZE, 7), NOISE_SIZE, NOISE_SIZE, THREE.RGBAFormat);
    noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
    noiseTex.magFilter = THREE.LinearFilter;
    noiseTex.minFilter = THREE.LinearMipmapLinearFilter;
    noiseTex.generateMipmaps = true;
    noiseTex.colorSpace = THREE.NoColorSpace;
    noiseTex.needsUpdate = true;
  }
  return noiseTex;
}

/** Bobot channel noise (R fbm, G voronoi, B serat, A grain) per pola. */
const MASK: Record<Exclude<Pattern, 'none'>, [number, number, number, number]> = {
  skin: [0.75, 0.15, 0, 0.1],
  scales: [0.3, 0.7, 0, 0],
  stone: [0.55, 0.35, 0, 0.1],
  bark: [0.25, 0, 0.75, 0],
  ground: [0.7, 0.1, 0, 0.2],
};

/** Maks luka aktif per material (uniform array, 0 draw call tambahan). */
export const WOUND_SLOTS = 4;
export interface Wound {
  x: number;
  y: number;
  z: number;
  /** Radius penuh di object-space; 0 = slot kosong. */
  r: number;
  /** Waktu kena (detik game), buat animasi mekar + pilih slot tertua. */
  t: number;
}

export const clearWounds = (): Wound[] => Array.from({ length: WOUND_SLOTS }, () => ({ x: 0, y: 0, z: 0, r: 0, t: 0 }));

/** Luka baru masuk slot kosong, kalau penuh timpa yang paling tua. Pure. */
export function addWound(slots: Wound[], p: { x: number; y: number; z: number }, r: number, t: number): Wound[] {
  const out = slots.map((w) => ({ ...w }));
  let i = out.findIndex((w) => w.r <= 0);
  if (i < 0) i = out.reduce((best, w, j) => (w.t < out[best].t ? j : best), 0);
  out[i] = { x: p.x, y: p.y, z: p.z, r, t };
  return out;
}

/** Mekar 0..1 dalam 0.3 dtk (ease-out). */
export function woundGrow(age: number): number {
  const k = Math.min(Math.max(age / 0.3, 0), 1);
  return 1 - (1 - k) * (1 - k);
}

/** Tulis slot luka ke uniform material; `now` = waktu game sekarang. */
export function setWounds(mat: THREE.Material, slots: Wound[], now: number): void {
  const u = mat.userData.surf as { uWounds: { value: THREE.Vector4[] } } | undefined;
  if (!u) return;
  slots.forEach((w, i) => {
    const v = u.uWounds.value[i];
    if (v) v.set(w.x, w.y, w.z, w.r > 0 ? w.r * woundGrow(now - w.t) : 0);
  });
}

const VERT_HEAD = /* glsl */ `
varying vec3 vSurfPos;
varying vec3 vSurfNrm;
`;
const VERT_BODY = /* glsl */ `
#include <begin_vertex>
vSurfPos = position;
vSurfNrm = objectNormal;
#ifdef USE_INSTANCING
vSurfPos += instanceMatrix[3].xyz;
#endif
`;
const FRAG_HEAD = /* glsl */ `
varying vec3 vSurfPos;
varying vec3 vSurfNrm;
uniform sampler2D uSurfNoise;
uniform vec4 uSurfMask;
uniform float uSurfAmp;
uniform float uSurfScale;
uniform vec3 uSurfOffset;
uniform vec3 uRimColor;
uniform float uRimStrength;
float surfPat;
float surfWound;
#ifdef SURF_WOUND
uniform vec4 uWounds[${WOUND_SLOTS}];
#endif
`;
const FRAG_COLOR = /* glsl */ `
#include <color_fragment>
surfPat = 0.5;
#ifdef SURF_PATTERN
{
  highp vec3 bw = pow(abs(normalize(vSurfNrm)), vec3(4.0));
  bw /= (bw.x + bw.y + bw.z + 1e-4);
  highp vec3 sp = (vSurfPos + uSurfOffset) * uSurfScale;
  vec4 nn = texture2D(uSurfNoise, sp.yz) * bw.x + texture2D(uSurfNoise, sp.xz) * bw.y + texture2D(uSurfNoise, sp.xy) * bw.z;
  surfPat = dot(nn, uSurfMask);
  diffuseColor.rgb *= mix(1.0 - uSurfAmp, 1.0 + uSurfAmp * 0.6, surfPat);
}
#endif
#ifdef SURF_COUNTER
diffuseColor.rgb *= mix(1.16, 0.86, smoothstep(-0.7, 0.9, normalize(vSurfNrm).y));
#endif
surfWound = 0.0;
#ifdef SURF_WOUND
{
  // Lecet = sisik terkikis (lebih pucat + kasar) + 3-4 goresan sejajar merah-coklat. Sengaja bukan gore.
  float area = 0.0;
  float scratch = 0.0;
  for (int i = 0; i < ${WOUND_SLOTS}; i++) {
    vec4 w = uWounds[i];
    if (w.w <= 0.0) continue;
    vec3 d = vSurfPos - w.xyz;
    float k = 1.0 - smoothstep(0.45, 1.0, length(d) / w.w);
    if (k <= 0.0) continue;
    area = max(area, k);
    // Arah gores beda per luka (dari posisi), garis dipatah-patah noise biar nggak kayak stiker.
    float ang = fract(dot(w.xyz, vec3(12.9898, 78.233, 37.719))) * 3.1416;
    vec3 dir = normalize(vec3(cos(ang), 0.45, sin(ang)));
    float brk = texture2D(uSurfNoise, (vSurfPos.xz + vSurfPos.y) * 4.0).r;
    float s = fract(dot(d, dir) * 3.2 / w.w + brk * 0.35);
    float line = 1.0 - smoothstep(0.04, 0.14, abs(s - 0.5));
    scratch = max(scratch, line * smoothstep(0.25, 0.75, k) * smoothstep(0.35, 0.6, brk + 0.2));
  }
  if (area > 0.0) {
    float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lum) * vec3(1.15, 1.02, 0.95), area * 0.45);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.08, 0.06), scratch * 0.9);
    surfWound = area;
  }
}
#endif
`;
const FRAG_ROUGH = /* glsl */ `
#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor * (1.15 - surfPat * 0.3) + surfWound * 0.25, 0.04, 1.0);
`;
const FRAG_EMISSIVE = /* glsl */ `
#include <emissivemap_fragment>
#ifdef SURF_COUNTER
{
  float rimF = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
  totalEmissiveRadiance += uRimColor * (rimF * rimF * rimF) * uRimStrength;
}
#endif
`;

function inject(mat: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial, o: SurfaceOpts): void {
  const pattern = o.pattern ?? 'none';
  const defines: Record<string, string> = {};
  if (pattern !== 'none' && patterns) defines.SURF_PATTERN = '';
  if (o.countershade) defines.SURF_COUNTER = '';
  if (o.wounds) defines.SURF_WOUND = '';
  if (!Object.keys(defines).length) return;
  mat.defines = { ...(mat.defines ?? {}), ...defines };
  const mask = pattern === 'none' ? [0, 0, 0, 0] : MASK[pattern];
  const uniforms = {
    uSurfNoise: { value: noiseTexture() },
    uSurfMask: { value: new THREE.Vector4(...mask) },
    uSurfAmp: { value: o.amp ?? 0.35 },
    uSurfScale: { value: o.scale ?? 1.5 },
    uSurfOffset: { value: new THREE.Vector3() },
    uRimColor: mood.rimColor,
    uRimStrength: mood.rimStrength,
    uWounds: { value: Array.from({ length: WOUND_SLOTS }, () => new THREE.Vector4()) },
  };
  mat.userData.surf = uniforms;
  const standard = (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial === true;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = VERT_HEAD + shader.vertexShader.replace('#include <begin_vertex>', VERT_BODY);
    let f = FRAG_HEAD + shader.fragmentShader.replace('#include <color_fragment>', FRAG_COLOR);
    if (standard) f = f.replace('#include <roughnessmap_fragment>', FRAG_ROUGH);
    shader.fragmentShader = f.replace('#include <emissivemap_fragment>', FRAG_EMISSIVE);
  };
  // Semua surface pakai onBeforeCompile yang sama; varian dibedain lewat defines (masuk cache key three).
  mat.customProgramCacheKey = () => `dr-surface-${standard ? 's' : 'l'}`;
}

/** Default buat rintangan + dekor: pola batu halus. PR C ganti per bahan. */
export const WORLD: SurfaceOpts = { pattern: 'stone', amp: 0.22 };

/** surface() + tekstur warna (jalur, jembatan). */
export function surfaceMap(map: THREE.Texture, opts: SurfaceOpts = {}): SurfaceMaterial {
  const m = surface(0xffffff, opts);
  m.map = map;
  return m;
}

export function surface(color: THREE.ColorRepresentation, opts: SurfaceOpts = {}): SurfaceMaterial {
  if (look === 'toon') return new THREE.MeshToonMaterial({ color, gradientMap: toonGradient() });
  if (look === 'lite') {
    const m = new THREE.MeshLambertMaterial({ color });
    inject(m, opts);
    return m;
  }
  const m = new THREE.MeshStandardMaterial({ color, roughness: opts.rough ?? 0.8, metalness: 0 });
  inject(m, opts);
  return m;
}

/** Geser pola (object-space) biar tanah statis kerasa jalan. Dibungkus per periode tekstur biar presisi aman. */
export function setSurfaceOffset(mat: THREE.Material, x: number, y: number, z: number): void {
  const u = mat.userData.surf as { uSurfOffset: { value: THREE.Vector3 }; uSurfScale: { value: number } } | undefined;
  if (!u) return;
  const period = 1 / u.uSurfScale.value;
  const w = (v: number) => v - Math.floor(v / period) * period;
  u.uSurfOffset.value.set(w(x), w(y), w(z));
}

