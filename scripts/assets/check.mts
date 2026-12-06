// npm run assets:check — validasi kontrak + budget tanpa browser (baca chunk JSON GLB langsung).
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { kindOf, TOTAL_BUDGET_BYTES, validateAsset, contractFiles } from '../../src/render/assetContract.ts';

const DIR = 'public/assets';

interface Gltf {
  accessors?: { count: number }[];
  meshes?: { primitives: { indices?: number; attributes: { POSITION: number }; mode?: number }[] }[];
  nodes?: { mesh?: number }[];
  animations?: { name?: string }[];
}

export function readGlb(path: string): Gltf {
  const b = readFileSync(path);
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error('bukan GLB');
  const len = b.readUInt32LE(12);
  return JSON.parse(b.subarray(20, 20 + len).toString('utf8')) as Gltf;
}

/** Segitiga per instance node (mesh yang dipakai 2 node dihitung 2x). */
export function triangles(g: Gltf): number {
  const perMesh = (g.meshes ?? []).map((m) =>
    m.primitives.reduce((n, p) => n + (p.indices !== undefined ? g.accessors![p.indices].count : g.accessors![p.attributes.POSITION].count) / 3, 0),
  );
  return Math.round((g.nodes ?? []).reduce((n, node) => n + (node.mesh !== undefined ? perMesh[node.mesh] : 0), 0));
}

export function inspect() {
  const files = readdirSync(DIR).filter((f) => f.endsWith('.glb'));
  const rows = files.map((file) => {
    const g = readGlb(`${DIR}/${file}`);
    const info = { file, clips: (g.animations ?? []).map((a) => a.name ?? ''), triangles: triangles(g) };
    const kind = kindOf(file);
    return { ...info, kind, bytes: statSync(`${DIR}/${file}`).size, problems: kind ? validateAsset(kind, info) : ['file di luar kontrak'] };
  });
  const total = readdirSync(DIR).reduce((n, f) => n + statSync(`${DIR}/${f}`).size, 0);
  return { rows, total };
}

export function writeManifest() {
  const { rows } = inspect();
  const files = rows.filter((r) => r.problems.length === 0).map(({ file, kind, triangles, clips, bytes }) => ({ file, kind, triangles, clips, bytes }));
  writeFileSync(`${DIR}/manifest.json`, JSON.stringify({ version: 1, files }, null, 1) + '\n');
  console.log(`manifest: ${files.length} file`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { rows, total } = inspect();
  let bad = 0;
  for (const r of rows) {
    console.log(`${r.problems.length ? '✗' : '✓'} ${r.file.padEnd(24)} ${String(r.triangles).padStart(5)} tri  ${(r.bytes / 1024).toFixed(1)} KB${r.problems.length ? '  ' + r.problems.join('; ') : ''}`);
    bad += r.problems.length ? 1 : 0;
  }
  const missing = contractFiles().filter((f) => !rows.some((r) => r.file === f.file));
  for (const m of missing) console.log(`· ${m.file} belum ada (pakai model bawaan)`);
  console.log(`total public/assets: ${(total / 1024).toFixed(0)} KB (budget ${TOTAL_BUDGET_BYTES / 1024} KB)`);
  if (total > TOTAL_BUDGET_BYTES) bad++;
  if (bad) {
    console.error(`${bad} masalah aset`);
    process.exit(1);
  }
}
