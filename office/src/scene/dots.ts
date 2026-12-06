import * as THREE from 'three';

/**
 * Banyak benda kecil identik (LED, layar, bohlam, uap) jadi 1 InstancedMesh = 1 draw call.
 * Warna & skala per instance; posisi/rotasi disimpan supaya skala bisa diubah tiap frame.
 */
export interface Dots {
  readonly mesh: THREE.InstancedMesh;
  add(x: number, y: number, z: number, color: number, rx?: number, ry?: number): number;
  setColor(i: number, c: number | THREE.Color): void;
  getColor(i: number, target: THREE.Color): THREE.Color;
  setPos(i: number, x: number, y: number, z: number, s?: number): void;
  setScale(i: number, s: number): void;
  readonly count: number;
}

export function createDots(parent: THREE.Object3D, geo: THREE.BufferGeometry, max: number, material?: THREE.Material): Dots {
  const mesh = new THREE.InstancedMesh(geo, material ?? new THREE.MeshBasicMaterial({ color: 0xffffff }), max);
  mesh.count = 0;
  mesh.userData.cast = false;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  parent.add(mesh);
  const pos: THREE.Vector3[] = [];
  const rot: THREE.Quaternion[] = [];
  const scl: number[] = [];
  const m = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  const write = (i: number) => {
    mesh.setMatrixAt(i, m.compose(pos[i], rot[i], v.setScalar(scl[i])));
    mesh.instanceMatrix.needsUpdate = true;
  };
  return {
    mesh,
    get count() {
      return mesh.count;
    },
    add(x, y, z, color, rx = 0, ry = 0) {
      const i = mesh.count++;
      pos[i] = new THREE.Vector3(x, y, z);
      rot[i] = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0));
      scl[i] = 1;
      write(i);
      mesh.setColorAt(i, c.setHex(color));
      mesh.instanceColor!.needsUpdate = true;
      return i;
    },
    setColor(i, col) {
      mesh.setColorAt(i, typeof col === 'number' ? c.setHex(col) : col);
      mesh.instanceColor!.needsUpdate = true;
    },
    getColor(i, target) {
      mesh.getColorAt(i, target);
      return target;
    },
    setPos(i, x, y, z, s) {
      pos[i].set(x, y, z);
      if (s !== undefined) scl[i] = s;
      write(i);
    },
    setScale(i, s) {
      scl[i] = s;
      write(i);
    },
  };
}
