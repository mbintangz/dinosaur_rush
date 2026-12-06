import { expect, test } from 'vitest';
import { DINOS, DINO_IDS } from '../../src/logic/dinos';
import { howToCards, nextQuality } from '../../src/ui/howTo';

test('how-to has 6 cards; BA/SA names follow the chosen dino', () => {
  for (const d of DINO_IDS) {
    const c = howToCards(d);
    expect(c).toHaveLength(6);
    expect(c.some((x) => x.title.includes(DINOS[d].baName))).toBe(true);
    expect(c.some((x) => x.title.includes(DINOS[d].saName))).toBe(true);
  }
});

test('how-to without a dino mentions all three dinos', () => {
  const text = howToCards(null).map((c) => c.title + c.text).join(' ');
  for (const n of ['Bronto', 'T-Rex', 'Stego']) expect(text).toContain(n);
  expect(howToCards(null)).toHaveLength(6);
});

test('graphics button cycles auto → high → low → auto', () => {
  expect(nextQuality('auto')).toBe('high');
  expect(nextQuality('high')).toBe('low');
  expect(nextQuality('low')).toBe('auto');
});
