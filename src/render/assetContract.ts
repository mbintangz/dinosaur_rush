// Kontrak aset glTF (pure, tanpa Three) — dipakai loader di game dan `npm run assets:check` di CI.

export const DINO_CLIPS = ['run', 'jump', 'duck', 'ba', 'sa', 'hit', 'idle'] as const;
export type DinoClip = (typeof DINO_CLIPS)[number];

export type AssetKind = 'dino' | 'obstacle' | 'egg';

export interface AssetInfo {
  readonly file: string;
  readonly clips: readonly string[];
  readonly triangles: number;
}

export const TRIANGLE_BUDGET: Record<AssetKind, number> = { dino: 6000, obstacle: 1500, egg: 300 };
/** Total public/assets (byte). */
export const TOTAL_BUDGET_BYTES = 3 * 1024 * 1024;

export const THEME_IDS = ['land', 'dirt', 'forest'] as const;
export const OBSTACLE_KINDS = ['block', 'low', 'high', 'rock'] as const;
export const DINO_FILE_IDS = ['bronto', 'trex', 'stego'] as const;

export const dinoFile = (id: string) => `dino_${id}.glb`;
export const obstacleFile = (theme: string, kind: string) => `obs_${theme}_${kind}.glb`;
export const EGG_FILE = 'egg.glb';

/** Semua file yang dikenal kontrak, beserta jenisnya. */
export function contractFiles(): { file: string; kind: AssetKind }[] {
  return [
    ...DINO_FILE_IDS.map((id) => ({ file: dinoFile(id), kind: 'dino' as const })),
    ...THEME_IDS.flatMap((t) => OBSTACLE_KINDS.map((k) => ({ file: obstacleFile(t, k), kind: 'obstacle' as const }))),
    { file: EGG_FILE, kind: 'egg' as const },
  ];
}

export function kindOf(file: string): AssetKind | null {
  return contractFiles().find((f) => f.file === file)?.kind ?? null;
}

/** Daftar masalah; kosong = valid. */
export function validateAsset(kind: AssetKind, info: AssetInfo): string[] {
  const problems: string[] = [];
  if (kind === 'dino') for (const c of DINO_CLIPS) if (!info.clips.includes(c)) problems.push(`missing clip: ${c}`);
  const budget = TRIANGLE_BUDGET[kind];
  if (info.triangles > budget) problems.push(`triangles ${info.triangles} > ${budget}`);
  return problems;
}
