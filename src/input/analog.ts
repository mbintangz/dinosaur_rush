import type { FreeAction } from '../logic/free/mover';

export type { FreeAction };

export interface Touch1 {
  readonly x: number;
  readonly y: number;
  /** ms */
  readonly t: number;
}

export const ANALOG_RADIUS_PX = 56;
export const ANALOG_DEADZONE = 0.15;
export const FLICK_MS = 180;
export const FLICK_PX = 36;
export const FLICK_COOLDOWN_MS = 300;
/** Kotak pojok kanan bawah buat tombol BA/SA. Analog nggak pernah mulai di sini. */
export const BUTTON_ZONE = { w: 120, h: 200 } as const;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export interface View {
  w: number;
  h: number;
}

/**
 * Joystick mengambang satu jempol (pure). ax = belok, flick atas/bawah = lompat/sliding.
 * Riwayat gerak disimpan selama FLICK_MS; geser pelan nggak pernah jadi flick.
 */
export function createAnalogTracker(view: View, opts: { leftHanded?: boolean } = {}) {
  let v = view;
  let left = opts.leftHanded === true;
  let origin: { x: number; y: number } | null = null;
  let ax = 0;
  let hist: Touch1[] = [];
  let lastFlick = -Infinity;

  const flick = (p: Touch1): FreeAction | null => {
    hist.push(p);
    while (hist.length > 1 && p.t - hist[0].t > FLICK_MS) hist.shift();
    const h0 = hist[0];
    const dx = p.x - h0.x;
    const dy = p.y - h0.y;
    if (Math.abs(dy) < FLICK_PX || Math.abs(dy) <= 1.5 * Math.abs(dx) || p.t - lastFlick < FLICK_COOLDOWN_MS) return null;
    lastFlick = p.t;
    hist = [p];
    if (origin) origin.y = p.y;
    return dy < 0 ? 'jump' : 'slide';
  };

  return {
    get active() {
      return origin !== null;
    },
    get ax() {
      return ax;
    },
    get origin() {
      return origin;
    },
    resize(next: View) {
      v = next;
    },
    /** Kidal: tombol BA/SA (dan zonanya) pindah ke kiri bawah. */
    setLeftHanded(on: boolean) {
      left = on;
    },
    inButtonZone(x: number, y: number) {
      return (left ? x <= BUTTON_ZONE.w : x >= v.w - BUTTON_ZONE.w) && y >= v.h - BUTTON_ZONE.h;
    },
    down(p: Touch1): void {
      if (this.inButtonZone(p.x, p.y)) return;
      const R = ANALOG_RADIUS_PX;
      origin = { x: clamp(p.x, R, Math.max(R, v.w - R)), y: clamp(p.y, R, Math.max(R, v.h - R)) };
      ax = 0;
      hist = [p];
    },
    move(p: Touch1): FreeAction | null {
      if (!origin) return null;
      const R = ANALOG_RADIUS_PX;
      const dx = p.x - origin.x;
      const dy = p.y - origin.y;
      const len = Math.hypot(dx, dy);
      // jari keluar radius → titik asal ikut ditarik
      if (len > R) {
        origin.x = p.x - (dx / len) * R;
        origin.y = p.y - (dy / len) * R;
      }
      const raw = clamp((p.x - origin.x) / R, -1, 1);
      ax = Math.abs(raw) < ANALOG_DEADZONE ? 0 : raw;
      return flick(p);
    },
    up(p: Touch1): FreeAction | null {
      if (!origin) return null;
      const a = flick(p);
      this.cancel();
      return a;
    },
    cancel(): void {
      origin = null;
      ax = 0;
      hist = [];
    },
  };
}

export type AnalogTracker = ReturnType<typeof createAnalogTracker>;

export const KEY_ACTION: Record<string, FreeAction> = {
  ' ': 'jump',
  Spacebar: 'jump',
  ArrowDown: 'slide',
  c: 'slide',
  C: 'slide',
  s: 'slide',
  S: 'slide',
  j: 'ba',
  J: 'ba',
  k: 'sa',
  K: 'sa',
};

export interface AnalogInput {
  read(): { active: boolean; ax: number; actions: FreeAction[] };
  /** Ring meter SA, 0..1. Redup kalau belum penuh. */
  setMeter(v: number): void;
  setLeftHanded(on: boolean): void;
  dispose(): void;
}

