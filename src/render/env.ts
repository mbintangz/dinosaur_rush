import * as THREE from 'three';

// Env lighting procedural per tema (art bible bagian 3.2): langit gradient + blob matahari
// di-PMREM ke 64 px. Tanpa file HDR. Dibikin pas ganti tema (3 sekaligus, satu per wave).

export interface SkyDef {
  readonly top: number;
  readonly horizon: number;
  readonly ground: number;
  readonly sun: number;
  /** Arah ke matahari (nggak perlu normal). */
  readonly sunDir: readonly [number, number, number];
}

export const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
export const SKY_FRAG = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uGround;
uniform vec3 uSun;
uniform vec3 uSunDir;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  vec3 c = d.y > 0.0 ? mix(uHorizon, uTop, smoothstep(0.0, 0.45, d.y)) : mix(uHorizon, uGround, pow(-d.y, 0.35));
  float s = max(dot(d, normalize(uSunDir)), 0.0);
  c += uSun * (pow(s, 2500.0) * 12.0 + pow(s, 32.0) * 0.45);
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
  const mat = new THREE.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, uniforms, side: THREE.BackSide, depthWrite: false });
  const sky = new THREE.Scene();
  sky.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), mat));
  let targets: THREE.WebGLRenderTarget[] = [];

  return {
    /** Bikin env baru (satu per SkyDef, mis. per wave); set lama di-dispose. */
    build(defs: readonly SkyDef[]): THREE.Texture[] {
      const next = defs.map((def) => {
        uniforms.uTop.value.setHex(def.top);
        uniforms.uHorizon.value.setHex(def.horizon);
        uniforms.uGround.value.setHex(def.ground);
        uniforms.uSun.value.setHex(def.sun);
        uniforms.uSunDir.value.set(...def.sunDir);
        return pmrem.fromScene(sky, 0, 0.1, 100, { size: 64 });
      });
      for (const t of targets) t.dispose();
      targets = next;
      return next.map((t) => t.texture);
    },
    dispose() {
      for (const t of targets) t.dispose();
      targets = [];
      pmrem.dispose();
      mat.dispose();
    },
  };
}

/** Kubah langit gradient + piringan matahari (1 draw call, ngikut kamera). */
export function createSkyDome() {
  const uniforms = {
    uTop: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() },
    uGround: { value: new THREE.Color() },
    uSun: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, -1) },
  };
  const mat = new THREE.ShaderMaterial({ vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, uniforms, side: THREE.BackSide, depthWrite: false, fog: false });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), mat);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return {
    mesh,
    set(def: SkyDef) {
      uniforms.uTop.value.setHex(def.top);
      uniforms.uHorizon.value.setHex(def.horizon);
      uniforms.uGround.value.setHex(def.ground);
      uniforms.uSun.value.setHex(def.sun);
      uniforms.uSunDir.value.set(...def.sunDir);
    },
  };
}
