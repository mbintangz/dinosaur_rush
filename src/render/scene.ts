import * as THREE from 'three';
import type { DinoId } from '../logic/dinos';
import { createDino, createGltfDino, surfacify, DINO_SKIN, type DinoView } from './dino';
import { getAsset } from './assets';
import { dinoFile, obstacleFile, OBSTACLE_KINDS } from './assetContract';
import type { Skins } from './obstacles';
import { surface } from './materials';
import type { Theme } from './themes';

/** Helper scene bareng: dino, skin rintangan, bayangan blob, gerbang finish. */

/** Dino dari aset glTF kalau ada & valid, kalau nggak model kode. */
export function makeDino(id: DinoId): DinoView {
  const a = getAsset(dinoFile(id));
  return a ? createGltfDino(a, DINO_SKIN[id]) : createDino(id);
}

/** Skin rintangan: glTF obs_<tema>_<jenis> kalau ada, kalau nggak builder kode tema itu. */
export function skinsFor(theme: Theme): Skins {
  const out = { ...theme.skins };
  for (const kind of OBSTACLE_KINDS) {
    const a = getAsset(obstacleFile(theme.id, kind));
    if (a)
      out[kind] = () => {
        const c = a.clone(true);
        surfacify(c, { pattern: 'stone', amp: 0.3, scale: 1.2 });
        return c;
      };
  }
  return out;
}

/** Bayangan bulat lembut (alpha radial), 64 px. */
export function blobTexture(): THREE.DataTexture {
  const n = 64;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const dx = (x + 0.5) / n - 0.5;
      const dy = (y + 0.5) / n - 0.5;
      const r = Math.min(1, Math.hypot(dx, dy) * 2);
      const a = Math.pow(1 - r, 1.6);
      data.set([255, 255, 255, Math.round(a * 255)], (y * n + x) * 4);
    }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export function buildFinish(width: number): THREE.Object3D {
  const g = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 16;
  const ctx = c.getContext('2d')!;
  for (let x = 0; x < 16; x++)
    for (let y = 0; y < 2; y++) {
      ctx.fillStyle = (x + y) % 2 ? '#222' : '#fff';
      ctx.fillRect(x * 8, y * 8, 8, 8);
    }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  const banner = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, 0.7, 0.15), new THREE.MeshBasicMaterial({ map: tex }));
  banner.position.y = 3.3;
  g.add(banner);
  const line = new THREE.Mesh(new THREE.PlaneGeometry(width, 0.8), new THREE.MeshBasicMaterial({ map: tex }));
  line.rotation.x = -Math.PI / 2;
  line.position.y = 0.02;
  g.add(line);
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 3.6, 8), surface(0xff7043));
    post.position.set(((width + 0.6) / 2) * side, 1.8, 0);
    g.add(post);
  }
  return g;
}
