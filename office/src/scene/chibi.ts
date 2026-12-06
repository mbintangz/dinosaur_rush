import * as THREE from 'three';
import type { AgentState, RoleId } from '../data/types';
import { ROLE_INFO } from '../data/types';
import { dinoLogo, toon } from './textures';

/**
 * Chibi original dari primitive. Semua seragam jaket hitam + logo dino,
 * beda di warna aksen (syal/kerah), model & warna rambut, dan properti.
 * Sengaja nggak meniru ciri karakter mana pun.
 */
interface Look {
  hair: number;
  skin: number;
  style: 'bob' | 'ponytail' | 'short' | 'puffs' | 'undercut' | 'buns';
}

const LOOKS: Record<RoleId, Look> = {
  aizen: { hair: 0xb8bcc6, skin: 0xf3d2b5, style: 'bob' },
  rukia: { hair: 0x7cc8f2, skin: 0xf6dcc4, style: 'ponytail' },
  ichigo: { hair: 0x26314f, skin: 0xe9c19c, style: 'short' },
  urahara: { hair: 0x2f5a3a, skin: 0xc99872, style: 'puffs' },
  ulqiorra: { hair: 0x1f8f86, skin: 0xf0d6c0, style: 'undercut' },
  inoue: { hair: 0x5a3622, skin: 0xf5d0b0, style: 'buns' },
};

const HEAD_Y = 1.2;
const HEAD_R = 0.42;

function buildHair(look: Look): THREE.Object3D {
  const g = new THREE.Group();
  const m = toon(look.hair);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(HEAD_R * 1.07, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), m);
  cap.rotation.x = -0.25;
  g.add(cap);
  const add = (geo: THREE.BufferGeometry, x: number, y: number, z: number, s = [1, 1, 1]) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.scale.set(s[0], s[1], s[2]);
    g.add(mesh);
    return mesh;
  };
  switch (look.style) {
    case 'bob': // bob rapi sebahu
      add(new THREE.SphereGeometry(0.46, 14, 10), 0, -0.1, -0.17, [1.03, 0.85, 0.9]);
      add(new THREE.BoxGeometry(0.62, 0.12, 0.2), 0, 0.22, 0.32);
      break;
    case 'ponytail': // kuncir kuda tinggi
      add(new THREE.SphereGeometry(0.16, 10, 8), 0, 0.3, -0.36);
      add(new THREE.CapsuleGeometry(0.11, 0.38, 4, 8), 0, 0.05, -0.5).rotation.x = 0.5;
      add(new THREE.BoxGeometry(0.6, 0.1, 0.18), 0, 0.24, 0.33);
      break;
    case 'short': // pendek rapi + bando aksen
      add(new THREE.BoxGeometry(0.66, 0.12, 0.22), 0, 0.22, 0.3);
      add(new THREE.TorusGeometry(0.43, 0.035, 6, 24, Math.PI), 0, 0.02, 0.02).material = toon(0xe8453c);
      break;
    case 'puffs': // dua cepol keriting di samping
      add(new THREE.SphereGeometry(0.17, 10, 8), -0.38, 0.22, -0.05);
      add(new THREE.SphereGeometry(0.17, 10, 8), 0.38, 0.22, -0.05);
      add(new THREE.SphereGeometry(0.2, 10, 8), 0, 0.38, -0.08, [1.6, 0.7, 1.2]);
      break;
    case 'undercut': // jambul miring ke samping
      add(new THREE.SphereGeometry(0.24, 12, 8), 0.1, 0.36, 0.08, [1.2, 0.55, 1.3]).rotation.z = -0.35;
      break;
    case 'buns': // dua cepol di atas
      add(new THREE.SphereGeometry(0.15, 10, 8), -0.24, 0.42, -0.05);
      add(new THREE.SphereGeometry(0.15, 10, 8), 0.24, 0.42, -0.05);
      add(new THREE.BoxGeometry(0.62, 0.1, 0.18), 0, 0.24, 0.33);
      break;
  }
  return g;
}

