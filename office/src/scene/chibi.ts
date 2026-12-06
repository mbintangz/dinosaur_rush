import * as THREE from 'three';
import type { Activity } from '../data/idle';
import type { AgentState, RoleId } from '../data/types';
import { ROLE_INFO } from '../data/types';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createKit, type Kit } from './kit';

/**
 * Chibi 3D original (spec v2 "Avatar", revisi 3D per deskripsi tangbin): kepala besar, mata besar 2 highlight,
 * toon 2 tingkat + outline. Tiap role punya rambut + baju sendiri (atasan/bawahan), plus badge logo dino kecil.
 * Ambil ciri umum (warna rambut, palet baju, siluet); ciri pengenal khas karakter anime mana pun SENGAJA nggak
 * dipakai (lihat "Batasan IP" di spec v2): nggak ada tanduk/garis air mata, helai rambut di pipi, topi belang,
 * tongkat, jepit bunga, pedang besar.
 */
type HairStyle = 'tufts' | 'long' | 'neat' | 'sidepart' | 'bob' | 'hat';
type TopKind = 'kimono' | 'coat' | 'blouse' | 'highcollar';
type BottomKind = 'hakama' | 'skirt' | 'pants';
interface Look {
  hair: number;
  eyes: number;
  skin: number;
  style: HairStyle;
  top: TopKind;
  /** warna utama atasan */
  main: number;
  /** kerah dalam / lis */
  inner: number;
  /** sabuk (obi) / lis bawah */
  belt: number;
  bottom: BottomKind;
  legs: number;
  shoes: number;
}

const BLACK = 0x1d1f24;
const WHITE = 0xf2f2f0;
export const LOOKS: Record<RoleId, Look> = {
  // rambut coklat pendek belah samping, mantel panjang hitam lis putih
  aizen: { hair: 0x5a3a26, eyes: 0x5b6068, skin: 0xf3d2b5, style: 'sidepart', top: 'coat', main: BLACK, inner: WHITE, belt: WHITE, bottom: 'pants', legs: BLACK, shoes: 0x2b2e36 },
  // rambut gelap bob seleher + poni samping, kimono hitam + hakama hitam, obi biru muda
  rukia: { hair: 0x1c1d26, eyes: 0x7cc0e8, skin: 0xf6dcc4, style: 'bob', top: 'kimono', main: BLACK, inner: WHITE, belt: 0x7cc0e8, bottom: 'hakama', legs: BLACK, shoes: WHITE },
  // rambut oranye pendek jumputan, kimono hitam kerah putih + hakama hitam, obi merah
  ichigo: { hair: 0xf08a2c, eyes: 0x6b4a2b, skin: 0xe9c19c, style: 'tufts', top: 'kimono', main: BLACK, inner: WHITE, belt: 0xe8453c, bottom: 'hakama', legs: BLACK, shoes: WHITE },
  // topi bundar hijau bintik putih, atasan gaya Jepang hijau lis hitam, celana panjang hijau
  urahara: { hair: 0xd9c08a, eyes: 0x7b8794, skin: 0xeccaa8, style: 'hat', top: 'kimono', main: 0x3f7d4a, inner: BLACK, belt: BLACK, bottom: 'pants', legs: 0x3f7d4a, shoes: 0x2b2e36 },
  // rambut hitam rapi, kulit pucat, mata hijau, atasan putih kerah tinggi + celana putih, jepit berlian teal
  ulqiorra: { hair: 0x1a1b20, eyes: 0x3aa66a, skin: 0xf3e6dc, style: 'neat', top: 'highcollar', main: WHITE, inner: 0xc9ccd2, belt: 0xc9ccd2, bottom: 'pants', legs: WHITE, shoes: 0x2b2e36 },
  // rambut oranye panjang sepinggang belah tengah, blus putih + rok panjang abu-abu
  inoue: { hair: 0xeb8a3c, eyes: 0x8a6a4a, skin: 0xf5d0b0, style: 'long', top: 'blouse', main: 0xf7f7f5, inner: 0xe4e4e8, belt: 0x8a8f98, bottom: 'skirt', legs: 0x8a8f98, shoes: 0x6b4a3a },
};

