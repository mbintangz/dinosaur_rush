import * as THREE from 'three';
import { CHASER } from '../logic/chaser';

const PUFFS = 24;

function puffTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(32, 32, 6, 32, 32, 31);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.6, 'rgba(255,255,255,.8)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export interface Dust {
  update(gap: number | null, dt: number): void;
  /** Batas jumlah gumpalan debu (tier kualitas). */
  setLimit(n: number): void;
}

/**
 * Dinding awan debu meteor di belakang dino (wave 3). Kamera ada di z≈6.8, jadi jarak logika
 * (0..12 unit) dipetakan ke z 0.6..7.6 supaya awannya mulai kelihatan di pinggir bawah layar.
 */
export function createDust(scene: THREE.Scene): Dust {
  const tex = puffTexture();
  const colors = [0x8a7a6a, 0x9c8a76, 0x6f6257, 0xb09a80];
  const puffs = Array.from({ length: PUFFS }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: colors[i % colors.length], transparent: true, opacity: 0.7, depthWrite: false, fog: false }));
    s.visible = false;
    scene.add(s);
    return { s, x: -5 + (i % 8) * 1.45, y: 0.4 + Math.floor(i / 8) * 0.9, phase: i * 1.7, size: 1.7 + (i % 3) * 0.4 };
  });
  let t = 0;
  let limit = PUFFS;

  return {
    setLimit(n) {
      limit = Math.min(PUFFS, n);
    },
    update(gap, dt) {
      t += dt;
      const show = gap !== null;
      const z = show ? 1.2 + (gap / CHASER.maxGap) * 7 : 0;
      for (const [i, p] of puffs.entries()) {
        p.s.visible = show && i < limit;
        if (!show) continue;
        const wob = Math.sin(t * 2.2 + p.phase);
        p.s.position.set(p.x + wob * 0.3, p.y + Math.abs(wob) * 0.4, z + Math.cos(t * 1.7 + p.phase) * 0.5);
        p.s.scale.setScalar(p.size * (1 + wob * 0.12));
      }
    },
  };
}
