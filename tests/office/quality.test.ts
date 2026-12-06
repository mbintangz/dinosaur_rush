import { expect, test } from 'vitest';
import { OFFICE_TIERS } from '../../office/src/data/quality';

test('tier specs per spec v3', () => {
  expect(OFFICE_TIERS.high.shadows).toBe(true);
  expect(OFFICE_TIERS.high.pointLights).toBeLessThanOrEqual(4);
  expect(OFFICE_TIERS.mid).toMatchObject({ shadows: false, pointLights: 3 });
  expect(OFFICE_TIERS.low).toMatchObject({ shadows: false, pointLights: 0, decor: 0.5, ambient: false, pixelRatioCap: 1 });
});