const HEAD_Y = 1.2;
const HEAD_R = 0.44;
const hex = (c: string) => parseInt(c.slice(1), 16);

let grad2: THREE.DataTexture | null = null;
function toon2(): THREE.MeshToonMaterial {
  if (!grad2) {
    grad2 = new THREE.DataTexture(new Uint8Array([150, 255]), 2, 1, THREE.RedFormat);
    grad2.minFilter = grad2.magFilter = THREE.NearestFilter;
    grad2.needsUpdate = true;
  }
  return new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: grad2 });
}

let outlineMat: THREE.MeshBasicMaterial | null = null;
/** Outline inverted hull: vertex didorong sepanjang normal, sisi belakang hitam. */
function outline(): THREE.MeshBasicMaterial {
  if (!outlineMat) {
    outlineMat = new THREE.MeshBasicMaterial({ color: 0x15161a, side: THREE.BackSide });
    outlineMat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * 0.022;');
    };
  }
  return outlineMat;
}

/**
 * Perakit chibi skinned: tiap bagian badan nempel ke 1 bone (bobot 1), semua digabung jadi
 * 1 SkinnedMesh + 1 outline SkinnedMesh → 2 draw call per agent (bukan ±13).
 * Prop yang disembunyiin = bone-nya di-scale ~0.
 */
interface Rig {
  part(bone: THREE.Bone, build: (k: Kit) => void, withOutline?: boolean): void;
  finish(body: THREE.Object3D, bones: THREE.Bone[]): THREE.SkinnedMesh;
}

function createRig(): Rig {
  const main: { bone: THREE.Bone; geo: THREE.BufferGeometry }[] = [];
  const lines: { bone: THREE.Bone; geo: THREE.BufferGeometry }[] = [];
  const merge = (list: typeof main, body: THREE.Object3D, bones: THREE.Bone[]) => {
    const inv = new THREE.Matrix4().copy(body.matrixWorld).invert();
    const m = new THREE.Matrix4();
    const geos = list.map(({ bone, geo }) => {
      const g = geo.clone();
      g.applyMatrix4(m.multiplyMatrices(inv, bone.matrixWorld));
      const n = g.getAttribute('position').count;
      const idx = new Uint16Array(n * 4);
      const w = new Float32Array(n * 4);
      const b = bones.indexOf(bone);
      for (let i = 0; i < n; i++) {
        idx[i * 4] = b;
        w[i * 4] = 1;
      }
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(w, 4));
      return g;
    });
    const merged = mergeGeometries(geos, false)!;
    for (const g of geos) g.dispose();
    return merged;
  };
  return {
    part(bone, build, withOutline = true) {
      const k = createKit();
      build(k);
      const geo = k.take();
      if (!geo) return;
      main.push({ bone, geo });
      if (withOutline) lines.push({ bone, geo });
    },
    finish(body, bones) {
      body.updateMatrixWorld(true);
      const skeleton = new THREE.Skeleton(bones);
      const mesh = new THREE.SkinnedMesh(merge(main, body, bones), toon2());
      mesh.userData.cast = true;
      mesh.frustumCulled = false;
      body.add(mesh);
      mesh.bind(skeleton, mesh.matrixWorld);
      const line = new THREE.SkinnedMesh(merge(lines, body, bones), outline());
      line.userData.cast = false;
      line.frustumCulled = false;
      body.add(line);
      line.bind(skeleton, line.matrixWorld);
      for (const { geo } of main) geo.dispose();
      return mesh;
    },
  };
}

/** Cangkang rambut samping + belakang (bagian depan/muka dibiarkan terbuka). */
function shell(k: Kit, color: number, r: number, thetaEnd: number, y = 0, thetaStart = 0) {
  const open = 1.0; // lebar bukaan muka (radian, tiap sisi)
  const g = new THREE.SphereGeometry(r, 20, 12, Math.PI / 2 + open, Math.PI * 2 - open * 2, thetaStart, thetaEnd - thetaStart);
  k.geo(g, color, new THREE.Matrix4().makeTranslation(0, y, -0.02));
}

