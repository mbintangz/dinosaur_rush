import * as THREE from 'three';
import type { Activity } from '../data/idle';

export type SkinPose = 'walk' | 'kerja' | 'review' | 'nunggu' | 'idle' | 'wave' | 'sit';
const HEIGHT = 2.3;

/** Kamera iso nunduk ±34°: papan tegak kelihatan lebih pendek, jadi tingginya dikompensasi. */
const PITCH_FIX = 1 / Math.cos(Math.atan2(0.95, Math.SQRT2));
const PLANE = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);

/**
 * Gambar avatar (skin lokal / chibi original): papan TEGAK yang menghadap kamera (billboard silinder).
 * Sprite biasa miring ke belakang ngikutin kamera, jadi kepalanya nembus tembok kalau duduk dekat dinding.
 * Alas di lantai, rasio gambar tetap, bayangan bulat. `group.rotation.y` diatur pemanggil supaya menghadap kamera.
 */
export function createSkinSprite(texture: THREE.Texture, ownsTexture = true) {
  const group = new THREE.Group();
  const img = texture.image as { width: number; height: number };
  const aspect = img && img.height ? img.width / img.height : 1;
  const mat = new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.08, depthWrite: true });
  const sprite = new THREE.Mesh(PLANE, mat);
  sprite.scale.set(HEIGHT * aspect, HEIGHT * PITCH_FIX, 1);
  sprite.renderOrder = 3;
  sprite.userData.cast = false;
  group.add(sprite);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.45, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);
  const base = { x: HEIGHT * aspect, y: HEIGHT * PITCH_FIX };
  const deg = Math.PI / 180;
  return {
    group,
    /**
     * Gambar statis tetap "hidup": naik-turun, miring, squash & stretch sesuai status/aktivitas.
     * `act` = aktivitas idle yang lagi dilakukan (null = di meja / jalan).
     */
    setPose(p: SkinPose, t: number, act: Activity | null = null) {
      let y = 0;
      let rot = 0;
      let sx = 1;
      let sy = 1;
      const breathe = Math.sin(t * 1.8) * 0.015;
      switch (p) {
        case 'walk': {
          const f = Math.sin(t * 9);
          y = Math.abs(f) * 0.1;
          rot = f * 7 * deg;
          sy = 1 - Math.abs(Math.cos(t * 9)) * 0.04;
          sx = 2 - sy;
          break;
        }
        case 'kerja':
          // ngetik: getar kecil + angguk
          y = Math.abs(Math.sin(t * 9)) * 0.025;
          rot = Math.sin(t * 3) * 2 * deg;
          sy = 1 + breathe;
          break;
        case 'review':
          rot = Math.sin(t * 1.2) * 5 * deg;
          sy = 1 + (Math.sin(t * 1.5) + 1) * 0.02;
          break;
        case 'nunggu':
          // loncat-loncat minta perhatian
          y = Math.abs(Math.sin(t * 4)) * 0.16;
          sy = 1 + Math.sin(t * 8) * 0.04;
          sx = 2 - sy;
          break;
        case 'wave':
          y = Math.abs(Math.sin(t * Math.PI * 1.6)) * 0.22;
          rot = Math.sin(t * 10) * 10 * deg;
          sy = 1 + Math.abs(Math.sin(t * Math.PI * 1.6)) * 0.06;
          break;
        case 'sit':
        case 'idle': {
          if (p === 'sit') y = -0.2;
          sy = 1 + breathe;
          switch (act) {
            case 'main_game':
              y += Math.abs(Math.sin(t * 6)) * 0.05;
              rot = Math.sin(t * 2.2) * 6 * deg;
              break;
            case 'kopi':
              rot = Math.sin(t * 0.9) > 0.85 ? -8 * deg : 0;
              break;
            case 'mi_instan':
              y += Math.abs(Math.sin(t * 5)) * 0.03;
              rot = 3 * deg;
              break;
            case 'ngobrol':
              y += Math.abs(Math.sin(t * 3)) * 0.06;
              rot = Math.sin(t * 1.5) * 5 * deg;
              break;
            case 'baca':
              rot = 4 * deg + Math.sin(t * 0.5) * 2 * deg;
              break;
            case 'peregangan':
              sy = 1 + (Math.sin(t * 2) + 1) * 0.06;
              sx = 1 - (Math.sin(t * 2) + 1) * 0.03;
              rot = Math.sin(t * 1.6) * 6 * deg;
              break;
            case 'tidur':
              rot = 14 * deg;
              sy = 1 + Math.sin(t * 1.2) * 0.03;
              break;
            default:
              rot = Math.sin(t * 0.8) * 2 * deg;
          }
          break;
        }
      }
      sprite.position.y = y;
      sprite.rotation.z = -rot;
      sprite.scale.set(base.x * sx, base.y * sy, 1);
    },
    /** Ganti gambar (pose chibi original), rasio sama. */
    setTexture(tex: THREE.Texture) {
      if (mat.map !== tex) mat.map = tex;
    },
    dispose() {
      mat.dispose();
      if (ownsTexture) texture.dispose();
    },
  };
}
export type SkinSprite = ReturnType<typeof createSkinSprite>;
