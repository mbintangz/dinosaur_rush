import * as THREE from 'three';

/** Dispose geometry & material (+ map-nya) semua mesh di bawah obj. Gradient toon bersama nggak ikut. */
export function disposeObject(obj: THREE.Object3D): void {
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
    for (const mat of mats) {
      const map = (mat as THREE.MeshToonMaterial).map;
      if (map) map.dispose();
      mat.dispose();
    }
  });
}
