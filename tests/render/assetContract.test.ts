import { expect, test } from 'vitest';
import { contractFiles, DINO_CLIPS, kindOf, validateAsset } from '../../src/render/assetContract';

test('valid dino passes', () => {
  expect(validateAsset('dino', { file: 'dino_trex.glb', clips: [...DINO_CLIPS], triangles: 5000 })).toEqual([]);
});
test('missing clip reported', () => {
  expect(validateAsset('dino', { file: 'dino_trex.glb', clips: ['run'], triangles: 10 })).toContain('missing clip: jump');
});
test('over budget reported', () => {
  expect(validateAsset('obstacle', { file: 'obs_land_block.glb', clips: [], triangles: 2000 })[0]).toMatch(/triangles 2000 > 1500/);
});
test('contract lists 16 files', () => {
  const f = contractFiles();
  expect(f).toHaveLength(16);
  expect(kindOf('obs_forest_rock.glb')).toBe('obstacle');
  expect(kindOf('egg.glb')).toBe('egg');
  expect(kindOf('random.glb')).toBeNull();
});
