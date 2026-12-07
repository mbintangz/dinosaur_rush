import * as THREE from 'three';

// Env lighting procedural per tema (art bible bagian 3.2): langit gradient + blob matahari
// di-PMREM ke 64 px. Tanpa file HDR. Dibikin ulang cuma pas ganti tema / mood.

export interface SkyDef {
  readonly top: number;
  readonly horizon: number;
  readonly ground: number;
  readonly sun: number;
  /** Arah ke matahari (nggak perlu normal). */
  readonly sunDir: readonly [number, number, number];
}

const VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const FRAG = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uGround;
uniform vec3 uSun;
uniform vec3 uSunDir;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  vec3 c = d.y > 0.0 ? mix(uHorizon, uTop, pow(d.y, 0.6)) : mix(uHorizon, uGround, pow(-d.y, 0.35));
  float s = max(dot(d, normalize(uSunDir)), 0.0);
  c += uSun * (pow(s, 600.0) * 30.0 + pow(s, 12.0) * 0.6);
  gl_FragColor = vec4(c, 1.0);
}`;

export function createEnv(renderer: THREE.WebGLRenderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const uniforms = {
    uTop: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() },
    uGround: { value: new THREE.Color() },
    uSun: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3() },
  };
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, side: THREE.BackSide, depthWrite: false });
  const sky = new THREE.Scene();
  sky.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), mat));
  let target: THREE.WebGLRenderTarget | null = null;

  return {
    /** Bikin env baru dari SkyDef; tekstur lama di-dispose. */
    build(def: SkyDef): THREE.Texture {
      uniforms.uTop.value.setHex(def.top);
      uniforms.uHorizon.value.setHex(def.horizon);
      uniforms.uGround.value.setHex(def.ground);
      uniforms.uSun.value.setHex(def.sun);
      uniforms.uSunDir.value.set(...def.sunDir);
      const next = pmrem.fromScene(sky, 0, 0.1, 100, { size: 64 });
      target?.dispose();
      target = next;
      return next.texture;
    },
    dispose() {
      target?.dispose();
      target = null;
      pmrem.dispose();
      mat.dispose();
    },
  };
}
