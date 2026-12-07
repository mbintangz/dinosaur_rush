# Roadmap Sprint 12–15: Gerak Bebas, Animasi, VFX

> Status: **DISETUJUI** tangbin ("gas", 2026-12-07 22:19 WIB). S12 → S15 jalan berurutan. Kalau ada perubahan scope besar, stop dan tanya dulu.

**Tujuan update:** fokus ke visual, VFX, dan kontrol. Dino nggak lagi lari di 3 lane. Sekarang dino bisa belok bebas di peta rally yang lebar dan dikontrol pakai analog satu jempol.

## Keputusan tangbin (2026-12-07)

| # | Keputusan |
|---|---|
| 1 | Peta gaya rally. Jalur lebar berbatas, rute bebas, garis finish di ujung. Wave = zona di sepanjang jalan. |
| 2 | Lepas jempol = dino tetap lari 1 detik, lalu berhenti perlahan. BA dan SA pakai 2 tombol di layar yang bisa dipencet tanpa dino berhenti. Sentuh analog = dino otomatis lari maju. Analog kiri/kanan = belok. Analog atas = lompat. Analog bawah = **sliding** (pengganti nunduk). |
| 3 | Chaser dihapus. Rintangan lebih banyak. Tanpa bantuan setir. |
| 4 | Wave final: dino lari 1.5x lebih cepat. |
| 5 | Ada timer per stage. Lewat waktu = gagal. |
| 6 | T-Rex: BA = seruduk, SA = kepala membesar sesaat. |
| 7 | Koin (telur emas) yang diambil dapat spark + partikel, lalu terbang masuk ke counter. Ambil 1 set penuh (5 koin) = set itu dihitung x2 (5 jadi 10) + VFX. |
| 8 | Tetap pakai Three.js. Patokan HP = Poco F5. Nggak ada tes 3 HP. |
| 10 | Efek air saat diinjak (riak shader, splash, busa, jejak, kaki basah). Detail di art book v0.3 §7: trigger kontak kaki di S14, tampilan stage 2 di S15. |
| 11 | Aset tetap original, tapi boleh terinspirasi dari game/karya yang sudah ada. Yang nggak boleh: salin langsung model, tekstur, atau art orang lain. |
| 12 | Target pemain bergeser ke orang dewasa di transport umum. Anak 5+ bukan fokus lagi. |
| 9 | Referensi gerak: video YouTube Q7OUple34_U (rekaman game). Yang diambil cuma timing gerak. Model dan art-nya nggak ditiru, dan videonya nggak masuk repo. |

Sementara pakai saran tim (tangbin belum jawab): bayangan asli di high/mid dan blob di low; air pakai shader busa, bukan refraksi; Blender cuma buat pecahan dan aset hero. Art book: `/mnt/project-files/art-direction/2026-12-07-art-bible-v0.3-lookdev-semua-aset.md`.

## Sprint

| Sprint | Isi | Deliverable yang bisa dicoba tangbin |
|---|---|---|
| **S12 Core 360** | Analog + steering + lompat/sliding, peta rally + batas, rintangan 2D, collision, timer, wave final 1.5x, kamera tinggi ikut heading. Di belakang flag `?mode=free`, mode lama tetap jadi default. | Link `?mode=free`: 3 stage bisa dimainin sampai finish di Poco F5, visual masih yang sekarang. |
| **S13 Aksi + konten** | BA/SA ngarah ke heading (T-Rex seruduk + kepala besar). Tutorial baru. Misi disesuaikan (timer). Koin set + multiplier x2 (logika). Bot balance. Mode bebas jadi default, kode lane + chaser dihapus. Luka per nyawa (nyawa 2 = lecet) + feedback kena (hit-stop 60 ms, flash, partikel), art book §9. Setting baru "Kurangi goyang" (shake kamera maks 0.6, getaran off; disimpan di save) dan mode kidal. | Game utuh versi baru: tutorial → 3 stage → bintang, semua jalan. |
| **S14 Animasi + hancur** | Gait prosedural tiap dino (IK kaki, ekor pegas, condong saat belok, frekuensi ikut speed). Nyawa 1 = perban + jalan pincang (visual aja, kecepatan dan hitbox tetap, reset pas retry). Pecahan pre-fracture (Blender, script di-commit) + debris + hit-stop + shake. | Dino lari kerasa hidup. Batu pecah jadi bongkahan. |
| **S15 VFX + tuning** | Stage 2: jejak pasir/lumpur, debu lit, busa air. Partikel GPU detail di semua stage. VFX koin (spark, terbang ke counter, x2). Bayangan per tier. Tuning Poco F5 + rem darurat auto-tier. | Tampilan final update ini, ≥ 50 fps di Poco F5 (tier high/mid). |

## Skill

- Merge PR 55 (game-feel, camera-systems, input-systems, shader-programming, threejs-shaders, threejs-performance) begitu roadmap ini disetujui.
- Tambah `threejs-animation` (CloudAI-X, MIT) di S14.
- Blender connector dari tangbin dipakai di S14 lewat komputer tangbin. Script `bpy` di-commit ke `tools/blender/`, GLB hasilnya juga di-commit. CI nggak menjalankan Blender.

## Risiko

1. **Gesture analog atas/bawah vs belok.** Atas/bawah cuma kebaca kalau berupa *flick* (cepat dan dominan vertikal). Geseran yang dominan horizontal selalu dihitung belok. Wajib dites di Poco F5.
2. **Satu jempol pindah-pindah analog ↔ tombol.** Jeda 1 detik ngasih waktu buat pencet tombol. Tombolnya gede (72/64 px) dan zonanya dipisah dari analog. Opsi mode kidal (tombol di kiri) masuk S13.
3. **Tingkat kesulitan.** Target pemain bergeser ke orang dewasa yang main di transport umum (tangbin, 2026-12-07), anak bukan fokus lagi. Jadi kesulitannya boleh lebih menantang: stage 1 tetap jadi pemanasan, wave final bener-bener nekan. Yang dijaga: sesi pendek, bisa dimainin satu tangan sambil berdiri, dan celah lolos selalu ada (dijaga lewat tes).
4. **Performa.** Partikel + pecahan + bayangan bisa nambah sampai +4–6 ms di Poco F5. Budget dicek tiap sprint.
5. **Ubah core di tengah jalan.** Karena itu S12 jalan di belakang flag, biar link utama nggak rusak.
