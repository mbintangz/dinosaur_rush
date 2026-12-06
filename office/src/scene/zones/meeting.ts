import { titleScreen, whiteboard } from '../textures';
import { texPlane, plant, type ZoneCtx } from './common';

/** Ruang rapat: meja panjang + 6 kursi, TV layar judul, whiteboard, rak buku dinding. */
export function buildMeeting({ kit, parent }: ZoneCtx) {
  const cx = 7.5;
  const cz = -5.4;
  kit.box(3.4, 0.08, 1.2, 0x8a5a36, cx, 0.74, cz);
  kit.box(0.3, 0.7, 0.3, 0x5a3d25, cx - 1.2, 0.36, cz);
  kit.box(0.3, 0.7, 0.3, 0x5a3d25, cx + 1.2, 0.36, cz);
  for (const sx of [-1.1, 0, 1.1])
    for (const sz of [-1, 1]) {
      kit.at(cx + sx, 0, cz + sz * 0.95, sz > 0 ? Math.PI : 0, () => {
        kit.box(0.5, 0.08, 0.48, 0x3b3f4a, 0, 0.44, 0);
        kit.box(0.5, 0.5, 0.08, 0x3b3f4a, 0, 0.72, -0.22);
        kit.box(0.05, 0.42, 0.05, 0x777777, 0, 0.21, 0);
      });
    }
  // TV dinding + whiteboard di dinding belakang
  kit.box(2.1, 1.25, 0.06, 0x1d1f24, 6.2, 2.0, -7.47);
  texPlane(parent, titleScreen(), 1.95, 1.1, 6.2, 2.0, -7.43);
  kit.box(2.2, 1.2, 0.04, 0xbfc4cc, 9.4, 1.9, -7.48);
  texPlane(parent, whiteboard(), 2.1, 1.1, 9.4, 1.9, -7.45);
  // rak buku dinding
  kit.box(1.8, 0.05, 0.25, 0x7a5232, 9.4, 3.0, -7.37);
  for (let i = 0; i < 9; i++) kit.box(0.12, 0.3 + (i % 3) * 0.05, 0.2, [0xe8453c, 0x4f8fd6, 0xf2c230, 0x4caf50][i % 4], 8.65 + i * 0.18, 3.18 + (i % 3) * 0.025, -7.37);
  plant(kit, 2, 10.5, -3.1);
}
