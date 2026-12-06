export const CONFIG = {
  laneX: [-2, 0, 2],
  runSpeed: 10,
  /** 0.75 + ambang airborne 0.3 -> jendela aman lompat ~0.5 dtk (QA Sprint 1, ramah anak 5 th). */
  jumpDuration: 0.75,
  jumpHeight: 1.6,
  /** Tinggi minimal supaya dihitung melayang di atas rintangan 'low'. */
  airborneThreshold: 0.3,
  duckDuration: 0.8,
  stumbleDuration: 1.0,
  stumbleSpeedFactor: 0.5,
  maxHearts: 3,
  /** 900 unit pada 10 u/s ≈ 90 detik (minimum durasi stage di spec). */
  stageLength: 900,
  /** Batas dt per step supaya nggak tembus rintangan saat frame drop / tab balik aktif. */
  maxDt: 0.05,
  /** Maksimal substep per frame (main.ts), supaya di FPS rendah nggak jadi slow motion. */
  maxSubsteps: 4,
  /** Hitung mundur 3-2-1 setelah Lanjut / restart. */
  countdownStep: 0.8,
  countdownSteps: 3,
} as const;
