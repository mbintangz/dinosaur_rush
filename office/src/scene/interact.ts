import * as THREE from 'three';
import { ROLES, type RoleId } from '../data/types';
import type { Agents } from './agents';

const TAP_PX = 8;
const MIN_HIT_PX = 24; // radius → 48 px

/**
 * Input kamera + tap avatar. Drag > 8 px = geser (bukan tap). Tap kena kapsul tak terlihat (1.6× chibi),
 * atau dalam 24 px dari tengah avatar di layar; kalau beberapa kena, yang paling dekat kamera menang.
 * Kaca nggak ikut raycast (raycast-nya dimatiin di studio).
 */
export function createInteract(
  el: HTMLElement,
  camera: THREE.OrthographicCamera,
  agents: Agents,
  cam: { pan(dx: number, dy: number): void; zoom(): number; setZoom(z: number): void },
) {
  const pointers = new Map<number, { x: number; y: number }>();
  let pinch = 0;
  let down: { x: number; y: number; moved: boolean } | null = null;
  const cbs: ((r: RoleId) => void)[] = [];
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const v = new THREE.Vector3();

  const pick = (cx: number, cy: number): RoleId | null => {
    const r = el.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const cands = new Map<RoleId, number>();
    for (const h of ray.intersectObjects(agents.hits, false)) cands.set(h.object.userData.role as RoleId, h.distance);
    for (const role of ROLES) {
      const g = agents.list[role].chibi.group;
      if (!g.visible && !agents.list[role].skinned) continue;
      v.set(g.position.x, g.position.y + 1.2, g.position.z).project(camera);
      const sx = ((v.x + 1) / 2) * r.width + r.left;
      const sy = ((1 - v.y) / 2) * r.height + r.top;
      if (Math.hypot(sx - cx, sy - cy) <= MIN_HIT_PX && !cands.has(role)) cands.set(role, camera.position.distanceTo(g.position));
    }
    let best: RoleId | null = null;
    let bd = Infinity;
    for (const [role, d] of cands) if (d < bd) [best, bd] = [role, d];
    return best;
  };

  el.addEventListener('pointerdown', (e) => {
    el.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    down = pointers.size === 1 ? { x: e.clientX, y: e.clientY, moved: false } : null;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = Math.hypot(a.x - b.x, a.y - b.y);
    }
  });
  el.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    pointers.set(e.pointerId, cur);
    if (down && Math.hypot(cur.x - down.x, cur.y - down.y) > TAP_PX) down.moved = true;
    if (pointers.size === 1 && (!down || down.moved)) cam.pan(cur.x - prev.x, cur.y - prev.y);
    else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch > 0) cam.setZoom(cam.zoom() * (d / pinch));
      pinch = d;
    }
  });
  const up = (e: PointerEvent) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    pinch = 0;
    if (down && !down.moved && e.type === 'pointerup') {
      const role = pick(e.clientX, e.clientY);
      if (role) for (const cb of cbs) cb(role);
    }
    down = null;
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      cam.setZoom(cam.zoom() * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
    },
    { passive: false },
  );

  return {
    onTap(cb: (r: RoleId) => void) {
      cbs.push(cb);
    },
    /** Balon sapaan nggak boleh keluar layar. */
    clampBubbles(container: HTMLElement) {
      const box = container.getBoundingClientRect();
      for (const role of ROLES) {
        const s = agents.list[role].say;
        if (!s.classList.contains('on')) continue;
        s.style.translate = '0 0';
        const r = s.getBoundingClientRect();
        let dx = 0;
        let dy = 0;
        if (r.left < box.left + 4) dx = box.left + 4 - r.left;
        else if (r.right > box.right - 4) dx = box.right - 4 - r.right;
        if (r.top < box.top + 4) dy = box.top + 4 - r.top;
        s.style.translate = `${dx}px ${dy}px`;
      }
    },
  };
}
