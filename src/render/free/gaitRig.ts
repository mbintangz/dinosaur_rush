import type * as THREE from 'three';
import type { GaitPose } from '../gait';

/** Bone yang digerakin gait. legs urut indeks gait (biped [kanan, kiri]; quad [depan-ka, depan-ki, belakang-ka, belakang-ki]). */
export interface GaitBones {
  readonly rig: THREE.Object3D;
  readonly head: THREE.Object3D;
  readonly tail: THREE.Object3D;
  readonly legs: readonly THREE.Object3D[];
}

/** Angka mapping pose → bone (Byakuya, plan S14). */
export const GAIT_MAP = { lift: 0.35, swing: 0.4 } as const;
export const LANDING_SECS = 0.12;
export const LANDING_SQUASH = 0.9;

/** Pose dasar kaki (posisi y + panjang kaki), dicatat sekali waktu bone pertama kali dipakai. */
const base = new WeakMap<THREE.Object3D, { y: number; len: number }>();
const legBase = (b: THREE.Object3D) => {
  let v = base.get(b);
  if (!v) {
    // panjang kaki kira-kira = tinggi pinggul dari tanah
    v = { y: b.position.y, len: Math.max(0.3, b.position.y) };
    base.set(b, v);
  }
  return v;
};

/**
 * Pasang pose gait ke bone, sesudah pose serangan (animate/mixer) di frame ini.
 * Kaki + ayun ekor absolut; badan, condong, turun ekor, bob kepala ditambah di atas pose serangan.
 * attackOwnsHead = kepala lagi dipegang serangan (seruduk/gigit): bob kepala dilewati.
 */
export function applyGait(bones: GaitBones, pose: GaitPose, opts: { attackOwnsHead: boolean }): void {
  pose.legs.forEach((leg, i) => {
    const b = bones.legs[i];
    if (!b) return;
    const { y, len } = legBase(b);
    // ayun: kaki maju = rotasi +x (model ngadep −z), angkat: pinggul naik dikit
    b.rotation.x = Math.asin(Math.max(-1, Math.min(1, (leg.swing * GAIT_MAP.swing) / len)));
    b.position.y = y + leg.lift * GAIT_MAP.lift;
  });
  bones.rig.position.y += pose.bodyY;
  // roll + = condong kanan; dilihat dari belakang (kamera di +z) kanan = rotasi z negatif
  bones.rig.rotation.z -= pose.roll;
  bones.rig.rotation.x += pose.pitch;
  bones.tail.rotation.y = pose.tailYaw;
  bones.tail.rotation.x += pose.tailDrop;
  if (!opts.attackOwnsHead) bones.head.position.y += pose.headY;
}

/** Skala Y badan pas mendarat: 1 → 0.9 → 1 dalam 0.12 dtk. t = detik sejak napak (null/≥0.12 = 1). */
export function landingSquash(t: number | null): number {
  if (t === null || t >= LANDING_SECS || t < 0) return 1;
  return 1 - (1 - LANDING_SQUASH) * Math.sin((t / LANDING_SECS) * Math.PI);
}
