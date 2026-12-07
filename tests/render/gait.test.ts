import { describe, expect, it } from 'vitest';
import { createGait, GAITS, gaitFreq, HURT_LEG, MAX_LEAN } from '../../src/render/gait';

const run = (id: keyof typeof GAITS, secs: number, inp: { speed: number; turnRate?: number; limp?: number }) => {
  const g = createGait(GAITS[id]);
  const contacts: number[][] = [];
  let last;
  for (let t = 0; t < secs; t += 1 / 60) {
    const r = g.step(1 / 60, { speed: inp.speed, turnRate: inp.turnRate ?? 0, limp: inp.limp ?? 0 });
    contacts.push(r.contacts.map((c) => c.leg));
    last = r.pose;
  }
  return { contacts: contacts.flat(), pose: last!, g };
};

describe('gait prosedural', () => {
  it('frekuensi naik ikut speed (final wave 1.5x), diam = 0', () => {
    const f10 = gaitFreq(GAITS.trex, 10);
    expect(gaitFreq(GAITS.trex, 15)).toBeGreaterThan(f10);
    expect(gaitFreq(GAITS.trex, 15)).toBeLessThan(f10 * 1.5);
    expect(gaitFreq(GAITS.trex, 0)).toBe(0);
    expect(gaitFreq(GAITS.bronto, 10)).toBeLessThan(gaitFreq(GAITS.trex, 10));
  });
  it('jumlah kontak per detik = kaki x frekuensi', () => {
    const { contacts } = run('stego', 10, { speed: 10 });
    expect(contacts.length).toBeGreaterThanOrEqual(4 * 15 - 4);
    expect(contacts.length).toBeLessThanOrEqual(4 * 15 + 4);
  });
  it('biped ganti-gantian kanan kiri', () => {
    const { contacts } = run('trex', 3, { speed: 10 });
    for (let i = 1; i < contacts.length; i++) expect(contacts[i]).not.toBe(contacts[i - 1]);
  });
  it('pincang nggak ngubah frekuensi / jumlah kontak (kecepatan tetap)', () => {
    const a = run('trex', 5, { speed: 10 });
    const b = run('trex', 5, { speed: 10, limp: 1 });
    expect(b.contacts.length).toBe(a.contacts.length);
    expect(b.g.phase).toBeCloseTo(a.g.phase, 6);
  });
  it('pincang nge-lerp ~0.4 dtk, kaki sakit napak lebih pendek', () => {
    const g = createGait(GAITS.trex);
    const r = g.step(0.4, { speed: 10, turnRate: 0, limp: 1 });
    expect(r.pose.limp).toBeGreaterThan(0.9);
    let stanceHurt = 0;
    let stanceOther = 0;
    for (let i = 0; i < 600; i++) {
      const p = g.step(1 / 60, { speed: 10, turnRate: 0, limp: 1 }).pose;
      if (p.legs[HURT_LEG].stance) stanceHurt++;
      if (p.legs[1 - HURT_LEG].stance) stanceOther++;
    }
    expect(stanceHurt).toBeLessThan(stanceOther * 0.8);
  });
  it('condong belok dicap 15°', () => {
    const { pose } = run('bronto', 2, { speed: 15, turnRate: 10 });
    expect(Math.abs(pose.roll)).toBeLessThanOrEqual(MAX_LEAN + 1e-6);
    expect(pose.roll).toBeGreaterThan(MAX_LEAN * 0.9);
  });
  it('diam: nggak ada kontak, badan nggak goyang', () => {
    const { contacts, pose } = run('trex', 2, { speed: 0 });
    expect(contacts).toHaveLength(0);
    expect(pose.bodyY).toBe(0);
  });
  it('di udara: nggak ada kontak', () => {
    const g = createGait(GAITS.trex);
    let n = 0;
    for (let i = 0; i < 120; i++) n += g.step(1 / 60, { speed: 10, turnRate: 0, limp: 0, airborne: true }).contacts.length;
    expect(n).toBe(0);
  });
});