function buildProp(role: RoleId): THREE.Object3D {
  const g = new THREE.Group();
  const accent = new THREE.Color(ROLE_INFO[role].accent);
  const box = (w: number, h: number, d: number, c: THREE.ColorRepresentation, extra = {}) =>
    new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(c, extra));
  switch (role) {
    case 'aizen': {
      g.add(box(0.3, 0.38, 0.03, 0x9a6b3f));
      const paper = box(0.25, 0.3, 0.01, 0xffffff);
      paper.position.z = 0.02;
      g.add(paper);
      const clip = box(0.12, 0.05, 0.04, accent);
      clip.position.set(0, 0.18, 0.02);
      g.add(clip);
      break;
    }
    case 'rukia': {
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 10), toon(0x4f8fd6));
      roll.rotation.z = Math.PI / 2;
      g.add(roll);
      break;
    }
    case 'ichigo': {
      g.add(box(0.36, 0.24, 0.03, 0x444b55));
      const sticker = new THREE.Mesh(new THREE.CircleGeometry(0.06, 12), new THREE.MeshBasicMaterial({ map: dinoLogo() }));
      sticker.position.z = 0.017;
      g.add(sticker);
      break;
    }
    case 'urahara': {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 8, 16), toon(0xd4a017));
      g.add(ring);
      const glass = new THREE.Mesh(new THREE.CircleGeometry(0.09, 16), new THREE.MeshBasicMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.6 }));
      g.add(glass);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.2, 8), toon(0x5b3a1e));
      handle.position.y = -0.2;
      g.add(handle);
      break;
    }
    case 'ulqiorra': {
      g.add(box(0.26, 0.34, 0.03, 0xeeeeee));
      const screen = box(0.22, 0.28, 0.01, 0x18323a);
      screen.position.z = 0.02;
      g.add(screen);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: 0x3ddc84 }));
      led.position.set(0, 0.06, 0.03);
      led.name = 'led';
      g.add(led);
      break;
    }
    case 'inoue': {
      g.add(box(0.26, 0.32, 0.06, accent));
      const pages = box(0.22, 0.29, 0.065, 0xffffff);
      pages.position.x = 0.02;
      g.add(pages);
      break;
    }
  }
  return g;
}

export interface Chibi {
  readonly group: THREE.Group;
  readonly role: RoleId;
  readonly labelAnchor: THREE.Object3D;
  state: AgentState;
  setState(s: AgentState): void;
  /** seated = duduk (kursi/sofa) */
  animate(t: number, seated: boolean): void;
}

