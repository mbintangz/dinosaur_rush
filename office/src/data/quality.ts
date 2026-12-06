// Tier kualitas virtual office (spec v3 "Budget performa"). Data murni.
export type Tier = 'high' | 'mid' | 'low';

export interface OfficeTier {
  readonly shadows: boolean;
  /** PointLight aktif saat malam (maks 4). */
  readonly pointLights: number;
  readonly pixelRatioCap: number;
  /** porsi dekor kecil (0..1) */
  readonly decor: number;
  /** animasi dekor (uap, arcade, string light, daun); jam + LED selalu jalan */
  readonly ambient: boolean;
}

export const OFFICE_TIERS: Record<Tier, OfficeTier> = {
  high: { shadows: true, pointLights: 4, pixelRatioCap: 2, decor: 1, ambient: true },
  mid: { shadows: false, pointLights: 3, pixelRatioCap: 1.5, decor: 1, ambient: true },
  low: { shadows: false, pointLights: 0, pixelRatioCap: 1, decor: 0.5, ambient: false },
};

export const isTier = (x: unknown): x is Tier => x === 'high' || x === 'mid' || x === 'low';
