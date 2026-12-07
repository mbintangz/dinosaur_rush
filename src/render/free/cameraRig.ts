/** Kamera 3/4 tinggi mode bebas (pure, koordinat logic: x kanan, y atas, z maju). Angka dari Byakuya. */
export const RIG = {
  vfovDeg: 58,
  pitchDeg: 51,
  /** Kamera ngarah ke titik segini di depan dino → dino di sepertiga bawah. */
  lookAhead: 8,
  /** Lebar tanah yang keliatan di posisi dino (±6 u, review Byakuya). */
  minWidth: 12,
  /** Jarak minimal (layar lebar / landscape). */
  minDist: 14,
  yawTau: 0.25,
  /** 270°/dtk (review Byakuya). */
  yawMaxRate: 1.5 * Math.PI,
  posTau: 0.12,
  far: 70,
} as const;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Pose {
  readonly yaw: number;
  /** Titik look-at yang sudah di-smooth (di tanah). */
  readonly look: Vec3;
  readonly eye: Vec3;
  readonly dist: number;
}

const rad = (d: number) => (d * Math.PI) / 180;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Jarak kamera ke titik look-at supaya lebar di posisi dino ≥ minWidth. */
export function rigDistance(aspect: number): number {
  const tanH = Math.tan(rad(RIG.vfovDeg) / 2) * aspect;
  return Math.max(RIG.minDist, RIG.minWidth / 2 / tanH + RIG.lookAhead * Math.cos(rad(RIG.pitchDeg)));
}

/** Lebar horizontal yang keliatan di kedalaman titik p (dari pose). */
export function visibleWidthAt(pose: Pose, p: Vec3, aspect: number): number {
  const v = { x: pose.look.x - pose.eye.x, y: pose.look.y - pose.eye.y, z: pose.look.z - pose.eye.z };
  const len = Math.hypot(v.x, v.y, v.z);
  const depth = ((p.x - pose.eye.x) * v.x + (p.y - pose.eye.y) * v.y + (p.z - pose.eye.z) * v.z) / len;
  return 2 * depth * Math.tan(rad(RIG.vfovDeg) / 2) * aspect;
}

/** Pose kamera berikutnya: yaw ikut heading (τ 0.25, maks 270°/dtk), look-at ikut dino + lookAhead (τ 0.12). */
export function cameraPose(target: { x: number; z: number; heading: number }, prev: Pose | null, dt: number, aspect: number): Pose {
  const dist = rigDistance(aspect);
  let yaw = target.heading;
  let lx = target.x + Math.sin(target.heading) * RIG.lookAhead;
  let lz = target.z + Math.cos(target.heading) * RIG.lookAhead;
  if (prev && dt > 0) {
    const diff = wrap(target.heading - prev.yaw);
    const maxStep = RIG.yawMaxRate * dt;
    yaw = prev.yaw + Math.max(-maxStep, Math.min(maxStep, diff * (1 - Math.exp(-dt / RIG.yawTau))));
    const k = 1 - Math.exp(-dt / RIG.posTau);
    lx = prev.look.x + (lx - prev.look.x) * k;
    lz = prev.look.z + (lz - prev.look.z) * k;
  }
  const p = rad(RIG.pitchDeg);
  const back = dist * Math.cos(p);
  return {
    yaw,
    dist,
    look: { x: lx, y: 0, z: lz },
    eye: { x: lx - Math.sin(yaw) * back, y: dist * Math.sin(p), z: lz - Math.cos(yaw) * back },
  };
}
