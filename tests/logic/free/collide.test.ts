import { describe, expect, it } from 'vitest';
import { blocks, circleHitsBox, type FreeObstacle } from '../../../src/logic/free/collide';

const box = (kind: FreeObstacle['kind'], hw = 1, hd = 1): FreeObstacle => ({ id: 1, x: 0, z: 10, hw, hd, kind, wave: 0 });

describe('circleHitsBox', () => {
  it('tepi kotak', () => {
    expect(circleHitsBox(1.5, 10, 0.6, box('block'))).toBe(true);
    expect(circleHitsBox(1.7, 10, 0.6, box('block'))).toBe(false);
    expect(circleHitsBox(0, 8.5, 0.6, box('block'))).toBe(true);
  });
  it('sudut kotak pakai jarak euclid', () => {
    // sudut (1, 11); titik (1.4, 11.4) jarak ≈ 0.566 < 0.6
    expect(circleHitsBox(1.4, 11.4, 0.6, box('block'))).toBe(true);
    // titik (1.45, 11.45) jarak ≈ 0.636
    expect(circleHitsBox(1.45, 11.45, 0.6, box('block'))).toBe(false);
  });
});

describe('blocks', () => {
  it('low lolos lewat lompat, high lolos lewat sliding', () => {
    expect(blocks(box('low'), true, false)).toBe(false);
    expect(blocks(box('low'), false, true)).toBe(true);
    expect(blocks(box('high'), false, true)).toBe(false);
    expect(blocks(box('high'), true, false)).toBe(true);
    expect(blocks(box('rock'), true, true)).toBe(true);
    expect(blocks(box('block'), true, true)).toBe(true);
  });
});
