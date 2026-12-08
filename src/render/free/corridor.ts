import * as THREE from 'three';
import { FREE } from '../../logic/free/config';
import type { RallyMap } from '../../logic/free/map';
import { surfaceMap } from '../materials';
import type { Theme } from '../themes';

const SAMPLE = 2;
const PERIOD = 4;
const BERM = 1.0;
const BERM_H = 0.3;

/**
 * Warna melintang jalur (Byakuya, S15): bukan pita melintang lagi (dari kamera atas keliatan kayak anak tangga),
 * tapi gradasi halus: pinggir lebih gelap + 2 alur bekas injakan memanjang searah lari. Variasi sepanjang jalur
 * datang dari pola 'ground' (noise), bukan dari tekstur ini.
 */
function bandTexture(t: Theme['track']): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 4;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 64, 0);
  grad.addColorStop(0, t.b);
  grad.addColorStop(0.12, t.a);
  grad.addColorStop(0.3, t.b);
  grad.addColorStop(0.42, t.a);
  grad.addColorStop(0.58, t.a);
  grad.addColorStop(0.7, t.b);
  grad.addColorStop(0.88, t.a);
  grad.addColorStop(1, t.b);
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 4);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Pita jalur di sepanjang centerline (sampel tiap 2 u) + tanggul rendah di kiri/kanan.
 * Koordinat render: x = x dunia, z = −z dunia. Geser mesh.position.z = z pemain buat frame relatif.
 */
export function buildCorridor(map: RallyMap, theme: Theme, flat = false): THREE.Mesh {
  const half = FREE.halfWidth;
  // profil melintang: luar kiri → tanggul → tepi jalur → ... (x offset, y, warna)
  const prof: [number, number, number][] = [
    [-half - BERM * 2, -0.03, 0.62],
    [-half - BERM, BERM_H, 0.78],
    [-half, 0, 0.9],
    [half, 0, 0.9],
    [half + BERM, BERM_H, 0.78],
    [half + BERM * 2, -0.03, 0.62],
  ];
  const z0 = -30;
  const z1 = map.length + 60;
  const rows = Math.ceil((z1 - z0) / SAMPLE) + 1;
  const pos = new Float32Array(rows * prof.length * 3);
  const uv = new Float32Array(rows * prof.length * 2);
  const col = new Float32Array(rows * prof.length * 3);
  for (let r = 0; r < rows; r++) {
    const z = z0 + r * SAMPLE;
    const cx = map.centerX(Math.max(0, z));
    prof.forEach(([dx, y, c], k) => {
      const i = r * prof.length + k;
      pos.set([cx + dx, y, -z], i * 3);
      uv.set([(dx + half) / (2 * half), z / PERIOD], i * 2);
      col.set([c, c, c], i * 3);
    });
  }
  const idx: number[] = [];
  for (let r = 0; r < rows - 1; r++)
    for (let k = 0; k < prof.length - 1; k++) {
      const a = r * prof.length + k;
      const b = a + prof.length;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = surfaceMap(bandTexture(theme.track), { pattern: flat ? 'none' : 'ground', amp: 0.3, scale: 0.7, rough: 0.9 });
  mat.vertexColors = true;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}
