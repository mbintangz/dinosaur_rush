import type * as THREE from 'three';
import { createFpsSampler, nextTier } from '../../../src/render/quality';
import { isTier, OFFICE_TIERS, type Tier } from '../data/quality';
import type { Ambient } from './ambient';
import type { Lighting } from './lighting';

export type { Tier };
const KEY = 'office-tier';

/** Tier otomatis: mulai high (atau yang tersimpan / ?quality=), turun kalau rata-rata < 45 fps selama 3 dtk. */
export function createQuality(renderer: THREE.WebGLRenderer, lighting: Lighting, ambient: Ambient, forced: string | null) {
  const saved = localStorage.getItem(KEY);
  let tier: Tier = isTier(forced) ? forced : isTier(saved) ? saved : 'high';
  const auto = !isTier(forced);
  const sampler = createFpsSampler(3);
  let warm = 2; // abaikan 2 dtk pertama (loading)
  const apply = () => {
    const spec = OFFICE_TIERS[tier];
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, spec.pixelRatioCap));
    lighting.setTier(spec);
    ambient.setTier(spec);
  };
  apply();
  return {
    tier: () => tier,
    sample(dt: number) {
      if (!auto || tier === 'low' || document.hidden) return;
      if (warm > 0) {
        warm -= dt;
        return;
      }
      sampler.add(dt);
      const avg = sampler.avg();
      if (avg === null) return;
      sampler.reset();
      const next = nextTier(tier, avg);
      if (next !== tier) {
        tier = next;
        localStorage.setItem(KEY, tier);
        apply();
        console.info(`[office] ${avg.toFixed(0)} fps → tier ${tier}`);
      }
    },
  };
}
