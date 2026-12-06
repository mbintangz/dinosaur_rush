import { expect, test } from 'vitest';
import { CONFIG } from '../../src/logic/config';
import { createGame } from '../../src/logic/game';
import { STAGES, STAGE_ORDER, isStageId } from '../../src/logic/stages';
import { generateTrack } from '../../src/logic/track';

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

test('dirt rock share ≈ 40% (±8) over 200 seeds', () => {
  const all = Array.from({ length: 200 }, (_, i) => generateTrack(i + 1, STAGES.dirt.length, STAGES.dirt)).flat();
  const r = all.filter((o) => o.kind === 'rock').length / all.length;
  expect(r).toBeGreaterThan(0.32);
  expect(r).toBeLessThan(0.48);
});

test('forest keeps fairness (500 seeds): ≥1 free lane, unique lanes, gap ≥ 8, margins', () => {
  for (let s = 1; s <= 500; s++) {
    const track = generateTrack(s, 1800, STAGES.forest);
    const rows = [...Map.groupBy(track, (o) => o.z).entries()].sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < rows.length; i++) {
      const [z, row] = rows[i];
      expect(row.length).toBeLessThanOrEqual(2);
      expect(new Set(row.map((o) => o.lane)).size).toBe(row.length);
      expect(z).toBeGreaterThanOrEqual(30);
      expect(z).toBeLessThanOrEqual(1770);
      if (i > 0) expect(z - rows[i - 1][0]).toBeGreaterThanOrEqual(8);
    }
  }
});

const doubleRows = (opts: Parameters<typeof generateTrack>[2], length: number) => {
  let n = 0;
  for (let s = 1; s <= 100; s++)
    for (const row of Map.groupBy(generateTrack(s, length, opts), (o) => o.z).values()) if (row.length === 2) n++;
  return n;
};

test('forest has a higher double-row share than land', () => {
  const rowCount = (opts: Parameters<typeof generateTrack>[2], length: number) => {
    let n = 0;
    for (let s = 1; s <= 100; s++) n += Map.groupBy(generateTrack(s, length, opts), (o) => o.z).size;
    return n;
  };
  const forest = doubleRows(STAGES.forest, 1800) / rowCount(STAGES.forest, 1800);
  const land = doubleRows(STAGES.land, 900) / rowCount(STAGES.land, 900);
  expect(forest).toBeGreaterThan(land);
});

test('createGame(…, "dirt") uses dirt length and same track on retry', () => {
  const g = createGame(5, undefined, 'trex', 'dirt');
  expect(g.stageId).toBe('dirt');
  expect(g.stageLength).toBe(1350);
  expect(g.obstacles).toEqual(createGame(5, undefined, 'trex', 'dirt').obstacles);
  expect(createGame(5, 300, 'trex', 'dirt').stageLength).toBe(300);
});

test('land defaults match the pre-stage generator', () => {
  expect(createGame(9).obstacles).toEqual(generateTrack(9, 900));
});
