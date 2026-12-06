import * as THREE from 'three';
import type { DinoId } from '../logic/dinos';
import { createDino } from './dino';

/** Render potret kecil tiap dino sekali (buat kartu pilih dino), lalu renderer-nya dibuang. */
export function dinoPortraits(ids: readonly DinoId[], size = 160): Record<DinoId, string> {
  const out = {} as Record<DinoId, string>;
  let renderer: THREE.WebGLRenderer | null = null;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setSize(size, size, false);
    renderer.setPixelRatio(1);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x6a8f3a, 1.5));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(3, 6, 2);
    scene.add(sun);
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
    camera.position.set(-3.6, 2.4, -3.6);
    camera.lookAt(0, 1.0, 0);
    for (const id of ids) {
      const d = createDino(id);
      d.animate(0.2, { ducking: false, airborne: false, flash: false, blink: false, attack: 'none', attackT: 0 });
      scene.add(d.group);
      renderer.render(scene, camera);
      out[id] = renderer.domElement.toDataURL('image/png');
      scene.remove(d.group);
    }
  } catch {
    for (const id of ids) out[id] ??= '';
  } finally {
    renderer?.dispose();
    renderer?.forceContextLoss();
  }
  return out;
}