function hair(k: Kit, look: Look, accent: number) {
  const h = look.hair;
  const r = HEAD_R;
  const cap = () => k.geo(new THREE.SphereGeometry(r * 1.08, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), h, new THREE.Matrix4().makeRotationX(-0.28));
  switch (look.style) {
    case 'tufts': // pendek, jumputan bulat lembut (bukan runcing)
      cap();
      for (const [x, y, z] of [[-0.22, 0.33, 0.2], [0.05, 0.38, 0.22], [0.26, 0.31, 0.17], [-0.34, 0.2, 0.0], [0.33, 0.22, -0.06], [0.0, 0.36, -0.2], [-0.13, 0.27, 0.32], [0.15, 0.25, 0.33], [-0.25, 0.25, -0.25], [0.25, 0.27, -0.24]])
        k.ball(0.13, h, x, y, z, 1.15, 0.62, 1.1);
      break;
    case 'long': // panjang sepinggang, belah tengah, sisi membingkai muka
      cap();
      shell(k, h, r * 1.12, Math.PI * 0.72);
      k.ball(0.17, h, -0.16, 0.3, 0.29, 1.35, 0.55, 0.7);
      k.ball(0.17, h, 0.16, 0.3, 0.29, 1.35, 0.55, 0.7);
      k.ball(0.1, h, -0.39, -0.2, 0.14, 0.7, 1.9, 0.8);
      k.ball(0.1, h, 0.39, -0.2, 0.14, 0.7, 1.9, 0.8);
      k.geo(new THREE.CapsuleGeometry(0.3, 0.42, 6, 12), h, new THREE.Matrix4().compose(
        new THREE.Vector3(0, -0.52, -0.3), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.12), new THREE.Vector3(1.15, 1, 0.42)));
      break;
    case 'neat': // hitam rapi nutup telinga, poni disapu ke samping + jepit berlian teal
      cap();
      shell(k, h, r * 1.1, Math.PI * 0.62);
      k.ball(0.2, h, -0.12, 0.29, 0.3, 1.5, 0.55, 0.7);
      k.ball(0.12, h, 0.2, 0.3, 0.3, 1.2, 0.5, 0.6);
      k.geo(new THREE.OctahedronGeometry(0.055), accent, new THREE.Matrix4().makeScale(0.8, 1.2, 0.5).setPosition(0.3, 0.2, 0.31));
      break;
    case 'sidepart': // coklat pendek belah samping, disapu ke kanan (tanpa helai jatuh)
      cap();
      k.ball(0.43, h, 0, 0.02, -0.12, 1.05, 0.9, 1.0);
      k.ball(0.25, h, 0.1, 0.33, 0.14, 1.3, 0.55, 1.1);
      k.ball(0.14, h, -0.27, 0.3, 0.12, 0.8, 0.55, 0.9);
      k.ball(0.09, h, -0.42, 0.06, 0.0, 0.5, 1.0, 0.9);
      k.ball(0.09, h, 0.42, 0.06, 0.0, 0.5, 1.0, 0.9);
      break;
    case 'bob': // bob seleher + poni samping ke satu arah, ujung sedikit melengkung
      cap();
      shell(k, h, r * 1.13, Math.PI * 0.74);
      k.ball(0.2, h, -0.1, 0.3, 0.3, 1.6, 0.5, 0.7);
      k.ball(0.07, h, -0.44, -0.33, 0.02, 0.8, 0.5, 1.4);
      k.ball(0.07, h, 0.44, -0.33, 0.02, 0.8, 0.5, 1.4);
      break;
    case 'hat': { // topi bundar hijau bintik putih + rambut pasir di samping/belakang
      shell(k, h, r * 1.08, Math.PI * 0.66, 0, Math.PI * 0.3);
      const green = 0x3f7d4a;
      const tilt = new THREE.Matrix4().makeRotationX(-0.18);
      const crownR = r * 1.1;
      const crown = new THREE.Matrix4().makeTranslation(0, 0.1, 0).premultiply(tilt).multiply(new THREE.Matrix4().makeScale(1, 0.8, 1));
      k.geo(new THREE.SphereGeometry(crownR, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), green, crown);
      k.geo(new THREE.CylinderGeometry(0.6, 0.62, 0.035, 26), 0x2f6338, new THREE.Matrix4().makeTranslation(0, 0.1, 0).premultiply(tilt));
      k.geo(new THREE.TorusGeometry(crownR * 0.99, 0.03, 6, 24), WHITE, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0.15, 0).premultiply(tilt));
      // bintik putih pipih di mahkota topi (pola sendiri, bukan belang)
      const c = new THREE.Vector3().setFromMatrixPosition(crown);
      for (let i = 0; i < 10; i++) {
        const top = i >= 7;
        const th = top ? 0.42 : 0.95;
        const ph = (top ? (i - 7) / 3 + 0.08 : i / 7) * Math.PI * 2;
        const p = new THREE.Vector3(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)).multiplyScalar(crownR + 0.004).applyMatrix4(crown);
        const m = new THREE.Matrix4().lookAt(p, c, new THREE.Vector3(0, 1, 0)).setPosition(p);
        k.geo(new THREE.CircleGeometry(0.045, 10), WHITE, m);
      }
      break;
    }
  }
}

