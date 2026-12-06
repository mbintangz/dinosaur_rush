# Virtual Office v3: Studio Game Cozy

Tanggal: 2026-12-06. Penulis: Rukia (SA). Status: disetujui gaya oleh tangbin, detail = keputusan SA.

## Maksud
Kata tangbin: "gua mau layout di VO lebih detail yak. kayak office yg fancy gitu", lalu gaya dipilih: **"cozy khas software house game"**.
Jadi VO bukan lagi satu ruangan polos, tapi studio game indie yang hangat: banyak zona, banyak barang kecil yang enak diliatin, lampu hangat, dan tetap jalan mulus di HP Android.

## Goals / non-goals / anti-goals
- Goal: kantor kebagi jadi zona yang jelas, tiap zona punya "cerita" (orang kerja, ngopi, main, rapat). Tema siang/malam beda suasana.
- Goal: semua spot idle v2 (main game, kopi, mi instan, ngobrol, baca, peregangan, tidur) nempel ke zona baru.
- Non-goal: kamera bebas/first person, fisika, suara.
- Anti-goal: VO jadi patah-patah di HP (target ≥ 30 fps di tier low), atau ada logo/karakter/console bermerek pihak ketiga (repo + Pages publik).

## Pendekatan
1. **Satu ruangan besar terbuka + partisi kaca/setengah dinding (dipilih).** Semua zona kelihatan dari satu kamera isometrik, gampang dipantau sekilas. Perlu atur kepadatan biar nggak rame.
2. Beberapa ruangan terpisah + tombol pindah ruangan. Lebih detail per ruang, tapi tangbin nggak bisa liat semua agent sekaligus. Ditolak, tujuan utama VO = mantau tim sekilas.
3. Lantai 2 tingkat (mezzanine). Keren, tapi geometri + kamera ribet dan berat di HP. Ditolak buat sekarang.

## Denah (lihat dari atas, dinding belakang di atas)
Ruangan 22 × 15 u (sekarang 16 × 11). Dinding cuma belakang + kiri (cutaway), depan + kanan terbuka ke kamera.

```
 dinding belakang: jendela besar + papan sprint
+------------+--------------------------+-----------------+
| Ruang kaca |  PAPAN SPRINT BESAR      | Ruang rapat     |
| Aizen      |                          | (kaca setengah) |
+------------+   AREA KERJA (5 meja)    +-----------------+
| Pojok      |   [Rukia][Ichigo][Inoue] | Lounge + pojok  |
| server     |   [Urahara][Ulqiorra]    | game: bean bag, |
+------------+                          | TV, arcade,     |
| Pantry     |                          | rak koleksi     |
+------------+------ LOBBY / pintu ------+-----------------+
```

## Zona dan isinya
| Zona | Isi wajib | Spot idle v2 |
|---|---|---|
| Lobby (depan tengah) | meja resepsionis kayu, papan nama tulisan biasa "Tangbin Gamehouse" (koreksi tangbin 2026-12-06: tanpa neon dino), patung maskot Bronto besar (pakai `public/assets/dino_bronto.glb` dari game, fallback primitive), keset, rak piala kecil | — |
| Area kerja | 5 meja sesuai Task 3b v2, kursi gaming, lampu meja, sticky notes warna-warni, tanaman kecil di bawah meja, karpet besar di bawah grup meja | `desk` |
| Ruang kaca Aizen | sesuai Task 3b: kaca, meja bos, kursi tinggi, papan sprint kecil; tambah rak buku mini + tanaman besar | — |
| Ruang rapat | meja panjang + 6 kursi, TV dinding nampilin layar judul Dinosaur Rush, whiteboard dengan coretan (tekstur canvas) | `tengah` (ngobrol) |
| Lounge + pojok game | sofa L, 3 bean bag, karpet bulat, TV + konsol generik, 1 mesin arcade kecil (bentuk generik, layar animasi demo Dinosaur Rush), rak koleksi isi figur dino (Bronto/T-Rex/Stego kecil, instanced), poster stage (Land/Dirt/Forest, digambar dari tema game), lampu tumpuk (string lights) di atas | `game`, `sofa`, `rak` |
| Pantry | meja dapur, mesin kopi (uap), kulkas dengan stiker, rak snack (cup mi, keripik, generik tanpa merek), dispenser air, meja tinggi + 2 kursi bar | `kopi`, `pantry` |
| Pojok server | rak server (Task 3b) + 1 rak tambahan, kabel di talang, lampu LED | — |
| Dinding belakang | 2 jendela besar (siang: lanskap purba dengan gunung api jauh; malam: langit bintang + kunang-kunang), papan sprint/kanban besar (tekstur `kanban()` diperbesar), rak buku dinding | `jendela` |
| Tersebar | 8–12 tanaman pot (3 jenis, instanced), lukisan/poster pixel art dino, jam dinding (jam WIB beneran) | — |

## Material dan cahaya
- Palet hangat: lantai kayu madu, dinding plester krem, satu dinding aksen bata (dinding kiri, tekstur canvas), karpet hijau zaitun / terakota, aksen hitam jaket studio + warna role.
- Material tetap toon (`toon()`), outline cuma di avatar.
- Siang: matahari masuk dari jendela (DirectionalLight hangat), hemi terang.
- Malam: hemi redup kebiruan, nyala: lampu meja, string lights lounge (kedip pelan), layar monitor/TV/arcade (emissive), lampu gantung pantry. **Maksimal 4 PointLight aktif**; sisa "cahaya" = emissive + decal lingkaran cahaya transparan di lantai (gradient canvas).
- Transisi siang/malam ikut jam WIB seperti sekarang, crossfade 2 detik.

## Hidup-hidup kecil (murah)
Uap kopi, layar arcade animasi (update tekstur 5 fps), jam dinding jalan, LED server kedip, string lights kedip pelan, daun tanaman goyang dikit (vertex shader sederhana atau rotasi kecil per instance). Semuanya mati di tier low kecuali jam + LED.

## Budget performa (wajib)
- Draw call ≤ 150 (high), ≤ 100 (low); segitiga ≤ 150k; tekstur canvas ≤ 512², total ≤ 24 MB.
- Barang statis digabung per material (`mergeGeometries`); barang berulang (tanaman, buku, figur, kursi, kaleng snack) pakai `InstancedMesh`.
- Tier kualitas (sama logikanya dengan game, `nextTier` cuma turun): high = semua + bayangan 1 lampu (1024); mid = tanpa bayangan, 3 PointLight; low = tanpa PointLight (emissive saja), pixel ratio 1, dekor kecil 50%, animasi dekor mati. Turun otomatis kalau rata-rata < 45 fps selama 3 detik.
- `?quality=high|mid|low` buat ngetes manual; `?stats=1` nampilin draw call + fps.

## Batasan IP
Semua barang original/generik: konsol dan arcade tanpa bentuk khas merek mana pun, snack tanpa logo, poster cuma seni Dinosaur Rush sendiri. Nggak ada karakter pihak ketiga. Skin lokal (v2) tetap satu-satunya jalan avatar mirip karakter lain.

## Diserahkan ke builder
Posisi persis barang di dalam zona, warna detail selain palet di atas, bentuk persis tanaman/figur, jalur waypoint (asal nggak nembus dinding/kaca dan semua spot terjangkau).

## Keputusan SA (bisa dikoreksi tangbin)
Ukuran ruangan 22 × 15, satu ruangan terbuka, maskot pakai GLB Bronto dari game, jendela siang = lanskap purba (nyambung sama tema game), maks 4 PointLight.