/** Glue DOM: joystick di canvas, tombol BA/SA di pojok kanan bawah (kidal: kiri bawah), keyboard PC. */
export function createAnalogInput(target: HTMLElement, opts: { leftHanded?: boolean } = {}): AnalogInput {
  const tr = createAnalogTracker({ w: innerWidth, h: innerHeight }, opts);
  let actions: FreeAction[] = [];
  let pointerId: number | null = null;
  const held = new Set<string>();

  const stick = document.createElement('div');
  stick.className = 'analog';
  stick.setAttribute('aria-hidden', 'true');
  stick.innerHTML = '<i></i>';
  const knob = stick.firstElementChild as HTMLElement;

  const pad = document.createElement('div');
  pad.className = 'act-pad';
  pad.innerHTML =
    '<button id="btn-sa" type="button" aria-label="Serangan spesial"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" pathLength="1"/><circle class="fill" cx="20" cy="20" r="17" pathLength="1"/></svg>SA</button>' +
    '<button id="btn-ba" type="button" aria-label="Serangan dasar">BA</button>';
  pad.classList.toggle('left', opts.leftHanded === true);
  document.body.append(stick, pad);
  const saBtn = pad.querySelector<HTMLButtonElement>('#btn-sa')!;
  const saFill = saBtn.querySelector<SVGCircleElement>('.fill')!;

  const push = (a: FreeAction | null) => a && actions.push(a);
  const show = () => {
    const o = tr.origin;
    stick.classList.toggle('on', o !== null);
    if (!o) return;
    stick.style.left = `${o.x}px`;
    stick.style.top = `${o.y}px`;
  };
  const now = () => performance.now();

  const onDown = (e: PointerEvent) => {
    if (!e.isPrimary) return;
    e.preventDefault();
    tr.down({ x: e.clientX, y: e.clientY, t: now() });
    if (!tr.active) return;
    pointerId = e.pointerId;
    knob.style.transform = '';
    show();
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerId !== pointerId) return;
    push(tr.move({ x: e.clientX, y: e.clientY, t: now() }));
    show();
    const o = tr.origin;
    if (o) knob.style.transform = `translate(${e.clientX - o.x}px,${e.clientY - o.y}px)`;
  };
  const onUp = (e: PointerEvent) => {
    if (e.pointerId !== pointerId) return;
    push(tr.up({ x: e.clientX, y: e.clientY, t: now() }));
    pointerId = null;
    show();
  };
  const onCancel = () => {
    tr.cancel();
    pointerId = null;
    show();
  };
  const onBtn = (a: FreeAction) => (e: PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    actions.push(a);
  };
  const onBa = onBtn('ba');
  const onSa = onBtn('sa');
  const onKeyDown = (e: KeyboardEvent) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (['ArrowUp', 'w', 'ArrowLeft', 'a', 'ArrowRight', 'd'].includes(k)) {
      held.add(k);
      e.preventDefault();
      return;
    }
    if (e.repeat) return;
    const a = KEY_ACTION[e.key];
    if (a) {
      e.preventDefault();
      actions.push(a);
    }
  };
  const onKeyUp = (e: KeyboardEvent) => held.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  const onBlur = () => held.clear();
  const onResize = () => tr.resize({ w: innerWidth, h: innerHeight });

  target.addEventListener('pointerdown', onDown);
  target.addEventListener('pointermove', onMove);
  target.addEventListener('pointerup', onUp);
  target.addEventListener('pointercancel', onCancel);
  pad.querySelector('#btn-ba')!.addEventListener('pointerdown', onBa as EventListener);
  saBtn.addEventListener('pointerdown', onSa as EventListener);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  window.addEventListener('resize', onResize);

  return {
    read() {
      const left = held.has('ArrowLeft') || held.has('a');
      const right = held.has('ArrowRight') || held.has('d');
      const keyAx = (right ? 1 : 0) - (left ? 1 : 0);
      const keyActive = keyAx !== 0 || held.has('ArrowUp') || held.has('w');
      const out = { active: tr.active || keyActive, ax: tr.active ? tr.ax : keyAx, actions };
      actions = [];
      return out;
    },
    setMeter(v) {
      const m = Math.min(1, Math.max(0, v));
      saFill.style.strokeDashoffset = String(1 - m);
      saBtn.classList.toggle('ready', m >= 1);
    },
    setLeftHanded(on) {
      tr.setLeftHanded(on);
      pad.classList.toggle('left', on);
    },
    dispose() {
      target.removeEventListener('pointerdown', onDown);
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerup', onUp);
      target.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onResize);
      stick.remove();
      pad.remove();
    },
  };
}
