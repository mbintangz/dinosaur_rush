import { expect, test } from 'vitest';
import { precacheList } from '../../tools/precache';

const files = ['index.html', 'assets/game-abc.js', 'assets/quality-x.js', 'assets/game-abc.js.map', 'office/index.html', 'assets/office-123.js', 'assets/office-9.css', 'assets/dino_bronto.glb', 'manifest.webmanifest', 'sw.js', 'precache.json'];

test('excludes office page + its chunks, source maps, sw itself', () => {
  const { urls } = precacheList(files);
  expect(urls).toContain('./');
  expect(urls).toContain('./assets/game-abc.js');
  expect(urls).toContain('./assets/quality-x.js');
  expect(urls).toContain('./assets/dino_bronto.glb');
  expect(urls.some((u) => u.includes('office'))).toBe(false);
  expect(urls.some((u) => u.endsWith('.map'))).toBe(false);
  expect(urls).not.toContain('./sw.js');
  expect(urls).not.toContain('./precache.json');
});

test('id is stable for the same list (any order) and changes when the list changes', () => {
  const a = precacheList(files).id;
  expect(precacheList([...files].reverse()).id).toBe(a);
  expect(precacheList([...files, 'assets/game-new.js']).id).not.toBe(a);
  expect(a).toMatch(/^[0-9a-f]{8}$/);
});

test('same names but different content → different id (GLB updated in place)', () => {
  const v1 = precacheList(files, (f) => (f.endsWith('.glb') ? 'aaa' : 'x'));
  const v2 = precacheList(files, (f) => (f.endsWith('.glb') ? 'bbb' : 'x'));
  expect(v2.id).not.toBe(v1.id);
  expect(v2.urls).toEqual(v1.urls);
  expect(precacheList(files, () => 'x').id).toBe(precacheList([...files].reverse(), () => 'x').id);
});
