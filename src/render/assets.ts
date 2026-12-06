import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { kindOf, validateAsset } from './assetContract';

export type LoadedAsset = THREE.Group & { animations: THREE.AnimationClip[] };

const loaded = new Map<string, LoadedAsset>();
const failed = new Set<string>();
let manifest: Set<string> | null = null;
const BASE = 'assets/';

export function countTriangles(root: THREE.Object3D): number {
  let n = 0;
  root.traverse((o) => {
    const g = (o as THREE.Mesh).geometry;
    if (!g) return;
    n += (g.index ? g.index.count : (g.attributes.position?.count ?? 0)) / 3;
  });
  return Math.round(n);
}

async function loadManifest(): Promise<Set<string>> {
  if (manifest) return manifest;
  try {
    const r = await fetch(`${BASE}manifest.json`);
    const j = (await r.json()) as { files?: { file: string }[] };
    manifest = new Set((j.files ?? []).map((f) => f.file));
  } catch {
    manifest = new Set();
  }
  return manifest;
}

/**
 * Muat aset glTF (yang ada di manifest). Yang hilang / rusak / melanggar kontrak di-skip + console.warn;
 * game tetap jalan pakai model kode.
 */
export async function loadAssets(names: readonly string[]): Promise<Map<string, LoadedAsset>> {
  const have = await loadManifest();
  const loader = new GLTFLoader();
  const todo = names.filter((n) => !loaded.has(n) && !failed.has(n));
  await Promise.allSettled(
    todo.map(async (file) => {
      const kind = kindOf(file);
      if (!have.has(file) || !kind) {
        failed.add(file);
        return;
      }
      try {
        const gltf = await loader.loadAsync(BASE + file);
        const root = gltf.scene as LoadedAsset;
        root.animations = gltf.animations;
        const problems = validateAsset(kind, { file, clips: gltf.animations.map((a) => a.name), triangles: countTriangles(root) });
        if (problems.length) {
          console.warn(`[assets] ${file} dilewati, pakai model bawaan: ${problems.join('; ')}`);
          failed.add(file);
          return;
        }
        loaded.set(file, root);
      } catch (e) {
        console.warn(`[assets] ${file} gagal dimuat, pakai model bawaan:`, e);
        failed.add(file);
      }
    }),
  );
  return loaded;
}

export const getAsset = (file: string): LoadedAsset | undefined => loaded.get(file);
