import * as THREE from 'three';
import { toon } from './materials';

export interface DinoView {
  readonly group: THREE.Group;
  /** t = waktu (detik), running = kaki bergerak, ducking = badan merunduk, flash = efek kena. */
  animate(t: number, opts: { ducking: boolean; airborne: boolean; flash: boolean; blink: boolean }): void;
}

/** Bronto placeholder dari primitive (aset asli glTF masuk di Sprint 6). Menghadap -z. */
export function createDino(): DinoView {
  const group = new THREE.Group();
  const body = toon(0x6cc04a);
  const belly = toon(0xc9ec7a);
  const dark = toon(0x2b3a1e);
  const mats = [body, belly];

  const rig = new THREE.Group(); // bagian yang ikut merunduk
  group.add(rig);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 0.9, 6, 12), body);
  torso.rotation.x = Math.PI / 2;
  torso.position.y = 0.95;
  rig.add(torso);

  const tummy = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), belly);
  tummy.scale.set(0.95, 0.7, 1.3);
  tummy.position.set(0, 0.72, 0);
  rig.add(tummy);

  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 1.15, -0.55);
  rig.add(neckPivot);
  const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.9, 4, 10), body);
  neck.position.set(0, 0.45, -0.18);
  neck.rotation.x = -0.4;
  neckPivot.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.95, -0.45);
  neckPivot.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), body);
  skull.scale.set(1, 0.9, 1.25);
  head.add(skull);
  for (const side of [-1, 1]) {
    const eyeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), toon(0xffffff));
    eyeWhite.position.set(0.2 * side, 0.1, -0.15);
    head.add(eyeWhite);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), dark);
    pupil.position.set(0.25 * side, 0.12, -0.2);
    head.add(pupil);
  }

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.5, 10), body);
  tail.rotation.x = -Math.PI / 2 - 0.25;
  tail.position.set(0, 0.85, 1.25);
  rig.add(tail);

  const legs: THREE.Group[] = [];
  for (const [x, z] of [
    [-0.32, -0.4],
    [0.32, -0.4],
    [-0.32, 0.4],
    [0.32, 0.4],
  ]) {
    const hip = new THREE.Group();
    hip.position.set(x, 0.65, z);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.6, 10), body);
    leg.position.y = -0.3;
    hip.add(leg);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), belly);
    foot.scale.set(1, 0.55, 1.2);
    foot.position.set(0, -0.6, -0.04);
    hip.add(foot);
    group.add(hip);
    legs.push(hip);
  }

  const red = new THREE.Color(0xff3b3b);
  const baseColors = mats.map((m) => m.color.clone());

  return {
    group,
    animate(t, { ducking, airborne, flash, blink }) {
      const stride = airborne ? 0.6 : Math.sin(t * 14) * 0.7;
      legs.forEach((leg, i) => {
        leg.rotation.x = airborne ? (i < 2 ? -0.6 : 0.6) : (i === 0 || i === 3 ? stride : -stride);
      });
      const targetNeck = ducking ? 1.15 : 0;
      neckPivot.rotation.x += (targetNeck - neckPivot.rotation.x) * 0.3;
      const targetSquash = ducking ? 0.72 : 1;
      rig.scale.y += (targetSquash - rig.scale.y) * 0.3;
      rig.position.y = airborne || ducking ? 0 : Math.abs(Math.sin(t * 14)) * 0.06;
      tail.rotation.y = Math.sin(t * 7) * 0.25;
      mats.forEach((m, i) => (flash ? m.color.copy(red) : m.color.copy(baseColors[i])));
      group.visible = !blink;
    },
  };
}
