import { expect, test } from 'vitest';
import { CONFIG } from '../../src/logic/config';
import { STAGES, STAGE_ORDER, isStageId } from '../../src/logic/stages';

test('lengths give 90/135/180 s at runSpeed', () => {
  expect(STAGES.land.length / CONFIG.runSpeed).toBe(90);
  expect(STAGES.dirt.length / CONFIG.runSpeed).toBe(135);
  expect(STAGES.forest.length / CONFIG.runSpeed).toBe(180);
});

test('recommendations', () => {
  expect([STAGES.land.recommended, STAGES.dirt.recommended, STAGES.forest.recommended]).toEqual(['bronto', 'trex', 'stego']);
});

test('stage order and id guard', () => {
  expect(STAGE_ORDER).toEqual(['tutorial', 'land', 'dirt', 'forest']);
  expect(isStageId('dirt')).toBe(true);
  expect(isStageId('moon')).toBe(false);
});
