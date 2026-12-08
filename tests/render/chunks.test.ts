import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildChunks, chunkFaces, parentFaces, volumeOf } from '../../src/render/free/chunks';
import type { ObstacleKind } from '../../src/logic/kinds';

const KINDS: ObstacleKind[] = ['rock', 'block', 'low', 'high'];

describe('buildChunks', () => {
  for (const kind of KINDS)
    for (const count of [3, 5, 8])
      it(`${kind} ×${count}: jumlah pas, di dalam box induk +5%, volume ≥ 80%`, () => {
        const geos = buildChunks(kind, count, 11);
        expect(geos).toHaveLength(count);
        const pf = parentFaces(kind);
        const box = new THREE.Box3().setFromPoints(pf.flatMap((f) => f.verts));
        const size = box.getSize(new THREE.Vector3()).multiplyScalar(0.05);
        box.min.sub(size);
        box.max.add(size);
        for (const g of geos) {
          g.computeBoundingBox();
          expect(box.containsBox(g.boundingBox!)).toBe(true);
          expect(g.attributes.aFace).toBeDefined();
        }
        const total = chunkFaces(kind, count, 11).reduce((v, f) => v + volumeOf(f), 0);
        expect(total).toBeGreaterThanOrEqual(0.8 * volumeOf(pf));
        expect(total).toBeLessThanOrEqual(1.02 * volumeOf(pf));
      });

  it('ada sisi patahan (aFace = 1) di tiap potong', () => {
    for (const g of buildChunks('rock', 8, 3)) expect(Array.from(g.attributes.aFace.array as Float32Array).some((v) => v === 1)).toBe(true);
  });

  it('kayu: serpih memanjang searah serat (x)', () => {
    for (const g of buildChunks('low', 5, 2)) {
      g.computeBoundingBox();
      const s = g.boundingBox!.getSize(new THREE.Vector3());
      expect(s.x).toBeGreaterThan(Math.max(s.y, s.z) * 2);
    }
  });
});
