import type { Command } from '../logic/player';
import { createGestureTracker, keyToCommand } from './gestures';

export interface Input {
  drain(): Command[];
  dispose(): void;
}

/**
 * Glue DOM -> Command. Swipe dikirim begitu jarak cukup, SA begitu jari ditahan 350 ms
 * (timer, nggak nunggu diangkat), tap saat diangkat. Lingkaran ngisi nunjukin progres tahan.
 */
export function createInput(target: HTMLElement): Input {
  let queue: Command[] = [];
  let pointerId: number | null = null;
  let raf = 0;
  const g = createGestureTracker();

  const ring = document.createElement('div');
  ring.className = 'hold-ring';
  ring.setAttribute('aria-hidden', 'true');
  ring.innerHTML = '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" /><circle class="fill" cx="20" cy="20" r="16" pathLength="1" /></svg>';
  document.body.append(ring);
  const fill = ring.querySelector<SVGCircleElement>('.fill')!;

  const push = (c: Command | null) => c && queue.push(c);
  const frame = () => {
    raf = 0;
    if (pointerId === null) return;
    const now = performance.now();
    push(g.tick(now));
    const p = g.holdProgress(now);
    ring.classList.toggle('on', p !== null);
    if (p !== null) fill.style.strokeDashoffset = String(1 - p);
    if (g.active) raf = requestAnimationFrame(frame);
    else ring.classList.remove('on');
  };
  const stop = () => {
    pointerId = null;
    ring.classList.remove('on');
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };

  const onDown = (e: PointerEvent) => {
    if (!e.isPrimary) return; // abaikan multi-touch
    e.preventDefault();
    pointerId = e.pointerId;
    // performance.now() dipakai di tick, jadi semua waktu pakai jam yang sama
    g.down({ x: e.clientX, y: e.clientY, t: performance.now() });
    ring.style.left = `${e.clientX}px`;
    ring.style.top = `${e.clientY}px`;
    fill.style.strokeDashoffset = '1';
    if (!raf) raf = requestAnimationFrame(frame);
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerId !== pointerId) return;
    const c = g.move({ x: e.clientX, y: e.clientY, t: performance.now() });
    if (c) {
      push(c);
      ring.classList.remove('on');
    }
  };
  const onUp = (e: PointerEvent) => {
    if (e.pointerId !== pointerId) return;
    e.preventDefault();
    push(g.up({ x: e.clientX, y: e.clientY, t: performance.now() }));
    stop();
  };
  const onCancel = () => {
    g.cancel();
    stop();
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
      stop();
      ring.remove();
      target.removeEventListener('pointerdown', onDown);
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerup', onUp);
      target.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKey);
    },
  };
}
