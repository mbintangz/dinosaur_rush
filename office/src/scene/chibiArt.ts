import * as THREE from 'three';
import type { Activity } from '../data/idle';
import type { AgentState, RoleId } from '../data/types';
import { CHIBI_H, CHIBI_W, chibiSvg, type ChibiPose } from '../art/chibiSvg';

/** Resolusi tekstur (2× viewBox) biar tajam pas di-zoom. */
const SCALE = 2;
const cache = new Map<string, THREE.Texture | 'loading' | 'failed'>();

/** Pose gambar dari status agent. */
export function artPoseOf(state: AgentState, act: Activity | null, walking: boolean, waving: boolean): ChibiPose {
  if (waving) return 'wave';
  if (walking) return 'walk';
  if (act) return act;
  return state === 'kerja' || state === 'review' || state === 'nunggu' ? state : 'idle';
}

/**
 * Tekstur chibi original (SVG → canvas), dibikin pas pertama dibutuhkan lalu di-cache.
 * null selama masih dimuat (pemanggil tetap pakai tekstur sebelumnya).
 */
export function artTexture(role: RoleId, pose: ChibiPose): THREE.Texture | null {
  const key = `${role}/${pose}`;
  const hit = cache.get(key);
  if (hit instanceof THREE.Texture) return hit;
  if (hit) return null;
  cache.set(key, 'loading');
  const url = URL.createObjectURL(new Blob([chibiSvg(role, pose)], { type: 'image/svg+xml' }));
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = CHIBI_W * SCALE;
    c.height = CHIBI_H * SCALE;
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    cache.set(key, tex);
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    cache.set(key, 'failed');
  };
  img.src = url;
  return null;
}

/** Muat duluan pose yang paling sering kepake. */
export function preloadArt(roles: readonly RoleId[]): void {
  for (const r of roles) for (const p of ['idle', 'kerja', 'walk', 'wave'] as const) artTexture(r, p);
}
