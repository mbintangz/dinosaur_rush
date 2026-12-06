import { expect, test } from 'vitest';
import { classifyGesture, createGestureTracker, HOLD_MIN_MS, keyToCommand } from '../../src/input/gestures';

const T = (x: number, y: number, t: number) => ({ x, y, t });

test('swipes', () => {
  expect(classifyGesture(T(100, 100, 0), T(160, 105, 120))).toBe('right');
  expect(classifyGesture(T(100, 100, 0), T(40, 90, 120))).toBe('left');
  expect(classifyGesture(T(100, 100, 0), T(105, 40, 120))).toBe('jump');
  expect(classifyGesture(T(100, 100, 0), T(95, 170, 120))).toBe('duck');
});

test('tap < 350 ms = ba, ≥ 350 ms = sa, no dead zone (QA S2–5 M3)', () => {
  expect(classifyGesture(T(0, 0, 0), T(3, 3, 100))).toBe('ba');
  expect(classifyGesture(T(0, 0, 0), T(3, 3, 300))).toBe('ba');
  expect(classifyGesture(T(0, 0, 0), T(20, 0, 300))).toBe('ba');
  expect(classifyGesture(T(0, 0, 0), T(3, 3, 350))).toBe('sa');
  expect(classifyGesture(T(0, 0, 0), T(25, 5, 500))).toBe('sa');
});

test('tracker fires sa while still holding, release then does nothing', () => {
  const g = createGestureTracker();
  g.down(T(0, 0, 0));
  expect(g.tick(200)).toBeNull();
  expect(g.holdProgress(50)).toBeNull();
  expect(g.holdProgress(175)).toBeCloseTo(0.5);
  expect(g.tick(HOLD_MIN_MS)).toBe('sa');
  expect(g.tick(600)).toBeNull();
  expect(g.holdProgress(600)).toBeNull();
  expect(g.up(T(0, 0, 900))).toBeNull();
});

test('tracker: tap on release, swipe on move, one action per touch', () => {
  const g = createGestureTracker();
  g.down(T(0, 0, 0));
  expect(g.up(T(2, 2, 340))).toBe('ba');
  g.down(T(0, 0, 1000));
  expect(g.move(T(40, 0, 1050))).toBe('right');
  expect(g.move(T(80, 0, 1060))).toBeNull();
  expect(g.tick(1500)).toBeNull();
  expect(g.up(T(80, 0, 1600))).toBeNull();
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

test('slow swipe (< 30 px by 350 ms) never fires sa, reads as swipe on release (QA re-test Low)', () => {
  const g = createGestureTracker();
  g.down(T(0, 0, 0));
  expect(g.move(T(0, -14, 300))).toBeNull();
  expect(g.tick(HOLD_MIN_MS + 50)).toBeNull();
  expect(g.holdProgress(HOLD_MIN_MS + 50)).toBeNull();
  expect(g.move(T(0, -24, 500))).toBeNull();
  expect(g.up(T(0, -24, 600))).toBe('jump');
  // slides then comes back to start: no action, still no sa
  g.down(T(0, 0, 1000));
  g.move(T(15, 0, 1100));
  expect(g.tick(1500)).toBeNull();
  expect(g.up(T(3, 0, 1600))).toBeNull();
  // small jitter (< 12 px) while holding still counts as hold
  g.down(T(0, 0, 2000));
  g.move(T(6, 5, 2100));
  expect(g.tick(2000 + HOLD_MIN_MS)).toBe('sa');
});
