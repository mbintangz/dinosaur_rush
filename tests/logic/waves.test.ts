import { expect, test } from 'vitest';
import { waveAt } from '../../src/logic/waves';

test('waveAt splits in thirds', () => {
  expect(waveAt(900, 299)).toBe(0);
  expect(waveAt(900, 300)).toBe(1);
  expect(waveAt(900, 899)).toBe(2);
  expect(waveAt(900, 900)).toBe(2);
});
