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
  expect(classifyGesture(T(0, 0, 0), T(15, 0, 300))).toBe('ba');
  expect(classifyGesture(T(0, 0, 0), T(3, 3, 350))).toBe('sa');
  expect(classifyGesture(T(0, 0, 0), T(8, 5, 500))).toBe('sa');
  // Sprint 7 Task 1: geser pelan 25 px bukan SA lagi
  expect(classifyGesture(T(0, 0, 0), T(25, 5, 500))).toBe('right');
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

test('Sprint 7 T1: slow swipe right 40px over 600ms → right, never sa', () => {
  const g = createGestureTracker();
  g.down(T(0, 0, 0));
  expect(g.move(T(14, 0, 200))).toBeNull();
  expect(g.tick(HOLD_MIN_MS + 10)).toBeNull();
  expect(g.holdProgress(HOLD_MIN_MS + 10)).toBeNull();
  expect(g.move(T(28, 0, 450))).toBeNull();
  expect(g.tick(500)).toBeNull();
  expect(g.up(T(40, 0, 600))).toBe('right');
});

test('Sprint 7 T1: slow swipe up 25px over 500ms → jump', () => {
  const g = createGestureTracker();
  g.down(T(0, 0, 0));
  g.move(T(0, -13, 200));
  expect(g.tick(400)).toBeNull();
  expect(g.up(T(0, -25, 500))).toBe('jump');
});

test('Sprint 7 T1: hold still 400ms with ≤12px jitter → sa at tick', () => {
  const g = createGestureTracker();
  g.down(T(0, 0, 0));
  g.move(T(8, 8, 100));
  expect(g.tick(HOLD_MIN_MS)).toBe('sa');
  expect(g.up(T(8, 8, 400))).toBeNull();
});

test('Sprint 7 T1: drag 15px over 500ms → nothing; fast tap 100ms → ba', () => {
  const g = createGestureTracker();
  g.down(T(0, 0, 0));
  g.move(T(15, 0, 200));
  expect(g.tick(400)).toBeNull();
  expect(g.up(T(15, 0, 500))).toBeNull();
  g.down(T(0, 0, 1000));
  expect(g.up(T(1, 1, 1100))).toBe('ba');
});
