import * as THREE from 'three';
import { CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import type { AgentPlan } from '../data/idle';
import { ROLES, type CiState, type OfficeView, type RoleId } from '../data/types';
import { createAgents, type Agents } from './agents';
import { createAmbient } from './ambient';
import { createInteract } from './interact';
import { createLighting } from './lighting';
import { createQuality, type Tier } from './quality';
import { buildStudio } from './studio';

export type Theme = 'day' | 'night';

export interface Office {
  readonly agents: Agents;
  setView(v: OfficeView): void;
  setPlans(p: Record<RoleId, AgentPlan>): void;
  setTheme(t: Theme, blendSec?: number): void;
  onTap(cb: (role: RoleId) => void): void;
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.OrthographicCamera;
  readonly tier: () => Tier;
  dispose(): void;
}

export function createOffice(container: HTMLElement, canvas: HTMLCanvasElement, opts: { quality?: string | null; stats?: HTMLElement | null; avatar?: string | null } = {}): Office {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const labels = new CSS2DRenderer();
  labels.domElement.className = 'labels';
  container.append(labels.domElement);

  const scene = new THREE.Scene();
  const studio = buildStudio(scene);
  const lighting = createLighting(scene, renderer, studio);
  const agents = createAgents(scene, { art: opts.avatar !== '3d' });
  const ambient = createAmbient(scene, studio);
  let ci: CiState = 'unknown';
  let ulqState = agents.list.ulqiorra.state;

  // kamera isometrik (ortho), pan & zoom
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  const target = new THREE.Vector3(0, 0.8, 0);
  const ISO_DIR = new THREE.Vector3(1, 0.95, 1).normalize();
  let zoom = 1;
  let userZoomed = false;
  const placeCamera = () => {
    camera.position.copy(target).addScaledVector(ISO_DIR, 50);
    camera.lookAt(target);
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
  };
  const resize = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    labels.setSize(w, h);
    const aspect = w / h;
    // ruangan 22×15 lebar iso ≈ 27 unit
    const viewH = Math.max(16.5, 27.5 / aspect);
    camera.left = (-viewH * aspect) / 2;
    camera.right = (viewH * aspect) / 2;
    camera.top = viewH / 2;
    camera.bottom = -viewH / 2;
    if (!userZoomed) zoom = w < 700 ? 1.9 : 1;
    placeCamera();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  const el = labels.domElement;
  el.style.touchAction = 'none';
  const right = new THREE.Vector3(1, 0, -1).normalize();
  const fwd = new THREE.Vector3(-1, 0, -1).normalize();
  const pan = (dx: number, dy: number) => {
    const unitsPerPx = (camera.top - camera.bottom) / zoom / container.clientHeight;
    target.addScaledVector(right, -dx * unitsPerPx);
    target.addScaledVector(fwd, dy * unitsPerPx * 1.6);
    target.x = THREE.MathUtils.clamp(target.x, -10, 10);
    target.z = THREE.MathUtils.clamp(target.z, -7, 7);
    placeCamera();
  };
  const setZoom = (z: number) => {
    userZoomed = true;
    zoom = THREE.MathUtils.clamp(z, 0.8, 3);
    placeCamera();
  };
  const interact = createInteract(el, camera, agents, { pan, zoom: () => zoom, setZoom });

  const quality = createQuality(renderer, lighting, ambient, opts.quality ?? null);

  let running = true;
  let last = performance.now();
  let t = 0;
  let statT = 0;
  const loop = () => {
    if (!running) return;
    const nowMs = performance.now();
    const dt = Math.min((nowMs - last) / 1000, 0.1);
    last = nowMs;
    t += dt;
    agents.update(dt, t, Date.now());
    ambient.update(dt, t, { ulq: ulqState, ciFailed: ci === 'failure' });
    lighting.update(dt);
    renderer.render(scene, camera);
    labels.render(scene, camera);
    interact.clampBubbles(container);
    quality.sample(dt);
    statT += dt;
    if (opts.stats && !(window as unknown as { drOffice?: unknown }).drOffice) (window as unknown as { drOffice?: unknown }).drOffice = { scene, renderer, camera };
    if (opts.stats && statT > 0.5) {
      statT = 0;
      const info = renderer.info.render;
      opts.stats.textContent = `${Math.round(1 / Math.max(dt, 1e-3))} fps · ${info.calls} draw · ${(info.triangles / 1000).toFixed(0)}k tri · ${quality.tier()}`;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  return {
    agents,
    renderer,
    scene,
    camera,
    tier: quality.tier,
    setView(v) {
      ci = v.ci;
      for (const role of ROLES) {
        const s = v.agents[role];
        agents.setStatus(role, s);
        studio.desks.setScreens(role, s.state === 'kerja' || s.state === 'review');
      }
      ulqState = v.agents.ulqiorra.state;
    },
    setPlans(p) {
      agents.setPlans(p);
    },
    setTheme(theme, blendSec = 2) {
      lighting.setTheme(theme, blendSec);
    },
    onTap(cb) {
      interact.onTap(cb);
    },
    dispose() {
      running = false;
      ro.disconnect();
      renderer.dispose();
    },
  };
}
