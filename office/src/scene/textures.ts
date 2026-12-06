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

export function windowView(day: boolean): THREE.CanvasTexture {
  return canvasTex(128, 96, (g) => {
    const grd = g.createLinearGradient(0, 0, 0, 96);
    grd.addColorStop(0, day ? '#7ec8ff' : '#0b1440');
    grd.addColorStop(1, day ? '#d4f0ff' : '#28306b');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 96);
    if (day) {
      g.fillStyle = '#fff3a0';
      g.beginPath();
      g.arc(98, 24, 12, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,.9)';
      g.beginPath();
      g.ellipse(36, 36, 18, 7, 0, 0, Math.PI * 2);
      g.fill();
    } else {
      g.fillStyle = '#f5f3ce';
      g.beginPath();
      g.arc(96, 24, 9, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fff';
      for (const [x, y] of [[20, 14], [44, 30], [70, 12], [30, 50], [110, 56]]) g.fillRect(x, y, 2, 2);
    }
    g.fillStyle = day ? '#5fae4f' : '#1d3a2a'; // bukit
    g.beginPath();
    g.ellipse(40, 100, 60, 26, 0, 0, Math.PI * 2);
    g.ellipse(110, 104, 50, 22, 0, 0, Math.PI * 2);
    g.fill();
  });
}