function face(k: Kit, look: Look) {
  const z = HEAD_R - 0.05;
  for (const side of [-1, 1]) {
    k.ball(0.1, 0xffffff, 0.16 * side, -0.02, z - 0.01, 0.78, 1.15, 0.45); // putih mata
    k.ball(0.085, look.eyes, 0.16 * side, -0.035, z + 0.01, 0.72, 1.05, 0.45); // iris
    k.ball(0.05, 0x15161a, 0.16 * side, -0.04, z + 0.03, 0.7, 1.0, 0.4); // pupil
    k.ball(0.025, 0xffffff, 0.16 * side + 0.03, 0.03, z + 0.06); // highlight besar
    k.ball(0.013, 0xffffff, 0.16 * side - 0.03, -0.08, z + 0.06); // highlight kecil
    k.box(0.12, 0.022, 0.02, look.hair, 0.16 * side, 0.13, z + 0.02, 0); // alis
    k.ball(0.05, 0xff9aa2, 0.27 * side, -0.14, z - 0.04, 1, 0.6, 0.3); // blush
  }
  k.geo(new THREE.TorusGeometry(0.035, 0.011, 6, 10, Math.PI), 0x6b2a2a, new THREE.Matrix4().makeRotationZ(Math.PI).setPosition(0, -0.15, z + 0.03));
}

function accessory(k: Kit, role: RoleId, accent: number) {
  switch (role) {
    case 'aizen': // dasi ungu di kerah putih
      k.box(0.07, 0.05, 0.02, accent, 0, 0.8, 0.255);
      k.geo(new THREE.ConeGeometry(0.05, 0.22, 4), accent, new THREE.Matrix4().makeRotationX(Math.PI).setPosition(0, 0.66, 0.262));
      break;
    case 'ichigo': // headphone di leher
      k.geo(new THREE.TorusGeometry(0.22, 0.025, 6, 18, Math.PI), 0x2b2e36, new THREE.Matrix4().makeRotationX(Math.PI / 2 + 0.3).setPosition(0, 0.86, 0.02));
      k.ball(0.08, accent, -0.22, 0.84, 0.04, 0.6, 1, 1);
      k.ball(0.08, accent, 0.22, 0.84, 0.04, 0.6, 1, 1);
      break;
    case 'inoue': // pita kuning di kerah
      k.ball(0.06, accent, -0.07, 0.8, 0.22, 1.2, 0.8, 0.6);
      k.ball(0.06, accent, 0.07, 0.8, 0.22, 1.2, 0.8, 0.6);
      k.ball(0.035, accent, 0, 0.8, 0.25);
      break;
    default:
      break;
  }
}