export function createChibi(role: RoleId): Chibi {
  const look = LOOKS[role];
  const accent = new THREE.Color(ROLE_INFO[role].accent);
  const group = new THREE.Group();
  group.name = role;
  const rig = new THREE.Group();
  const scaler = new THREE.Group();
  scaler.scale.setScalar(1.3);
  group.add(scaler);
  scaler.add(rig);

  const jacket = toon(0x1d1f24);
  const skin = toon(look.skin);

  // badan
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.28, 6, 14), jacket);
  body.position.y = 0.55;
  rig.add(body);
  const logo = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), new THREE.MeshBasicMaterial({ map: dinoLogo() }));
  logo.position.set(0.1, 0.62, 0.262);
  rig.add(logo);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 8, 18), toon(accent));
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.82;
  rig.add(scarf);

  // kepala
  const head = new THREE.Group();
  head.position.y = HEAD_Y;
  rig.add(head);
  head.add(new THREE.Mesh(new THREE.SphereGeometry(HEAD_R, 20, 16), skin));
  const eyeMat = toon(0x1a1a22);
  const shine = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), eyeMat);
    eye.scale.set(0.8, 1.15, 0.5);
    eye.position.set(0.15 * side, -0.02, HEAD_R - 0.04);
    head.add(eye);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), shine);
    hl.position.set(0.15 * side + 0.02, 0.03, HEAD_R + 0.0);
    head.add(hl);
    const blush = new THREE.Mesh(new THREE.CircleGeometry(0.05, 12), new THREE.MeshBasicMaterial({ color: 0xff9aa2, transparent: true, opacity: 0.55 }));
    blush.position.set(0.25 * side, -0.12, HEAD_R - 0.06);
    blush.rotation.y = 0.5 * side;
    head.add(blush);
  }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 10, Math.PI), eyeMat);
  mouth.rotation.z = Math.PI;
  mouth.position.set(0, -0.14, HEAD_R - 0.01);
  head.add(mouth);
  head.add(buildHair(look));

  // lengan (pivot di bahu)
  const arms: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(0.3 * side, 0.74, 0);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.22, 4, 8), jacket);
    arm.position.y = -0.16;
    shoulder.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), skin);
    hand.position.y = -0.33;
    shoulder.add(hand);
    shoulder.rotation.z = 0.15 * side;
    rig.add(shoulder);
    arms.push(shoulder);
  }
  const prop = buildProp(role);
  prop.position.set(0, -0.4, 0.08);
  arms[1].add(prop);

  // kaki
  const legs: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(0.12 * side, 0.3, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.14, 4, 8), toon(0x2b2f38));
    leg.position.y = -0.12;
    hip.add(leg);
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), toon(0xfafafa));
    shoe.scale.set(1, 0.6, 1.4);
    shoe.position.set(0, -0.26, 0.04);
    hip.add(shoe);
    rig.add(hip);
    legs.push(hip);
  }

  const labelAnchor = new THREE.Object3D();
  labelAnchor.position.y = 2.5;
  group.add(labelAnchor);

  const phase = ROLE_INFO[role].name.length * 0.7;
  const chibi: Chibi = {
    group,
    role,
    labelAnchor,
    state: 'idle',
    setState(s) {
      chibi.state = s;
    },
    animate(t, seated) {
      const tt = t + phase;
      for (const l of legs) l.rotation.x = seated ? -1.45 : 0;
      rig.position.y = seated ? -0.22 : 0;
      head.rotation.set(0, 0, 0);
      const [left, right] = arms;
      switch (chibi.state) {
        case 'kerja':
          left.rotation.x = -1.1 + Math.sin(tt * 18) * 0.12;
          right.rotation.x = -1.1 + Math.cos(tt * 18) * 0.12;
          head.rotation.x = 0.12 + Math.sin(tt * 3) * 0.03;
          rig.position.y += Math.abs(Math.sin(tt * 9)) * 0.015;
          prop.visible = false;
          break;
        case 'review':
          left.rotation.x = -0.4;
          right.rotation.x = -1.5;
          right.rotation.z = 0.35;
          head.rotation.y = Math.sin(tt * 1.5) * 0.25;
          head.rotation.x = 0.1;
          prop.visible = true;
          break;
        case 'nunggu':
          left.rotation.x = 0;
          right.rotation.x = 0;
          right.rotation.z = 2.7 + Math.sin(tt * 6) * 0.25;
          rig.position.y += Math.abs(Math.sin(tt * 4)) * 0.05;
          prop.visible = false;
          break;
        case 'idle':
          left.rotation.x = -0.3;
          right.rotation.x = -0.3;
          right.rotation.z = 0.15;
          head.rotation.z = 0.25 + Math.sin(tt * 1.2) * 0.05;
          rig.scale.y = 1 + Math.sin(tt * 1.6) * 0.02;
          prop.visible = false;
          break;
      }
      if (chibi.state !== 'review' && chibi.state !== 'nunggu') right.rotation.z = 0.15;
      if (chibi.state !== 'idle') rig.scale.y = 1;
    },
  };
  return chibi;
}
