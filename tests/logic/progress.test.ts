import { expect, test } from 'vitest';
import {
  applyResult,
  CORRUPT_KEY,
  corruptKey,
  saveIsNewer,
  isDinoUnlocked,
  isStageUnlocked,
  loadSave,
  SAVE_KEY,
  totalStars,
  writeSave,
  type KV,
} from '../../src/logic/progress';

const memKV = (init: Record<string, string> = {}): KV & { data: Map<string, string> } => {
  const data = new Map(Object.entries(init));
  return { data, get: (k) => data.get(k) ?? null, set: (k, v) => void data.set(k, v), remove: (k) => void data.delete(k) };
};

test('fresh save', () => {
  const s = loadSave(memKV());
  expect(totalStars(s)).toBe(0);
  expect(isStageUnlocked(s, 'land')).toBe(true);
  expect(isStageUnlocked(s, 'tutorial')).toBe(true);
  expect(isStageUnlocked(s, 'dirt')).toBe(false);
  expect(isDinoUnlocked(s, 'bronto')).toBe(true);
  expect(isDinoUnlocked(s, 'trex')).toBe(false);
});

test('corrupt json → fresh + backup', () => {
  const kv = memKV({ [SAVE_KEY]: '{bad' });
  const s = loadSave(kv);
  expect(totalStars(s)).toBe(0);
  expect(JSON.parse(kv.get(CORRUPT_KEY)!)).toMatchObject({ raw: '{bad' });
});

test('L3: corrupt backups keep 3 timestamped slots', () => {
  const kv = memKV({});
  for (let i = 1; i <= 4; i++) {
    kv.set(SAVE_KEY, `{bad${i}`);
    loadSave(kv, () => `t${i}`);
  }
  expect([0, 1, 2].map((i) => JSON.parse(kv.get(corruptKey(i))!))).toEqual([
    { at: 't4', raw: '{bad4' },
    { at: 't3', raw: '{bad3' },
    { at: 't2', raw: '{bad2' },
  ]);
  expect(kv.get(corruptKey(3))).toBeNull();
});

test('L2: save from a newer version is never overwritten', () => {
  const newer = JSON.stringify({ version: 2, stars: {} });
  const kv = memKV({ [SAVE_KEY]: newer });
  expect(saveIsNewer(kv)).toBe(true);
  const s = loadSave(kv);
  expect(totalStars(s)).toBe(0);
  writeSave(kv, s);
  expect(kv.get(SAVE_KEY)).toBe(newer);
  expect(kv.get(CORRUPT_KEY)).toBeNull();
});

test('wrong shapes inside a valid json do not crash', () => {
  const kv = memKV({ [SAVE_KEY]: JSON.stringify({ version: 1, stars: { land: 'x', dirt: [true, 1, true] }, lastDino: 'raptor', bestEggs: { land: -3 } }) });
  const s = loadSave(kv);
  expect(s.stars.land).toEqual([false, false, false, false, false]);
  expect(s.stars.dirt).toEqual([true, false, true, false, false]);
  expect(s.lastDino).toBe('bronto');
  expect(s.bestEggs.land).toBe(0);
  expect(loadSave(memKV({ [SAVE_KEY]: '[]' })).version).toBe(1);
  expect(loadSave(memKV({ [SAVE_KEY]: 'null' })).version).toBe(1);
});

test('migrates old keys then removes them', () => {
  const kv = memKV({ 'dr.dino': 'trex', 'dr.tutorialDone': '1' });
  const s = loadSave(kv);
  expect(s.lastDino).toBe('trex');
  expect(s.tutorialDone).toBe(true);
  expect(kv.get('dr.dino')).toBeNull();
  expect(kv.get('dr.tutorialDone')).toBeNull();
  expect(loadSave(kv)).toEqual(s);
});

test('stars are best-ever', () => {
  let s = applyResult(loadSave(memKV()), 'land', [true, true, true, false, false], 40).save;
  s = applyResult(s, 'land', [true, false, false, true, false], 10).save;
  expect(s.stars.land).toEqual([true, true, true, true, false]);
  expect(s.bestEggs.land).toBe(40);
});

test('crossing 3★ unlocks dirt and trex in one result', () => {
  const r = applyResult(loadSave(memKV()), 'land', [true, true, true, false, false], 40);
  expect(r.newStars).toEqual([0, 1, 2]);
  expect(r.unlocked).toEqual(expect.arrayContaining([{ type: 'stage', id: 'dirt' }, { type: 'dino', id: 'trex' }]));
  expect(r.unlocked).toHaveLength(2);
});

test('save round-trips', () => {
  const kv = memKV();
  const s = applyResult(loadSave(kv), 'dirt', [true, false, true, false, true], 55).save;
  writeSave(kv, s);
  expect(loadSave(kv)).toEqual(s);
});

test('old S5 save without settings loads with defaults', () => {
  const s = loadSave(
    memKV({
      'dr.save.v1': JSON.stringify({
        version: 1,
        stars: { land: [false, false, false, false, false], dirt: [false, false, false, false, false], forest: [false, false, false, false, false] },
        tutorialDone: false,
        lastDino: 'bronto',
        bestEggs: { land: 0, dirt: 0, forest: 0 },
      }),
    }),
  );
  expect(s.settings).toEqual({ music: true, sfx: true, quality: 'auto', reduceMotion: false, leftHanded: false });
});

test('settings round-trip and keep stars', () => {
  const kv = memKV();
  let s = applyResult(loadSave(kv), 'land', [true, false, false, false, false], 3).save;
  s = { ...s, settings: { music: false, sfx: true, quality: 'auto', tier: 'mid' } };
  writeSave(kv, s);
  const back = loadSave(kv);
  expect(back.settings).toEqual({ music: false, sfx: true, quality: 'auto', tier: 'mid', reduceMotion: false, leftHanded: false });
  expect(back.stars.land[0]).toBe(true);
});

test('S13: setting kidal/kurangi goyang aman kalau bukan boolean, round-trip', () => {
  const kv = memKV({
    'dr.save.v1': JSON.stringify({ version: 1, stars: { land: [true, true, true, true, true] }, settings: { reduceMotion: 'ya', leftHanded: 1 } }),
  });
  const s = loadSave(kv);
  expect(s.settings.reduceMotion).toBe(false);
  expect(s.settings.leftHanded).toBe(false);
  writeSave(kv, { ...s, settings: { ...s.settings, leftHanded: true, reduceMotion: true } });
  const back = loadSave(kv);
  expect(back.settings.leftHanded).toBe(true);
  expect(back.settings.reduceMotion).toBe(true);
});

test('S13: save lama dengan bintang useDino (slot 5) tetap kehitung', () => {
  const s = loadSave(memKV({ 'dr.save.v1': JSON.stringify({ version: 1, stars: { land: [true, true, true, true, true] } }) }));
  expect(totalStars(s)).toBe(5);
});