/** Atasan: badan + kerah/lis sesuai jenis, sabuk, badge logo dino. */
function torso(k: Kit, look: Look) {
  k.geo(new THREE.CapsuleGeometry(0.27, 0.28, 6, 14), look.main, new THREE.Matrix4().makeTranslation(0, 0.55, 0));
  const band = (color: number, w: number) => {
    // kerah silang bentuk V: dari bahu ketemu di tengah dada
    for (const side of [-1, 1]) {
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(side * 0.075, 0.71, 0.245),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.35, 0, -side * 0.5)),
        new THREE.Vector3(1, 1, 1),
      );
      k.geo(new THREE.BoxGeometry(w, 0.34, 0.04), color, m);
    }
  };
  switch (look.top) {
    case 'kimono':
      k.geo(new THREE.ConeGeometry(0.1, 0.26, 3), look.inner, new THREE.Matrix4().makeRotationX(Math.PI).scale(new THREE.Vector3(1, 1, 0.3)).setPosition(0, 0.72, 0.25));
      band(look.inner, 0.06);
      k.geo(new THREE.CylinderGeometry(0.285, 0.29, 0.1, 18), look.belt, new THREE.Matrix4().makeTranslation(0, 0.4, 0)); // obi
      break;
    case 'coat':
      k.geo(new THREE.ConeGeometry(0.11, 0.3, 3), look.inner, new THREE.Matrix4().makeRotationX(Math.PI).scale(new THREE.Vector3(1, 1, 0.3)).setPosition(0, 0.71, 0.25));
      band(look.inner, 0.05);
      // ekor mantel panjang (baju terusan) + lis putih di ujung
      k.geo(new THREE.CylinderGeometry(0.275, 0.33, 0.26, 18), look.main, new THREE.Matrix4().makeTranslation(0, 0.3, 0));
      k.geo(new THREE.TorusGeometry(0.33, 0.022, 6, 22), look.belt, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0.17, 0));
      k.box(0.03, 0.4, 0.02, look.inner, 0, 0.36, 0.285); // lis depan
      break;
    case 'blouse':
      k.ball(0.12, look.inner, -0.09, 0.82, 0.15, 1, 0.45, 0.8); // kerah bulat
      k.ball(0.12, look.inner, 0.09, 0.82, 0.15, 1, 0.45, 0.8);
      k.box(0.025, 0.3, 0.02, look.inner, 0, 0.58, 0.268);
      break;
    case 'highcollar':
      k.cyl(0.17, 0.2, 0.16, look.main, 0, 0.87, 0, 16); // kerah tinggi
      k.box(0.025, 0.46, 0.02, look.inner, 0, 0.58, 0.268); // resleting tengah
      k.geo(new THREE.TorusGeometry(0.27, 0.02, 6, 20), look.inner, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0.34, 0));
      break;
  }
  // badge logo dino kecil (identitas tim) di dada kiri
  k.geo(new THREE.CircleGeometry(0.055, 14), 0xffd23f, new THREE.Matrix4().makeTranslation(-0.17, 0.58, 0.268));
  k.ball(0.024, 0x3c9a3c, -0.173, 0.573, 0.272, 1.3, 0.8, 0.3);
  k.ball(0.013, 0x3c9a3c, -0.15, 0.597, 0.272);
}

/** Properti peran (dipegang tangan kanan saat review). */
function roleProp(k: Kit, role: RoleId, accent: number) {
  switch (role) {
    case 'aizen':
      k.box(0.3, 0.38, 0.03, 0x9a6b3f, 0, 0, 0);
      k.box(0.25, 0.3, 0.01, 0xffffff, 0, -0.01, 0.02);
      k.box(0.12, 0.05, 0.04, accent, 0, 0.18, 0.02);
      break;
    case 'rukia':
      k.geo(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 10), 0x4f8fd6, new THREE.Matrix4().makeRotationZ(Math.PI / 2));
      break;
    case 'ichigo':
      k.box(0.38, 0.26, 0.03, 0x444b55, 0, 0, 0);
      k.ball(0.05, 0x3c9a3c, 0.06, 0.03, 0.02, 1.2, 0.8, 0.3);
      k.ball(0.035, 0xffd23f, -0.08, -0.04, 0.02, 1, 1, 0.3);
      break;
    case 'urahara':
      k.geo(new THREE.TorusGeometry(0.1, 0.022, 8, 16), 0xd4a017, new THREE.Matrix4());
      k.box(0.04, 0.2, 0.04, 0x5b3a1e, 0, -0.2, 0);
      k.ball(0.09, 0xbfe9ff, 0, 0, 0, 1, 1, 0.2);
      break;
    case 'ulqiorra':
      k.box(0.26, 0.34, 0.03, 0xeeeeee, 0, 0, 0);
      k.box(0.22, 0.28, 0.01, 0x18323a, 0, 0, 0.02);
      k.ball(0.035, 0x3ddc84, 0, 0.06, 0.03);
      break;
    case 'inoue':
      k.box(0.26, 0.32, 0.06, accent, 0, 0, 0);
      k.box(0.22, 0.29, 0.065, 0xffffff, 0.02, 0, 0);
      break;
  }
}

