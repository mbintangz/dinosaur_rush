export const CONFIG = {
  laneX: [-2, 0, 2],
  runSpeed: 10,
  jumpDuration: 0.6,
  jumpHeight: 1.6,
  duckDuration: 0.6,
  stumbleDuration: 1.0,
  stumbleSpeedFactor: 0.5,
  maxHearts: 3,
  /** 900 unit pada 10 u/s ≈ 90 detik (minimum durasi stage di spec). */
  stageLength: 900,
  /** Batas dt per step supaya nggak tembus rintangan saat frame drop / tab balik aktif. */
  maxDt: 0.05,
} as const;
