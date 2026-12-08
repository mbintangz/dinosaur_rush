import { createCoinQueue, FLY_SECS, FLY_SECS_REDUCED, flyPos, type Pt } from '../logic/free/coinFly';

const MAX = 6;
/** Trail emas tipis: 3 titik di belakang tiap koin (jeda detik). */
const TRAIL = [0.035, 0.07, 0.105];

/** Koin DOM terbang dari titik layar ke counter telur. Pool 6 elemen, animasi lewat transform saja. */
export function createCoinFly(layer: HTMLElement, target: () => Pt) {
  const els = Array.from({ length: MAX }, () => {
    const e = document.createElement('div');
    e.className = 'coinfly';
    e.textContent = '🥚';
    e.hidden = true;
    layer.append(e);
    return e;
  });
  const dots = els.map(() =>
    TRAIL.map(() => {
      const d = document.createElement('div');
      d.className = 'coinfly t';
      d.hidden = true;
      layer.append(d);
      return d;
    }),
  );
  let secs = FLY_SECS;
  let q = createCoinQueue(MAX, secs);
  let froms: Pt[] = [];
  return {
    /** Koin dari titik layar `from`. false = antrian penuh (counter langsung naik). */
    launch(from: Pt, now: number): boolean {
      if (!q.push(now)) return false;
      froms.push(from);
      return true;
    },
    /** Jumlah koin yang masih di udara (counter = telur − ini). */
    get pending(): number {
      return q.flying;
    },
    update(now: number): number {
      const arrived = q.tick(now);
      froms = froms.slice(arrived);
      const to = target();
      els.forEach((e, i) => {
        const t = q.times[i];
        if (t === undefined) {
          e.hidden = true;
          for (const d of dots[i]) d.hidden = true;
          return;
        }
        const p = flyPos((now - t) / secs, froms[i], to);
        e.hidden = false;
        e.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) scale(${p.scale})`;
        dots[i].forEach((d, k) => {
          const lag = (now - t - TRAIL[k]) / secs;
          d.hidden = lag <= 0;
          if (lag <= 0) return;
          const q2 = flyPos(lag, froms[i], to);
          d.style.transform = `translate(${q2.x}px, ${q2.y}px) translate(-50%, -50%) scale(${1 - k * 0.25})`;
          d.style.opacity = String(0.8 - k * 0.25);
        });
      });
      return arrived;
    },
    setReduceMotion(on: boolean): void {
      secs = on ? FLY_SECS_REDUCED : FLY_SECS;
      this.clear();
    },
    clear(): void {
      q = createCoinQueue(MAX, secs);
      froms = [];
      for (const e of els) e.hidden = true;
      for (const d of dots.flat()) d.hidden = true;
    },
  };
}
