import * as THREE from 'three';

const POOL = 64;
const LIFE = 0.5;
const COLORS = [0xffd23f, 0xff7eb6, 0x7ee8ff, 0xb6ff6b, 0xffffff, 0xffa94d];

function starTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 12 : 30;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
  }
  g.closePath();
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function dustTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(16, 16, 2, 16, 16, 15);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

interface Particle {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  life: number;
  size: number;
}

export interface Fx {
  /** Ledakan bintang & debu kartun (rintangan pecah). */
  burst(x: number, y: number, z: number): void;
  /** Kepulan debu kecil (jejak dash). */
  dust(x: number, y: number, z: number): void;
  /** speed = kecepatan dunia (unit/dtk) supaya partikel ikut "ketinggalan" di belakang dino. */
  update(dt: number, worldSpeed: number): void;
  clear(): void;
}

/** Partikel di-pool (maks 64 sprite, dibuat sekali), tanpa alokasi per ledakan. */
export function createFx(scene: THREE.Scene): Fx {
  const star = starTexture();
  const puff = dustTexture();
  const pool: Particle[] = [];
  for (let i = 0; i < POOL; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: star, transparent: true, depthWrite: false }));
    sprite.visible = false;
    scene.add(sprite);
    pool.push({ sprite, vel: new THREE.Vector3(), life: 0, size: 0.4 });
  }
  let cursor = 0;
  const next = () => pool[cursor++ % POOL];

  const spawn = (x: number, y: number, z: number, map: THREE.Texture, color: number, size: number, vx: number, vy: number, vz: number) => {
    const p = next();
    const m = p.sprite.material;
    m.map = map;
    m.color.setHex(color);
    m.opacity = 1;
    p.sprite.position.set(x, y, z);
    p.vel.set(vx, vy, vz);
    p.life = LIFE;
    p.size = size;
    p.sprite.scale.setScalar(size);
    p.sprite.visible = true;
  };

  return {
    burst(x, y, z) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        spawn(x, y + 0.6, z, star, COLORS[i % COLORS.length], 0.45, Math.cos(a) * 3, 2 + Math.sin(a) * 2.5 + 1, -Math.abs(Math.sin(a)) * 1.5);
      }
      for (let i = 0; i < 4; i++) spawn(x + (i - 1.5) * 0.3, y + 0.3, z, puff, 0xe8d5b0, 0.9, (i - 1.5) * 0.8, 1, 0);
    },
    dust(x, y, z) {
      spawn(x + (Math.random() - 0.5) * 0.6, y + 0.2, z + 0.6, puff, 0xe0c9a0, 0.6, 0, 0.6, 2);
    },
    update(dt, worldSpeed) {
      for (const p of pool) {
        if (!p.sprite.visible) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.sprite.visible = false;
          continue;
        }
        p.vel.y -= 9 * dt;
        p.sprite.position.addScaledVector(p.vel, dt);
        p.sprite.position.z += worldSpeed * dt; // dunia bergerak ke arah kamera
        const k = p.life / LIFE;
        p.sprite.material.opacity = k;
        p.sprite.scale.setScalar(p.size * (0.6 + 0.4 * k));
      }
    },
    clear() {
      for (const p of pool) p.sprite.visible = false;
    },
  };
}
