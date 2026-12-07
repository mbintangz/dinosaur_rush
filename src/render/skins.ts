import * as THREE from 'three';
import { surface, WORLD } from './materials';

// Siluet tiap jenis sama di semua tema (block = tinggi lebar, low = pendek, high = gapura,
// rock = tumpukan retak) supaya pemain tetap langsung baca; cuma bahan & warna yang ganti.

/* ---------- land: Sungai & Padang Hijau ---------- */

export function buildBoulder(): THREE.Object3D {
  const g = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), surface(0x8d8a86, WORLD));
  rock.scale.set(1, 1.1, 0.9);
  rock.position.y = 0.85;
  rock.rotation.set(0.3, 0.5, 0);
  g.add(rock);
  const chip = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4, 0), surface(0x6f6b66, WORLD));
  chip.position.set(0.55, 0.3, 0.2);
  g.add(chip);
  return g;
}

export function buildLog(): THREE.Object3D {
  const g = new THREE.Group();
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.7, 12), surface(0x8a5a2b, WORLD));
  log.rotation.z = Math.PI / 2;
  log.position.y = 0.34;
  g.add(log);
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.CircleGeometry(0.3, 12), surface(0xe0b075, WORLD));
    ring.rotation.y = (side * Math.PI) / 2;
    ring.position.set(0.851 * side, 0.34, 0);
    g.add(ring);
  }
  return g;
}

export function buildVineArch(): THREE.Object3D {
  const g = new THREE.Group();
  const wood = surface(0x6b4a2a, WORLD);
  const leaf = surface(0x2e9e48, WORLD);
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.1, 8), wood);
    post.position.set(0.85 * side, 1.05, 0);
    g.add(post);
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.55, 0.35), leaf);
  bar.position.y = 1.65;
  g.add(bar);
  for (let i = 0; i < 4; i++) {
    const v = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.45, 6), leaf);
    v.rotation.x = Math.PI;
    v.position.set(-0.6 + i * 0.4, 1.2, 0);
    g.add(v);
  }
  return g;
}

/** Tumpukan 3 batu bulat abu-cokelat dengan retakan: tanda "bisa dipecahin". */
export function buildRockPile(): THREE.Object3D {
  const g = new THREE.Group();
  const stone = surface(0x9c8b78, WORLD);
  const crack = surface(0x4a3f35, WORLD);
  for (const [x, y, z, r] of [
    [-0.35, 0.38, 0, 0.42],
    [0.38, 0.34, 0.08, 0.38],
    [0.02, 0.85, -0.02, 0.36],
  ]) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), stone);
    m.position.set(x, y, z);
    m.scale.y = 0.85;
    g.add(m);
    const c = new THREE.Mesh(new THREE.BoxGeometry(r * 0.9, 0.04, 0.04), crack);
    c.position.set(x, y + 0.05, z + r * 0.9);
    c.rotation.z = 0.6;
    g.add(c);
  }
  return g;
}


/** Tumpukan batu berlumut (land). */
export function buildMossyPile(): THREE.Object3D {
  const g = buildRockPile();
  const moss = surface(0x5fb24a, WORLD);
  for (const [x, y, z] of [
    [-0.35, 0.7, 0],
    [0.02, 1.13, -0.02],
  ]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), moss);
    cap.position.set(x, y, z);
    cap.scale.set(1.2, 0.5, 1.2);
    g.add(cap);
  }
  return g;
}

/* ---------- dirt: Danau Lumpur & Gurun ---------- */

export function buildSandstonePillar(): THREE.Object3D {
  const g = new THREE.Group();
  const cols = [0xd99a5b, 0xc4834a, 0xe3ad6f];
  let y = 0;
  for (let i = 0; i < 3; i++) {
    const h = 0.62 - i * 0.06;
    const w = 1.5 - i * 0.18;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.9 - i * 0.08), surface(cols[i]));
    m.position.y = y + h / 2;
    m.rotation.y = (i - 1) * 0.12;
    g.add(m);
    y += h;
  }
  return g;
}

export function buildDeadTrunk(): THREE.Object3D {
  const g = new THREE.Group();
  const bleached = surface(0xcfc2a8, WORLD);
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 1.75, 7), bleached);
  log.rotation.z = Math.PI / 2;
  log.position.y = 0.34;
  g.add(log);
  for (const [x, rz] of [
    [-0.4, 0.6],
    [0.35, -0.5],
  ]) {
    const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.5, 5), bleached);
    stub.position.set(x, 0.7, 0);
    stub.rotation.z = rz;
    g.add(stub);
  }
  return g;
}

