# Virtual Office: Dokumen Desain (kecil)

Tanggal: 2026-12-06 · Pemilik: tangbin · Penulis: Rukia (SA) · Status: menunggu persetujuan

## Maksud
tangbin ingin sesekali memantau tim virtual (Aizen, Rukia, Ichigo, Urahara, Ulqiorra, Inoue) lewat browser: siapa sedang mengerjakan apa, progres sprint, dan siapa yang menunggu dia. Gayanya mengikuti referensi "kantor isometrik + panel agent", tapi desain dan asetnya original. Dikerjakan paralel dengan Sprint 1 game dan tidak menyentuh kode game.

## Goals / non-goals / anti-goals
- **Goals:** kantor 3D isometrik dengan 6 karakter, panel status per agent, statistik ringkas, journal aktivitas, tema siang/malam, refresh tiap 1 menit, bisa dibuka di HP dan PC.
- **Non-goals:** status yang real-time per detik, jumlah token (agent tidak bisa membaca pemakaian tokennya sendiri), kontrol atau perintah ke agent dari halaman ini, login.
- **Anti-goals:** meniru desain karakter Bleach atau aset dari referensi (repo public, harus original); halaman yang menampilkan status basi seolah-olah baru; mengganggu build atau deploy game.

## Pendekatan
| Pilihan | Trade-off | Keputusan |
|---|---|---|
| Sumber data hanya aktivitas GitHub | Otomatis, tapi agent yang sedang berpikir atau ngobrol tidak terlihat | Dipakai untuk journal dan statistik |
| Status yang ditulis agent sendiri | Lebih "hidup", tapi memakan sedikit token per update | **Dipakai** untuk status per agent (disetujui tangbin) |
| Repo/hosting terpisah | Lebih bersih, tapi tangbin harus setting Pages lagi | Tidak dipilih |
| Subpath `/office/` di Pages yang sama | Tanpa setup tambahan, satu build | **Dipilih** |

## Keputusan
- **Alamat:** `https://mbintangz.github.io/dinosaur_rush/office/`. Ini halaman kedua di build Vite yang sama, dengan kode di `office/`.
- **Visual:** kantor isometrik 3D (Three.js), 6 meja + sofa. Karakter **chibi bergaya anime yang original** (disetujui tangbin): jaket hitam seragam dengan logo Dinosaur Rush, warna aksen, dan properti per role.
  - **Aizen** (SM): papan klip, aksen ungu
  - **Rukia** (SA): gulungan blueprint, aksen biru muda
  - **Ichigo** (GD): laptop dengan stiker dino, aksen merah
  - **Urahara** (QA): kaca pembesar, aksen hijau
  - **Ulqiorra** (DevOps): tablet dengan lampu CI, aksen putih/teal
  - **Inoue** (TW): buku catatan, aksen kuning
  - Tidak boleh memakai ciri khas karakter Bleach (gaya rambut, senjata, pakaian ikonik).
- **Status agent:** `kerja` (di meja, mengetik), `review` (di meja, kaca pembesar/dokumen), `nunggu` (angkat tangan + balon "!"), `idle` (di sofa, Zzz). Status yang tidak berubah lebih dari 2 jam dan bukan `idle` ditandai "⏳ mungkin basi".
- **Statistik atas:** agent aktif (status bukan idle), progres sprint (jumlah centang `- [x]` / total di file rencana sprint aktif), jumlah PR open, status CI terakhir di `development`.
- **Journal:** 20 kejadian terakhir dari GitHub events (push, PR, CI) ditambah perubahan status agent, dalam jam WIB.
- **Tema:** siang pukul 06.00–17.59 WIB, malam di luar itu. Bisa di-override manual (Auto/Siang/Malam).
- **Refresh:** setiap 60 detik memakai GitHub API publik dengan ETag. Respons 304 tidak dihitung ke limit 60 request/jam. Kalau kena limit, refresh mundur ke 5 menit dan muncul badge "data tertunda".
- **Penyimpanan status:** file `status.json` di branch khusus `office-status`, supaya tidak memicu deploy dan tidak mengotori `development`. Agent menulis lewat `gh api` (contents API, dengan `sha` untuk mencegah tabrakan). Protokolnya ada di `office/STATUS_PROTOCOL.md`.

## Diserahkan ke builder
Model 3D detail (dari primitive Three.js), layout ruangan, animasi, palet persis, dan struktur kode di dalam `office/`.
