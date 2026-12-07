import { describe, expect, it } from 'vitest';
import { cameraPose, RIG, visibleWidthAt, type Pose } from '../../src/render/free/cameraRig';

const DT = 1 / 60;
const run = (target: { x: number; z: number; heading: number }, pose: Pose, sec: number, aspect = 0.45) => {
  for (let t = 0; t < sec - 1e-9; t += DT) pose = cameraPose(target, pose, DT, aspect);
  return pose;
};

describe('cameraPose', () => {
  it('diam = stabil', () => {
    const tgt = { x: 1, z: 20, heading: 0.3 };
    const a = cameraPose(tgt, null, 0, 0.45);
    const b = run(tgt, a, 1);
    expect(b.eye.x).toBeCloseTo(a.eye.x, 6);
    expect(b.eye.z).toBeCloseTo(a.eye.z, 6);
    expect(b.yaw).toBeCloseTo(a.yaw, 6);
  });

  it('heading diputar 90°: yaw ngejar, dibatasi 180°/dtk', () => {
    const p0 = cameraPose({ x: 0, z: 0, heading: 0 }, null, 0, 0.45);
    const p = run({ x: 0, z: 0, heading: Math.PI / 2 }, p0, RIG.yawTau);
    // batas 180°/dtk → maksimal 45° dalam 0.25 dtk (lihat catatan PR soal target 63%)
    expect(p.yaw).toBeGreaterThanOrEqual((Math.PI / 4) * 0.98);
    expect(p.yaw).toBeLessThanOrEqual(Math.PI / 4 + 1e-9);
    expect(run({ x: 0, z: 0, heading: Math.PI / 2 }, p, 2).yaw).toBeCloseTo(Math.PI / 2, 2);
  });

  it('belok normal (turnRate 2.4 rad/dtk) → kamera telat ≤ 0.6 rad', () => {
    let pose = cameraPose({ x: 0, z: 0, heading: 0 }, null, 0, 0.45);
    let h = 0;
    for (let t = 0; t < 1; t += DT) {
      h += 2.4 * DT;
      pose = cameraPose({ x: 0, z: 0, heading: h }, pose, DT, 0.45);
    }
    expect(h - pose.yaw).toBeLessThan(0.6);
  });

  it('U-turn 180°: perubahan yaw ≤ 180°/dtk tiap frame', () => {
    let pose = cameraPose({ x: 0, z: 0, heading: 0 }, null, 0, 0.45);
    for (let t = 0; t < 2; t += DT) {
      const next = cameraPose({ x: 0, z: 0, heading: Math.PI - 1e-3 }, pose, DT, 0.45);
      expect(Math.abs(next.yaw - pose.yaw) / DT).toBeLessThanOrEqual(Math.PI + 1e-6);
      pose = next;
    }
  });

  it('kamera di belakang heading, look-at 3.5 u di depan dino', () => {
    const tgt = { x: 2, z: 50, heading: 0.7 };
    const p = cameraPose(tgt, null, 0, 0.45);
    expect(p.look.x).toBeCloseTo(2 + Math.sin(0.7) * 3.5);
    expect(p.look.z).toBeCloseTo(50 + Math.cos(0.7) * 3.5);
    const back = (p.eye.x - tgt.x) * Math.sin(0.7) + (p.eye.z - tgt.z) * Math.cos(0.7);
    expect(back).toBeLessThan(0);
    expect(p.eye.y).toBeGreaterThan(0);
  });

  it('aspect 0.45 & 0.75 → lebar keliatan di posisi dino ≥ 16 u', () => {
    for (const aspect of [0.45, 0.75, 1.8]) {
      const tgt = { x: 0, z: 0, heading: 0 };
      const p = cameraPose(tgt, null, 0, aspect);
      expect(visibleWidthAt(p, { x: 0, y: 0, z: 0 }, aspect)).toBeGreaterThanOrEqual(16 - 1e-6);
    }
  });
});