/** Properti aktivitas (dipool per agent, cuma satu yang kelihatan). */
function activityProps(rig: Rig, hand: THREE.Bone): Record<'cup' | 'bowl' | 'console' | 'book', THREE.Bone> {
  const make = (fn: (k: Kit) => void) => {
    const b = new THREE.Bone();
    hand.add(b);
    rig.part(b, fn, false);
    return b;
  };
  return {
    cup: make((k) => {
      k.cyl(0.07, 0.06, 0.14, 0xffffff, 0, 0, 0, 10);
      k.cyl(0.062, 0.062, 0.01, 0x6b3e1e, 0, 0.065, 0, 10);
    }),
    bowl: make((k) => {
      k.cyl(0.13, 0.08, 0.1, 0xf5f0e6, 0, 0, 0, 12);
      k.cyl(0.115, 0.115, 0.01, 0xf2c94c, 0, 0.045, 0, 12);
    }),
    console: make((k) => {
      k.box(0.34, 0.15, 0.05, 0x3a3f4a, 0, 0, 0);
      k.box(0.14, 0.1, 0.01, 0x7ce0ff, 0, 0, 0.03);
      k.ball(0.03, 0xe8453c, 0.12, 0, 0.03);
      k.ball(0.03, 0xf2c230, -0.12, 0, 0.03);
    }),
    book: make((k) => {
      k.box(0.3, 0.22, 0.04, 0x4f8fd6, 0, 0, 0);
      k.box(0.28, 0.2, 0.042, 0xfaf6ea, 0.01, 0, 0);
    }),
  };
}

export interface Pose {
  readonly state: AgentState;
  /** aktivitas idle (null = di meja / jalan) */
  readonly activity: Activity | null;
  readonly seated: boolean;
  /** 0 = diam, > 0 = jalan (u/dtk) */
  readonly walking: number;
  /** detik sejak mulai melambai, null kalau nggak */
  readonly wave: number | null;
  /** detik sejak aktivitas mulai */
  readonly actT: number;
}

export interface Chibi {
  readonly group: THREE.Group;
  readonly role: RoleId;
  readonly labelAnchor: THREE.Object3D;
  /** Kapsul tap tak terlihat (1.6× tinggi). */
  readonly hit: THREE.Mesh;
  readonly body: THREE.Object3D;
  animate(t: number, p: Pose): void;
}

