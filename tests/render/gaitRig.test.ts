import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createGait, GAITS } from '../../src/render/gait';
import { applyGait, landingSquash, type GaitBones } from '../../src/render/free/gaitRig';

const rigOf = (n: number): GaitBones => {
  const rig = new THREE.Bone();
  const legs = Array.from({ length: n }, (_, i) => {
    const b = new THREE.Bone();
    b.position.set(i % 2 ? -0.3 : 0.3, 0.65, i < 2 ? -0.45 : 0.5);
    return b;
  });
  return { rig, head: new THREE.Bone(), tail: new THREE.Bone(), legs };
};
const finite = (b: GaitBones) =>
  [b.rig, b.head, b.tail, ...b.legs].every((o) => [...o.position.toArray(), o.rotation.x, o.rotation.y, o.rotation.z].every(Number.isFinite));

describe('applyGait', () => {
  it('kaki 0 dan 1 beda fase (rotasi beda)', () => {
    const g = createGait(GAITS.trex);
    let pose = g.step(0.01, { speed: 10, turnRate: 0, limp: 0 }).pose;
    for (let i = 0; i < 10; i++) pose = g.step(1 / 60, { speed: 10, turnRate: 0, limp: 0 }).pose;
    const b = rigOf(2);
    applyGait(b, pose, { attackOwnsHead: false });
    expect(b.legs[0].rotation.x).not.toBeCloseTo(b.legs[1].rotation.x, 3);
  });

  it('attackOwnsHead: posisi kepala nggak diubah', () => {
    const g = createGait(GAITS.bronto);
    let pose = g.step(0.2, { speed: 10, turnRate: 0, limp: 0 }).pose;
    pose = { ...pose, headY: 0.05 };
    const b = rigOf(4);
    b.head.position.y = 1;
    applyGait(b, pose, { attackOwnsHead: true });
    expect(b.head.position.y).toBe(1);
    applyGait(b, pose, { attackOwnsHead: false });
    expect(b.head.position.y).toBeCloseTo(1.05);
  });

  it('semua nilai finite di speed 0 dan 15, termasuk belok + pincang', () => {
    for (const id of ['trex', 'bronto', 'stego'] as const)
      for (const speed of [0, 15]) {
        const g = createGait(GAITS[id]);
        const b = rigOf(GAITS[id].kind === 'biped' ? 2 : 4);
        for (let i = 0; i < 60; i++) {
          const { pose } = g.step(1 / 60, { speed, turnRate: 2, limp: 1 });
          applyGait(b, pose, { attackOwnsHead: false });
        }
        expect(finite(b)).toBe(true);
      }
  });

  it('kaki absolut: dipanggil 2x dengan pose sama hasilnya sama (nggak numpuk)', () => {
    const g = createGait(GAITS.stego);
    const { pose } = g.step(0.3, { speed: 10, turnRate: 0, limp: 0 });
    const b = rigOf(4);
    applyGait(b, pose, { attackOwnsHead: false });
    const r = b.legs.map((l) => [l.rotation.x, l.position.y]);
    applyGait(b, pose, { attackOwnsHead: false });
    expect(b.legs.map((l) => [l.rotation.x, l.position.y])).toEqual(r);
  });
});

describe('landingSquash', () => {
  it('1 → <1 → 1 dalam 0.12 dtk', () => {
    expect(landingSquash(null)).toBe(1);
    expect(landingSquash(0)).toBe(1);
    expect(landingSquash(0.06)).toBeCloseTo(0.9);
    expect(landingSquash(0.06)).toBeLessThan(1);
    expect(landingSquash(0.12)).toBe(1);
  });
});