export function buildRopeVine(): THREE.Object3D {
  const g = new THREE.Group();
  const wood = surface(0x8b6a43, WORLD);
  const rope = surface(0xb98b4e, WORLD);
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 2.1, 6), wood);
    post.position.set(0.85 * side, 1.05, 0);
    g.add(post);
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.9, 6), rope);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = 1.85;
  g.add(bar);
  for (let i = 0; i < 5; i++) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.55, 5), rope);
    r.position.set(-0.64 + i * 0.32, 1.5, 0);
    g.add(r);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), rope);
    knot.position.set(-0.64 + i * 0.32, 1.22, 0);
    g.add(knot);
  }
  return g;
}

export function buildClayPile(): THREE.Object3D {
  const g = new THREE.Group();
  const clay = surface(0xc0643a, WORLD);
  const crack = surface(0x5a2a17, WORLD);
  for (const [x, y, z, r] of [
    [-0.36, 0.36, 0, 0.42],
    [0.37, 0.33, 0.05, 0.38],
    [0, 0.84, 0, 0.36],
  ]) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), clay);
    m.position.set(x, y, z);
    m.rotation.set(x, y, 0);
    g.add(m);
    for (const rot of [0.7, -0.5]) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(r * 0.8, 0.045, 0.04), crack);
      c.position.set(x, y + rot * 0.1, z + r * 0.85);
      c.rotation.z = rot;
      g.add(c);
    }
  }
  return g;
}

/* ---------- forest: Rawa & Hutan ---------- */

export function buildForestBoulder(): THREE.Object3D {
  const g = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.88, 0), surface(0x5d6460, WORLD));
  rock.scale.set(1, 1.05, 0.9);
  rock.position.y = 0.88;
  rock.rotation.set(0.2, 0.9, 0);
  g.add(rock);
  const moss = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), surface(0x4f9a3c, WORLD));
  moss.position.y = 1.35;
  moss.scale.set(1, 0.45, 0.9);
  g.add(moss);
  return g;
}

export function buildRottenLog(): THREE.Object3D {
  const g = new THREE.Group();
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.7, 9), surface(0x5a3a22, WORLD));
  log.rotation.z = Math.PI / 2;
  log.position.y = 0.35;
  g.add(log);
  const cap = surface(0xf2a541, WORLD);
  for (const x of [-0.45, 0.1, 0.5]) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), cap);
    m.position.set(x, 0.66, 0.1);
    g.add(m);
  }
  return g;
}

export function buildVineCurtain(): THREE.Object3D {
  const g = new THREE.Group();
  const wood = surface(0x4a3524, WORLD);
  const leaf = surface(0x2f7d32, WORLD);
  const leaf2 = surface(0x3e9a3a, WORLD);
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 2.2, 7), wood);
    post.position.set(0.85 * side, 1.1, 0);
    g.add(post);
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(2, 0.7, 0.45), leaf);
  bar.position.y = 1.75;
  g.add(bar);
  for (let i = 0; i < 7; i++) {
    const v = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.6 + (i % 2) * 0.15, 5), i % 2 ? leaf2 : leaf);
    v.rotation.x = Math.PI;
    v.position.set(-0.75 + i * 0.25, 1.15 - (i % 2) * 0.07, 0.05);
    g.add(v);
  }
  return g;
}

export function buildMushroomRocks(): THREE.Object3D {
  const g = buildRockPile();
  const stem = surface(0xf3ead6, WORLD);
  const cap = surface(0xd9412f, WORLD);
  const dot = surface(0xffffff, WORLD);
  for (const [x, z, s] of [
    [-0.55, 0.3, 1],
    [0.55, 0.25, 0.8],
  ]) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * s, 0.09 * s, 0.4 * s, 6), stem);
    st.position.set(x, 0.2 * s, z);
    g.add(st);
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.22 * s, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), cap);
    c.position.set(x, 0.38 * s, z);
    g.add(c);
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.04 * s, 5, 3), dot);
    d.position.set(x + 0.08 * s, 0.52 * s, z + 0.1 * s);
    g.add(d);
  }
  return g;
}