export function createChibi(role: RoleId): Chibi {
  const look = LOOKS[role];
  const accent = hex(ROLE_INFO[role].accent);
  const group = new THREE.Group();
  group.name = role;
  const body = new THREE.Group();
  body.scale.setScalar(1.3);
  group.add(body);
  const r = createRig();
  const rig = new THREE.Bone();
  body.add(rig);

  // badan: atasan per role + bawahan bagian pinggang (hakama/rok) + aksesori
  r.part(rig, (k) => {
    torso(k, look);
    if (look.bottom === 'hakama') k.cyl(0.29, 0.31, 0.12, look.legs, 0, 0.32, 0, 18);
    if (look.bottom === 'skirt') k.cyl(0.275, 0.31, 0.16, look.legs, 0, 0.36, 0, 18);
    accessory(k, role, accent);
  });

  const head = new THREE.Bone();
  head.position.y = HEAD_Y;
  rig.add(head);
  r.part(head, (k) => {
    k.geo(new THREE.SphereGeometry(HEAD_R, 22, 16), look.skin, new THREE.Matrix4());
    k.ball(0.07, look.skin, -HEAD_R + 0.02, -0.04, 0, 0.6, 1, 0.8); // telinga
    k.ball(0.07, look.skin, HEAD_R - 0.02, -0.04, 0, 0.6, 1, 0.8);
    if (role === 'ulqiorra') {
      k.ball(0.035, 0xffffff, -HEAD_R - 0.03, -0.06, 0.04); // earbud
      k.ball(0.035, 0xffffff, HEAD_R + 0.03, -0.06, 0.04);
    }
    hair(k, look, accent);
  });
  r.part(head, (k) => face(k, look), false);

  const wide = look.top === 'kimono' || look.top === 'coat';
  const arms: THREE.Bone[] = [];
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Bone();
    shoulder.position.set(0.31 * side, 0.74, 0);
    rig.add(shoulder);
    r.part(shoulder, (k) => {
      if (wide) k.geo(new THREE.CylinderGeometry(0.08, 0.115, 0.3, 10), look.main, new THREE.Matrix4().makeTranslation(0, -0.15, 0));
      else k.geo(new THREE.CapsuleGeometry(0.075, 0.22, 4, 8), look.main, new THREE.Matrix4().makeTranslation(0, -0.16, 0));
      const cuffR = wide ? 0.105 : 0.075;
      k.geo(new THREE.TorusGeometry(cuffR, 0.02, 4, 12), look.top === 'kimono' ? look.inner : look.belt, new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, -0.29, 0));
      k.ball(0.075, look.skin, 0, -0.34, 0);
    });
    arms.push(shoulder);
  }
  const hand = new THREE.Bone();
  hand.position.set(0, -0.4, 0.08);
  arms[1].add(hand);
  const prop = new THREE.Bone();
  hand.add(prop);
  r.part(prop, (k) => roleProp(k, role, accent), false);
  const props = activityProps(r, hand);

  const legs: THREE.Bone[] = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Bone();
    hip.position.set(0.12 * side, 0.3, 0);
    rig.add(hip);
    r.part(hip, (k) => {
      if (look.bottom === 'pants') k.geo(new THREE.CapsuleGeometry(0.085, 0.14, 4, 8), look.legs, new THREE.Matrix4().makeTranslation(0, -0.12, 0));
      else if (look.bottom === 'hakama') k.cyl(0.11, 0.15, 0.26, look.legs, 0, -0.1, 0, 12);
      else k.cyl(0.13, 0.17, 0.26, look.legs, side * -0.02, -0.1, 0, 12);
      k.ball(0.095, look.shoes, 0, -0.26, 0.04, 1, 0.6, 1.4);
      k.box(0.12, 0.03, 0.16, look.top === 'kimono' ? 0x3b2a1e : accent, 0, -0.3, 0.04); // sol (sandal kayu buat kimono)
    });
    legs.push(hip);
  }
  r.finish(body, [rig, head, ...arms, hand, prop, ...Object.values(props), ...legs]);
  for (const [i, a] of arms.entries()) a.rotation.z = (i ? 1 : -1) * 0.15;

  const labelAnchor = new THREE.Object3D();
  labelAnchor.position.y = 2.55;
  group.add(labelAnchor);
  const hit = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 1.6, 4, 8), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 1.2;
  hit.userData.role = role;
  group.add(hit);

  const phase = ROLE_INFO[role].name.length * 0.7;
  const HIDE = 1e-4;
  const vis = (b: THREE.Bone, on: boolean) => b.scale.setScalar(on ? 1 : HIDE);
  const show = (k: keyof typeof props | null) => {
    for (const [name, b] of Object.entries(props)) vis(b, name === k);
  };

  return {
    group,
    role,
    labelAnchor,
    hit,
    body,
    animate(t, p) {
      const tt = t + phase;
      const [left, right] = arms;
      // reset
      rig.position.set(0, 0, 0);
      rig.rotation.set(0, 0, 0);
      rig.scale.set(1, 1, 1);
      head.rotation.set(0, 0, 0);
      left.rotation.set(0, 0, -0.15);
      right.rotation.set(0, 0, 0.15);
      for (const l of legs) l.rotation.set(p.seated ? -1.45 : 0, 0, 0);
      if (p.seated) rig.position.y = -0.22;
      vis(prop, false);
      show(null);

      if (p.walking > 0) {
        const f = tt * p.walking * 6;
        legs[0].rotation.x = Math.sin(f) * 0.6;
        legs[1].rotation.x = -Math.sin(f) * 0.6;
        left.rotation.x = -Math.sin(f) * 0.5;
        right.rotation.x = Math.sin(f) * 0.5;
        rig.position.y = Math.abs(Math.sin(f)) * 0.05;
      } else if (p.activity) {
        const a = p.actT;
        switch (p.activity) {
          case 'main_game':
            show('console');
            left.rotation.x = right.rotation.x = -1.2;
            left.rotation.z = -0.5;
            right.rotation.z = 0.5;
            rig.rotation.z = Math.sin(tt * 2.2) * 0.08;
            head.rotation.x = 0.25;
            break;
          case 'kopi': {
            show('cup');
            const sip = Math.sin(a * 0.9) > 0.85;
            right.rotation.x = sip ? -2.3 : -1.0;
            head.rotation.x = sip ? -0.15 : 0.05;
            break;
          }
          case 'mi_instan':
            show('bowl');
            right.rotation.x = -1.3 + (a > 3 ? Math.sin(tt * 5) * 0.35 : 0);
            left.rotation.x = -1.1;
            head.rotation.x = 0.3;
            break;
          case 'ngobrol':
            left.rotation.x = -0.6 + Math.sin(tt * 3) * 0.4;
            right.rotation.x = -0.5 + Math.cos(tt * 2.6) * 0.5;
            head.rotation.z = Math.sin(tt * 1.5) * 0.1;
            rig.position.y += Math.abs(Math.sin(tt * 3)) * 0.02;
            break;
          case 'baca':
            show('book');
            left.rotation.x = right.rotation.x = -1.25;
            left.rotation.z = -0.45;
            right.rotation.z = 0.45;
            head.rotation.x = 0.35 + Math.sin(tt * 0.5) * 0.05;
            break;
          case 'peregangan':
            left.rotation.z = -2.8 + Math.sin(tt * 2) * 0.15;
            right.rotation.z = 2.8 - Math.sin(tt * 2) * 0.15;
            rig.rotation.y = Math.sin(tt * 1.6) * 0.45;
            break;
          case 'tidur':
            head.rotation.z = 0.45;
            head.rotation.x = 0.2;
            left.rotation.x = right.rotation.x = -0.4;
            rig.scale.y = 1 + Math.sin(tt * 1.2) * 0.025;
            break;
        }
      } else {
        switch (p.state) {
          case 'kerja':
            left.rotation.x = -1.1 + Math.sin(tt * 18) * 0.12;
            right.rotation.x = -1.1 + Math.cos(tt * 18) * 0.12;
            head.rotation.x = 0.12 + Math.sin(tt * 3) * 0.03;
            rig.position.y += Math.abs(Math.sin(tt * 9)) * 0.015;
            break;
          case 'review':
            left.rotation.x = -0.4;
            right.rotation.x = -1.5;
            right.rotation.z = 0.35;
            head.rotation.y = Math.sin(tt * 1.5) * 0.25;
            head.rotation.x = 0.1;
            vis(prop, true);
            break;
          case 'nunggu':
            right.rotation.z = 2.7 + Math.sin(tt * 6) * 0.25;
            rig.position.y += Math.abs(Math.sin(tt * 4)) * 0.05;
            break;
          case 'idle':
            head.rotation.z = Math.sin(tt * 1.2) * 0.06;
            break;
        }
      }
      // melambai (menimpa lengan kanan + kepala menghadap kamera)
      if (p.wave !== null) {
        right.rotation.set(0, 0, 2.5 + Math.sin(p.wave * Math.PI * 2.4) * 0.35);
        head.rotation.set(0, 0, Math.sin(p.wave * 3) * 0.08);
        show(null);
        vis(prop, false);
      }
    },
  };
}
