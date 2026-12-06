import { expect, test } from 'vitest';
import { GREETINGS, pickGreeting, WAITING_GREETING } from '../../office/src/data/greetings';
import { ROLES } from '../../office/src/data/types';

test('never repeats last greeting', () => {
  for (let i = 0; i < 200; i++) expect(pickGreeting('ichigo', 'kerja', GREETINGS.ichigo[0], Math.random)).not.toBe(GREETINGS.ichigo[0]);
});
test('nunggu uses waiting greeting', () => {
  expect(pickGreeting('rukia', 'nunggu', null, () => 0)).toBe(WAITING_GREETING);
});
test('every role has 3 greetings', () => {
  for (const r of ROLES) expect(GREETINGS[r]).toHaveLength(3);
});
test('rnd = 0.999 stays in range', () => {
  expect(GREETINGS.aizen).toContain(pickGreeting('aizen', 'idle', null, () => 0.9999));
});
