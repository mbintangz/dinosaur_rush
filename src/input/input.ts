import type { Command } from '../logic/player';
import { classifyGesture, classifySwipe, keyToCommand, type Touch1 } from './gestures';

export interface Input {
  drain(): Command[];
  dispose(): void;
}

/**
 * Glue DOM -> Command. Swipe langsung dikirim begitu jarak cukup (nggak nunggu jari diangkat)
 * supaya terasa responsif; tap/hold dinilai saat jari diangkat.
 */
export function createInput(target: HTMLElement): Input {
  let queue: Command[] = [];
  let start: (Touch1 & { id: number }) | null = null;
  let swiped = false;

  const onDown = (e: PointerEvent) => {
    if (!e.isPrimary) return; // abaikan multi-touch
    e.preventDefault();
    start = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp };
    swiped = false;
  };
  const onMove = (e: PointerEvent) => {
    if (!start || e.pointerId !== start.id || swiped) return;
    const c = classifySwipe(e.clientX - start.x, e.clientY - start.y);
    if (c) {
      queue.push(c);
      swiped = true;
    }
  };
  const onUp = (e: PointerEvent) => {
    if (!start || e.pointerId !== start.id) return;
    e.preventDefault();
    if (!swiped) {
      const c = classifyGesture(start, { x: e.clientX, y: e.clientY, t: e.timeStamp });
      if (c) queue.push(c);
    }
    start = null;
  };
  const onCancel = () => {
    start = null;
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.repeat) return;
    const c = keyToCommand(e.key);
    if (c) {
      e.preventDefault();
      queue.push(c);
    }
  };

  target.addEventListener('pointerdown', onDown);
  target.addEventListener('pointermove', onMove);
  target.addEventListener('pointerup', onUp);
  target.addEventListener('pointercancel', onCancel);
  window.addEventListener('keydown', onKey);

  return {
    drain() {
      const out = queue;
      queue = [];
      return out;
    },
    dispose() {
      target.removeEventListener('pointerdown', onDown);
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerup', onUp);
      target.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKey);
    },
  };
}
