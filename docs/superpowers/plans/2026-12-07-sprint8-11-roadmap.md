# Sprint 8–11: requirement tangbin 7 Des, dipecah

Sumber: pesan tangbin 2026-12-07 pagi (grafis opsi B + Byakuya, suasana per wave, agent ngobrol + ruang rapat VO, gaya avatar ala Bleach, migrasi VO). Detail visual: art bible Byakuya v0.2 (`/mnt/project-files/art-direction/2026-12-07-art-bible-stylized-realism.md`). Pemecahan sprint: Rukia.

## Sprint 8: VO punya rumah sendiri (repo `virtual-office`)
- [x] Impor VO + CI/CD ke repo baru (VO PR 1)
- [x] Avatar 3D ala Bleach + impor .glb lokal (VO PR 3)
- [x] Spec + build status `rapat`, ruang rapat, role Byakuya (VO PR 4, PR 5)
- [ ] Label peserta rapat nggak numpuk (Ichigo)
- [ ] tangbin ~21.00 WIB: default branch `development`, Pages via Actions, secret `FIREBASE_DB_SECRET`
- [ ] Verifikasi realtime di URL baru (Ulqiorra, langkah 4)
- [ ] Bersihin office dari repo game + redirect 30 hari (Ichigo, langkah 6, draft dulu)
- [ ] Docs dua repo (Inoue)

## Sprint 9: Look baru, fondasi + dino
- [ ] PR A fondasi: NeutralToneMapping, env PMREM per tema, `surface()` + noise triplanar (cache per sesi), flag `?look=toon` (Ichigo, review visual Byakuya)
- [ ] PR B dino: palet final (Bronto jade, T-Rex terracotta, Stego slate-teal), countershade, vertex AO, catchlight, blob shadow, merge geometry ≤ 4 draw/dino, ≤ 6k tris. Sprint 7 Task 5 (kelopak, hidung, cakar, gigi, pelat) digabung ke sini.
- [ ] QA Urahara: screenshot A/B + grayscale + renderer.info

## Sprint 10: Stage + suasana per wave
- [ ] PR C: palet stage 60-30-10, `WaveMood` data-driven (pagi → sore emas → senja bahaya, lerp 2 dtk, 3 PMREM pas load < 30 ms), air/lumpur basah, layer dekor framing, kontras rintangan ≥ 25 % di wave 3, telur tetap glow, efek danger lama tetap kebaca
- [ ] QA Urahara + docs Inoue (CARA-MAIN screenshot baru)

## Sprint 11: Tuning device
- [ ] PR D: tuning tier; Playwright CPU throttle 4× buat mid/low (low ≥ 30 fps), Poco F5 + ROG 3 = high, iPhone 17 cek Safari (highp)
- [ ] Tes di HP asli bareng tangbin (3 HP), catat fps per tier

## Target malam ini (21.00 WIB)
Sprint 8 beres (setelah tangbin setup repo) dan Sprint 9 PR A sudah di link tes, PR B kalau sempat. Sprint 10–11 jalan berikutnya.
