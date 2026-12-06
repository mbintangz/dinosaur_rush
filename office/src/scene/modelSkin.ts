import * as THREE from 'three';
import type { Activity } from '../data/idle';
import { fitScale, pickClip, safeModelUrl, type ModelPose } from '../data/model';

/**
 * Avatar dari model .glb pengguna (disimpan lokal). Model diskala ke tinggi 2.3, alas di lantai, tengah di 0.
 * Ikut rotasi agent (bukan billboard). Animasi: clip yang namanya cocok sama pose (walk/wave/idle…),
 * kalau model nggak punya clip → gerak naik-turun/miring sederhana.
 * URL eksternal di dalam model diblokir (nggak ada request keluar).
 */
export async function loadModel(data: ArrayBuffer): Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }> {
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  const manager = new THREE.LoadingManager();
  manager.setURLModifier(safeModelUrl);
  const loader = new GLTFLoader(manager);
  return new Promise((ok, bad) => loader.parse(data, '', (g) => ok({ scene: g.scene, animations: g.animations }), bad));
}

export function createModelSkin(model: { scene: THREE.Group; animations: THREE.AnimationClip[] }) {
  const group = new THREE.Group();
  const pivot = new THREE.Group();
  group.add(pivot);
  const root = model.scene;
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const k = fitScale(size);
  const center = box.getCenter(new THREE.Vector3());
  root.scale.multiplyScalar(k);
  root.position.set(-center.x * k, -box.min.y * k, -center.z * k);
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.userData.cast = true;
      m.frustumCulled = false; // skinned mesh bounding box sering salah
    }
  });
  pivot.add(root);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.45, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  const mixer = model.animations.length ? new THREE.AnimationMixer(root) : null;
  const names = model.animations.map((c) => c.name);
  let current = -1;
  let lastT: number | null = null;

  return {
    group,
    animated: !!mixer,
    setPose(p: ModelPose, t: number, act: Activity | null = null) {
      const dt = lastT === null ? 0 : Math.min(0.1, Math.max(0, t - lastT));
      lastT = t;
      pivot.position.y = 0;
      pivot.rotation.set(0, 0, 0);
      if (mixer) {
        const i = pickClip(names, p);
        if (i !== current) {
          const next = mixer.clipAction(model.animations[i]).reset().play();
          if (current >= 0) next.crossFadeFrom(mixer.clipAction(model.animations[current]), 0.25, false);
          current = i;
        }
        mixer.update(dt);
        return;
      }
      // tanpa animasi: gerak sederhana biar tetap hidup
      switch (p) {
        case 'walk':
          pivot.position.y = Math.abs(Math.sin(t * 9)) * 0.08;
          pivot.rotation.z = Math.sin(t * 9) * 0.06;
          break;
        case 'wave':
          pivot.position.y = Math.abs(Math.sin(t * 8)) * 0.12;
          pivot.rotation.z = Math.sin(t * 6) * 0.1;
          break;
        case 'kerja':
          pivot.position.y = Math.abs(Math.sin(t * 10)) * 0.02;
          break;
        case 'nunggu':
          pivot.position.y = Math.abs(Math.sin(t * 4)) * 0.1;
          break;
        default:
          pivot.rotation.z = Math.sin(t * (act === 'tidur' ? 1.2 : 1.5)) * 0.04;
      }
    },
    dispose() {
      mixer?.stopAllAction();
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.geometry.dispose();
        for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
          for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
          mat.dispose();
        }
      });
      shadow.geometry.dispose();
      (shadow.material as THREE.Material).dispose();
    },
  };
}

export type ModelSkin = ReturnType<typeof createModelSkin>;
