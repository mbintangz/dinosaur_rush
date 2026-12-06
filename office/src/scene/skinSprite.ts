import * as THREE from 'three';

export type SkinPose = 'walk' | 'kerja' | 'review' | 'nunggu' | 'idle' | 'wave' | 'sit';
const HEIGHT = 2.0;

/** Skin lokal: billboard selalu menghadap kamera, alas di lantai, rasio gambar dipertahankan, bayangan bulat. */
export function createSkinSprite(texture: THREE.Texture) {
  const group = new THREE.Group();
  const img = texture.image as { width: number; height: number };
  const aspect = img && img.height ? img.width / img.height : 1;
  const mat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.center.set(0.5, 0);
  sprite.scale.set(HEIGHT * aspect, HEIGHT, 1);
  sprite.renderOrder = 3;
  group.add(sprite);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.45, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);
  const base = { x: HEIGHT * aspect, y: HEIGHT };
  return {
    group,
    setPose(p: SkinPose, t: number) {
      let y = 0;
      let rot = 0;
      let s = 1;
      switch (p) {
        case 'walk':
          y = Math.abs(Math.sin(t * 8)) * 0.08;
          rot = Math.sin(t * 8) * ((6 * Math.PI) / 180);
          break;
        case 'kerja':
          rot = Math.sin(t * Math.PI * 2) * 0.03;
          break;
        case 'review':
          s = 1 + (Math.sin(t * 1.5) + 1) * 0.025;
          break;
        case 'nunggu':
          y = Math.abs(Math.sin(t * 4)) * 0.12;
          break;
        case 'wave':
          y = Math.abs(Math.sin(t * Math.PI * 1.6)) * 0.2;
          rot = Math.sin(t * 10) * ((10 * Math.PI) / 180);
          break;
        case 'sit':
          y = -0.2;
          break;
        case 'idle':
          s = 1 + Math.sin(t * 1.6) * 0.015;
          break;
      }
      sprite.position.y = y;
      mat.rotation = rot;
      sprite.scale.set(base.x * s, base.y * s, 1);
    },
    dispose() {
      mat.dispose();
      texture.dispose();
    },
  };
}
export type SkinSprite = ReturnType<typeof createSkinSprite>;
