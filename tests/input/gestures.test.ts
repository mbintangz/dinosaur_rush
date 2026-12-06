import { expect, test } from 'vitest';
import { classifyGesture, keyToCommand } from '../../src/input/gestures';

const T = (x: number, y: number, t: number) => ({ x, y, t });

test('swipes', () => {
  expect(classifyGesture(T(100, 100, 0), T(160, 105, 120))).toBe('right');
  expect(classifyGesture(T(100, 100, 0), T(40, 90, 120))).toBe('left');
  expect(classifyGesture(T(100, 100, 0), T(105, 40, 120))).toBe('jump');
  expect(classifyGesture(T(100, 100, 0), T(95, 170, 120))).toBe('duck');
});

test('tap = ba, hold = sa, in-between = null', () => {
  expect(classifyGesture(T(0, 0, 0), T(3, 3, 100))).toBe('ba');
  expect(classifyGesture(T(0, 0, 0), T(3, 3, 500))).toBe('sa');
  expect(classifyGesture(T(0, 0, 0), T(20, 0, 300))).toBeNull();
  expect(classifyGesture(T(0, 0, 0), T(3, 3, 300))).toBeNull();
});

test('keys', () => {
  expect(keyToCommand('a')).toBe('left');
  expect(keyToCommand('A')).toBe('left');
  expect(keyToCommand('ArrowRight')).toBe('right');
  expect(keyToCommand('ArrowUp')).toBe('jump');
  expect(keyToCommand('s')).toBe('duck');
  expect(keyToCommand(' ')).toBe('ba');
  expect(keyToCommand('Shift')).toBe('sa');
  expect(keyToCommand('x')).toBeNull();
});
