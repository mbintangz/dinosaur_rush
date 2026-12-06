import * as THREE from 'three';

let gradient: THREE.DataTexture | null = null;
export function toon(color: THREE.ColorRepresentation, extra: THREE.MeshToonMaterialParameters = {}): THREE.MeshToonMaterial {
  if (!gradient) {
    gradient = new THREE.DataTexture(new Uint8Array([110, 185, 255]), 3, 1, THREE.RedFormat);
    gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
    gradient.needsUpdate = true;
  }
  return new THREE.MeshToonMaterial({ color, gradientMap: gradient, ...extra });
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Logo Dinosaur Rush original: dino hijau kecil berlari dalam lingkaran kuning. */
export function dinoLogo(): THREE.CanvasTexture {
  return canvasTex(64, 64, (g) => {
    g.fillStyle = '#ffd23f';
    g.beginPath();
    g.arc(32, 32, 30, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#3c9a3c';
    g.beginPath();
    g.ellipse(30, 36, 14, 9, 0, 0, Math.PI * 2); // badan
    g.fill();
    g.beginPath();
    g.ellipse(44, 22, 6, 5, 0, 0, Math.PI * 2); // kepala
    g.fill();
    g.fillRect(38, 22, 6, 14); // leher
    g.beginPath(); // ekor
    g.moveTo(17, 34);
    g.lineTo(6, 28);
    g.lineTo(18, 40);
    g.fill();
    g.fillRect(22, 42, 5, 9); // kaki
    g.fillRect(34, 42, 5, 9);
    g.fillStyle = '#fff';
    g.fillRect(45, 20, 2, 2);
  });
}

export function woodFloor(): THREE.CanvasTexture {
  const t = canvasTex(256, 256, (g) => {
    const tones = ['#c98f55', '#bf854c', '#d29a60', '#c48a50'];
    for (let i = 0; i < 8; i++) {
      g.fillStyle = tones[i % tones.length];
      g.fillRect(0, i * 32, 256, 32);
      g.fillStyle = 'rgba(80,45,20,.35)';
      g.fillRect(0, i * 32, 256, 2);
      g.fillRect(((i * 97) % 200) + 20, i * 32, 2, 32);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function kanban(): THREE.CanvasTexture {
  return canvasTex(256, 160, (g) => {
    g.fillStyle = '#fdfaf2';
    g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#333';
    g.font = 'bold 14px sans-serif';
    ['TODO', 'DOING', 'DONE'].forEach((h, i) => g.fillText(h, 12 + i * 85, 20));
    g.fillStyle = '#ccc';
    g.fillRect(84, 6, 2, 148);
    g.fillRect(169, 6, 2, 148);
    const notes = ['#ffe066', '#8ce99a', '#74c0fc', '#ffa8a8', '#d0bfff'];
    let k = 0;
    for (let col = 0; col < 3; col++)
      for (let row = 0; row < 3 - (col === 1 ? 1 : 0); row++) {
        g.fillStyle = notes[k++ % notes.length];
        g.fillRect(12 + col * 85, 30 + row * 40, 60, 32);
      }
  });
}

/** Jendela: siang = lanskap purba + gunung api jauh; malam = bintang + kunang-kunang. */
export function windowView(day: boolean): THREE.CanvasTexture {
  return canvasTex(256, 160, (g) => {
    const grd = g.createLinearGradient(0, 0, 0, 160);
    grd.addColorStop(0, day ? '#7ec8ff' : '#0b1440');
    grd.addColorStop(1, day ? '#ffe2b8' : '#2a2f6b');
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 160);
    if (day) {
      g.fillStyle = '#fff3a0';
      g.beginPath();
      g.arc(206, 34, 16, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,.85)';
      for (const [x, y, w] of [[50, 30, 26], [120, 20, 18]]) {
        g.beginPath();
        g.ellipse(x, y, w, 8, 0, 0, Math.PI * 2);
        g.fill();
      }
    } else {
      g.fillStyle = '#f5f3ce';
      g.beginPath();
      g.arc(200, 32, 11, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fff';
      for (let i = 0; i < 40; i++) g.fillRect((i * 97) % 256, (i * 53) % 90, 2, 2);
    }
    // gunung api jauh + asap
    g.fillStyle = day ? '#8a6a5a' : '#2a2340';
    g.beginPath();
    g.moveTo(130, 120);
    g.lineTo(165, 62);
    g.lineTo(180, 62);
    g.lineTo(220, 120);
    g.fill();
    g.fillStyle = day ? '#ff7a3d' : '#ff5a2a';
    g.fillRect(166, 60, 13, 4);
    g.fillStyle = day ? 'rgba(120,110,110,.5)' : 'rgba(90,80,120,.6)';
    for (const [x, y, r] of [[174, 48, 9], [182, 34, 12], [194, 20, 14]]) {
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    // bukit + pakis
    g.fillStyle = day ? '#5fae4f' : '#17351f';
    g.beginPath();
    g.ellipse(60, 168, 110, 50, 0, 0, Math.PI * 2);
    g.ellipse(210, 172, 90, 40, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = day ? '#3f8a3a' : '#0f2616';
    for (const x of [24, 70, 196, 236]) {
      g.beginPath();
      g.moveTo(x, 160);
      g.quadraticCurveTo(x - 14, 120, x - 22, 112);
      g.quadraticCurveTo(x - 4, 124, x + 4, 160);
      g.fill();
    }
    if (!day) {
      g.fillStyle = '#e8ff7a';
      for (let i = 0; i < 14; i++) g.fillRect((i * 71 + 13) % 250, 110 + ((i * 29) % 40), 2, 2);
    }
  });
}

/** Dinding aksen bata (dinding kiri). */
export function brick(): THREE.CanvasTexture {
  const t = canvasTex(256, 256, (g) => {
    g.fillStyle = '#d9c4ad';
    g.fillRect(0, 0, 256, 256);
    const tones = ['#b5654a', '#a85b42', '#c06f50', '#9c5640'];
    for (let row = 0; row < 16; row++)
      for (let col = -1; col < 5; col++) {
        g.fillStyle = tones[(row * 7 + col * 3 + 16) % tones.length];
        g.fillRect(col * 64 + (row % 2) * 32 + 2, row * 16 + 2, 60, 12);
      }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Whiteboard ruang rapat dengan coretan. */
export function whiteboard(): THREE.CanvasTexture {
  return canvasTex(256, 128, (g) => {
    g.fillStyle = '#fbfbf7';
    g.fillRect(0, 0, 256, 128);
    g.lineWidth = 3;
    g.lineCap = 'round';
    g.strokeStyle = '#2f6fd6';
    g.beginPath();
    g.moveTo(20, 90);
    g.bezierCurveTo(60, 20, 100, 110, 140, 40);
    g.stroke();
    g.strokeStyle = '#e8453c';
    g.strokeRect(160, 20, 70, 40);
    g.beginPath();
    g.moveTo(170, 80);
    g.lineTo(230, 80);
    g.moveTo(170, 96);
    g.lineTo(210, 96);
    g.stroke();
    g.fillStyle = '#2b8a3e';
    g.font = 'bold 16px sans-serif';
    g.fillText('WAVE 3 = ☄️', 22, 118);
  });
}

const POSTER: Record<'land' | 'dirt' | 'forest', [string, string, string, string]> = {
  land: ['#8fd3ff', '#6cc25a', '#3c9a3c', 'STAGE 1'],
  dirt: ['#ffd59a', '#c98f55', '#7a4a2a', 'STAGE 2'],
  forest: ['#2f5a3a', '#3f7a4a', '#1f3a2a', 'STAGE 3'],
};

/** Poster stage Dinosaur Rush (gambar sendiri dari tema game). */
export function poster(kind: 'land' | 'dirt' | 'forest'): THREE.CanvasTexture {
  const [sky, ground, dark, label] = POSTER[kind];
  return canvasTex(96, 128, (g) => {
    g.fillStyle = sky;
    g.fillRect(0, 0, 96, 128);
    g.fillStyle = ground;
    g.beginPath();
    g.moveTo(0, 128);
    g.lineTo(0, 80);
    g.quadraticCurveTo(48, 60, 96, 84);
    g.lineTo(96, 128);
    g.fill();
    g.fillStyle = dark; // dino lari
    g.beginPath();
    g.ellipse(46, 78, 16, 10, -0.1, 0, Math.PI * 2);
    g.fill();
    g.fillRect(56, 56, 7, 20);
    g.beginPath();
    g.ellipse(64, 56, 9, 6, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.font = 'bold 14px sans-serif';
    g.textAlign = 'center';
    g.fillText(label, 48, 112);
    g.strokeStyle = '#fff';
    g.lineWidth = 4;
    g.strokeRect(2, 2, 92, 124);
  });
}

/** Papan nama neon "DINOSAUR RUSH" (logo game sendiri). */
export function neonSign(): THREE.CanvasTexture {
  return canvasTex(512, 128, (g) => {
    g.clearRect(0, 0, 512, 128);
    g.font = '900 64px system-ui, sans-serif';
    g.textAlign = 'center';
    g.shadowColor = '#7dffb0';
    g.shadowBlur = 18;
    g.fillStyle = '#c8ffe0';
    g.fillText('DINOSAUR RUSH', 256, 86);
    g.shadowBlur = 0;
    g.lineWidth = 2;
    g.strokeStyle = '#3ddc84';
    g.strokeText('DINOSAUR RUSH', 256, 86);
  });
}

/** Layar judul game buat TV rapat. */
export function titleScreen(): THREE.CanvasTexture {
  return canvasTex(256, 144, (g) => {
    const grd = g.createLinearGradient(0, 0, 0, 144);
    grd.addColorStop(0, '#8fd3ff');
    grd.addColorStop(1, '#6cc25a');
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 144);
    g.fillStyle = '#3c9a3c';
    g.beginPath();
    g.ellipse(128, 104, 26, 16, 0, 0, Math.PI * 2);
    g.fill();
    g.fillRect(142, 64, 10, 36);
    g.beginPath();
    g.ellipse(152, 62, 14, 9, 0, 0, Math.PI * 2);
    g.fill();
    g.font = '900 28px system-ui, sans-serif';
    g.textAlign = 'center';
    g.lineWidth = 6;
    g.strokeStyle = '#3b2a00';
    g.strokeText('DINOSAUR RUSH', 128, 40);
    g.fillStyle = '#ffd23f';
    g.fillText('DINOSAUR RUSH', 128, 40);
  });
}

/** Lingkaran cahaya di lantai (pengganti lampu beneran, murah). */
export function glowDecal(): THREE.CanvasTexture {
  return canvasTex(64, 64, (g) => {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,220,150,.9)');
    grd.addColorStop(1, 'rgba(255,220,150,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
  });
}

/** Tekstur kanvas yang digambar ulang (jam dinding, layar arcade). */
export function liveCanvas(w: number, h: number): { tex: THREE.CanvasTexture; g: CanvasRenderingContext2D } {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { tex, g: c.getContext('2d')! };
}
