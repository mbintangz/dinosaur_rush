# Virtual Office v2: Aktivitas Idle + Avatar Chibi Baru

Tanggal: 2026-12-06 · Pemilik: tangbin · Penulis: Rukia (SA) · Status: menunggu persetujuan
Melanjutkan: `2026-12-06-virtual-office-design.md` (v1 sudah jalan di `/office/`).

## Maksud
1. Kantor harus selalu terlihat hidup. Agent yang `idle` melakukan aktivitas santai sambil menunggu kerjaan.
2. Avatar default: chibi original yang lebih "anime". Ditambah **skin lokal**: tangbin bisa memasang gambar avatar pilihannya sendiri yang hanya tersimpan di browsernya.

## Batasan IP (penting, repo public)
tangbin melampirkan gambar chibi karakter Bleach sebagai referensi. Karakter, desain kostum, dan gambar itu milik pemegang IP-nya dan pembuat gambarnya.
- Gambar referensi **tidak** di-commit, tidak di-trace, dan tidak di-embed.
- Avatar **tidak** meniru ciri khas karakter Bleach. Yang dilarang: rambut oranye jabrik + pedang besar (Ichigo); topi bucket bergaris + bakiak (Urahara); garis air mata + helm tulang (Ulqiorra); kacamata + sejumput rambut di dahi (Aizen); poni potong dengan rambut di antara mata (Rukia); rambut panjang oranye + jepit biru (Inoue); juga shihakushō, haori kapten, dan zanpakutō.
- Yang diambil hanyalah *rasa* anime chibi secara umum: kepala besar, mata besar berkilau, outline tebal, dan warna aksen per orang. Semua desain spesifik di bawah ini buatan kita sendiri.

## Avatar (desain original)
Seragam bersama: jaket kerja hitam dengan lis warna aksen dan logo dino Dinosaur Rush di dada, kaos dalam, celana abu, sneakers. Gaya: toon shading 2 tingkat dan outline hitam (inverted hull), mata besar dengan 2 highlight.

| Role | Rambut | Mata | Aksen / lis | Ciri & properti |
|---|---|---|---|---|
| Aizen (SM) | coklat tua `#4a2f23`, belah samping + poni pendek lembut (tanpa kacamata) | abu tua `#5b6068` | ungu `#6b4fa3` | dasi ungu, papan klip |
| Rukia (SA) | biru tinta `#1f2a4d`, kuncir kuda tinggi | biru es `#7cc0e8` | biru es `#7cc0e8` | syal tipis, gulungan blueprint |
| Ichigo (GD) | merah marun `#7a1f2b`, pendek acak | coklat `#6b4a2b` | merah `#e8453c` | headphone di leher, laptop dengan stiker dino |
| Urahara (QA) | pirang pasir `#d9c08a`, pendek | abu `#7b8794` | hijau zaitun `#7a8f3a` | kupluk rajut mustard, kaca pembesar |
| Ulqiorra (DevOps) | abu-teal tua `#2f4f57`, undercut, kulit hangat `#ecc29e` | biru tua `#2c4a7a` | teal `#1f8f86` | earbud, tablet dengan lampu CI |
| Inoue (TW) | coklat kastanye `#7a4a2a`, kepang panjang satu | coklat madu `#a06a3a` | kuning `#f2c230` | pensil di telinga, buku catatan |

## Skin lokal (avatar pilihan tangbin, khusus browser sendiri)
tangbin ingin avatar persis seperti referensinya untuk dinikmati sendiri. Halaman `/office/` ter-deploy di GitHub Pages dari repo public, jadi gambar replika **tidak** dimasukkan ke repo/Pages. Solusinya fitur skin lokal:
- **Tombol "Ganti avatar"** di header office membuka panel berisi 6 slot (satu per role). Tiap slot punya: pilih gambar dari perangkat (`<input type="file" accept="image/*">`, PNG/JPG/WebP, maks 2 MB, di-resize ke maks 512 px), pratinjau, "Hapus", dan "Reset semua".
- **Penyimpanan:** IndexedDB browser (`dr-office-skins`, key = role, value = Blob hasil resize). Tidak pernah di-upload, tidak masuk `status.json`, repo, maupun Pages. Teks kecil di panel: "Gambar cuma disimpan di browser ini."
- **Tampilan:** kalau slot terisi, chibi 3D role itu disembunyikan dan diganti **billboard sprite** (selalu menghadap kamera, alas di lantai, tinggi ≈ chibi 1.6 u, rasio gambar dipertahankan, bayangan bulat di lantai). Gambar dengan latar transparan akan terlihat paling bagus.
- **Animasi untuk skin** (semua berbasis transform sprite, jadi gambar statis tetap terasa hidup):
  - jalan: bob naik-turun + miring kiri/kanan ±6°
  - kerja: goyang kecil 1 Hz
  - review: zoom pelan 1.0–1.05
  - nunggu: lompat kecil berulang + ikon "!"
  - idle (aktivitas): properti aktivitas (cangkir, mangkok, konsol, buku) melayang di sebelah sprite, ditambah efek aktivitas (uap, Zzz, balon chat)
  - lambai/sapa: lompat 2× + rotasi kiri-kanan ±10° + ikon 👋 di samping, lalu balon sapaan (sapaan dan aturan sama seperti chibi)
  - stale ⏳ dan label nama tetap tampil
- **Fallback:** slot kosong, gambar gagal dimuat, atau IndexedDB tidak tersedia (mode privat) → kembali ke chibi original tanpa error. Panel kanan memakai thumbnail skin sebagai avatar kecil kalau ada.
- **Tap/hit-area** tetap sama (kapsul 1.6×, minimal 48 px).

## Tata letak meja per role (permintaan tangbin, 2026-12-06)
Kata tangbin: Aizen itu bos, punya **ruangan kaca sendiri**; meja Rukia **3 monitor**; Ichigo **2 monitor**; Inoue **dokumen numpuk** di meja. Urahara dan Ulqiorra: keputusan Rukia sesuai role.

| Role | Meja | Ciri |
|---|---|---|
| Aizen (SM) | ruangan kaca di pojok belakang | dinding kaca bening (opacity ≤ 0,3, `depthWrite: false`, rangka tipis aksen role), celah pintu ke arah ruangan, meja lebih besar, kursi bos sandaran tinggi, 1 monitor + papan sprint kecil di dinding |
| Rukia (SA) | meja biasa | 3 monitor: tengah lurus, kiri/kanan miring ±20° ke arah kursi |
| Ichigo (GD) | meja biasa | 2 monitor berdampingan + keyboard dengan lampu aksen |
| Inoue (TW) | meja biasa | 1 monitor + 3–4 tumpukan kertas (3–6 lembar, rotasi kecil, posisi seeded biar sama tiap load) + gelas pulpen |
| Urahara (QA) | meja biasa | 1 monitor + kaca pembesar di meja + rak kecil di samping berisi 2–3 HP/tablet uji |
| Ulqiorra (DevOps) | meja biasa | 1 monitor + rak server mini di samping meja, LED kedip hijau (lebih cepat saat `kerja`); LED merah kalau CI terakhir gagal (data CI udah di-fetch) |

Aturan:
- Kaca nggak boleh ngeblok tap: dinding kaca di-skip dari raycast avatar (Task 4); Aizen tetap kelihatan jelas dari kamera default dan dari semua view.
- Aizen jalan keluar-masuk ruang kaca lewat pintu (waypoint), nggak tembus dinding.
- 5 meja sisanya tetap grid rapi; jalur ke spot idle nggak ketutup ruang kaca.
- Semua props dibikin dari primitive/kode (tanpa aset luar). Total layar ≤ 9 mesh layar; tetap ≥ 30 fps di HP.

## Aktivitas idle
Tempat di kantor (posisi dibuat builder): **sofa**, **pojok game** (beanbag + TV), **mesin kopi**, **meja pantry** (teko + mangkok mi), **rak buku**, **jendela**.

| Aktivitas | Tempat | Animasi | Durasi |
|---|---|---|---|
| `main_game` | pojok game | pegang konsol genggam, badan goyang, kadang ✨ | 60–150 dtk |
| `kopi` | mesin kopi → sofa | seduh (uap), jalan, seruput | 45–90 dtk |
| `mi_instan` | meja pantry | tuang air (uap), tunggu 3 dtk ⏲, makan pakai sumpit | 60–120 dtk |
| `ngobrol` | tengah ruangan (2 agent) | saling hadap, balon 💬😂👍 bergantian | 30–75 dtk |
| `baca` | rak buku | pegang buku, balik halaman | 45–120 dtk |
| `peregangan` | dekat jendela | angkat tangan, putar badan | 15–30 dtk |
| `tidur` | sofa | Zzz | 60–180 dtk, hanya kalau tema malam atau idle > 60 menit |

### Aturan state machine (per agent)
- Status dari `status.json` tetap sumber kebenaran: `kerja | review | nunggu | idle`.
- **idle → aktivitas:** pilih aktivitas berbobot: main_game 3, kopi 3, mi_instan 2, ngobrol 2, baca 2, peregangan 1, tidur 0. Malam: tidur 3, kopi 1. Setelah durasi habis, pilih lagi, dan tidak boleh sama dengan aktivitas sebelumnya.
- **Kapasitas tempat:** maksimal 2 agent per tempat; `main_game` boleh 2 (main bareng). `ngobrol` butuh ≥ 2 agent idle; pasangannya diambil dari agent idle yang sedang di aktivitas solo dan sudah berjalan ≥ 10 dtk. Kalau tidak ada pasangan, dipilih aktivitas lain.
- **Jalan:** antar tempat lewat waypoint, kecepatan 1.2 u/dtk. Anti-tabrak sederhana: tunggu kalau waypoint berikutnya dipakai.
- **Interupsi ke kerja:** status berubah ke `kerja`, `review`, atau `nunggu` → aktivitas dihentikan (barang ditaruh/hilang dengan pop kecil), agent jalan cepat ke mejanya (2.5 u/dtk, maks 3 dtk; kalau lebih jauh, teleport dengan efek poof), lalu ambil pose status. Kalau sedang `ngobrol`, pasangannya lanjut ke aktivitas solo.
- **Kembali ke idle:** agent berdiri dari meja → peregangan dulu (wajib, 10 dtk) → aktivitas berbobot.
- **Determinisme:** pilihan acak di-seed dari `role + blok 10 menit (WIB)`, jadi dua orang yang membuka halaman di waktu sama melihat hal yang mirip. Ini tidak perlu sinkron sempurna.
- **Panel kanan:** status idle ditampilkan sebagai "💤 Idle · ☕ ngopi" (emoji + nama aktivitas).
- **Performa:** properti aktivitas (cangkir, mangkok, konsol, buku) di-pool; maksimal 6 agent bergerak sekaligus; animasi berbasis transform, tanpa skinning.

## Interaksi: klik / tap avatar → melambai + menyapa
- **Pemicu:** klik mouse atau tap di avatar. Hit-area dibuat lebih besar dari badan karakter: kapsul tak terlihat sekitar 1.6× tinggi chibi, dan minimal **48×48 px** di layar HP. Dipilih lewat raycast. Kalau hit-area beberapa agent tumpang tindih, yang menang adalah agent yang paling dekat ke kamera. Drag/pan kamera lebih dari 8 px tidak dihitung sebagai tap.
- **Reaksi (2.5 dtk):** karakter menoleh ke kamera, tangan kanan melambai 3×, lalu balon chat muncul di atas kepala dengan sapaan, plus ✨ kecil. Kalau sedang jalan, dia berhenti dulu. Kalau sedang duduk kerja, dia melambai sambil tetap duduk.
- **Setelah itu:** kembali ke aktivitas atau pose sebelumnya, dan timer aktivitas dilanjutkan (tidak di-reset). Tap lagi saat sedang menyapa tidak berefek. Cooldown per agent 3 dtk.
- **Status tidak berubah:** ini murni kosmetik, tidak menulis ke `status.json`.
- **Sapaan (dipilih acak bergantian, tidak sama dua kali berturut-turut):**

| Role | Sapaan 1 | Sapaan 2 | Sapaan 3 |
|---|---|---|---|
| Aizen | "Yo bro! Sprint aman terkendali 📋" | "Halo! Butuh update progres?" | "Sip, semua lagi on track 👍" |
| Rukia | "Hai! Ada ide fitur baru? ✏️" | "Halo bro, desainnya udah siap!" | "Yo! Mau ngobrolin requirement?" |
| Ichigo | "Yo! Lagi ngoding nih 💻" | "Halo bro! Dino-nya makin keren 🦖" | "Hai! Build-nya ijo semua!" |
| Urahara | "Halo! Bug aman, gue jagain 🔍" | "Yo bro, udah gue tes semua!" | "Hai! Nemu bug? Lapor ke gue 😎" |
| Ulqiorra | "Hai. CI ijo, deploy lancar ✅" | "Halo bro, server aman." | "Yo. Pipeline siap jalan 🚀" |
| Inoue | "Haii! Dokumentasinya udah rapi 📒" | "Halo bro! Mau baca panduan main?" | "Hai hai! Semangat ya hari ini ✨" |

- Kalau agent sedang `nunggu`, sapaan diganti menjadi "Bro, gue lagi nunggu jawaban lo nih 🙋".
- Balon chat memakai HTML overlay (CSS2D) yang mengikuti posisi kepala, font minimal 14 px, lebar maksimal 220 px, dan tidak keluar dari layar (di-clamp ke tepi viewport).

## Refresh tiap 5 detik (permintaan tangbin)
**Fakta yang dicek (2026-12-06):** `raw.githubusercontent.com` mengirim `cache-control: max-age=300`, dan query cache-busting (`?t=…`) **tidak** menembus cache CDN-nya (tetap `x-cache: HIT`). API GitHub tanpa login dibatasi 60 request/jam per IP, dan respons 304 juga ikut dihitung. Artinya, data dari GitHub **tidak bisa** benar-benar segar tiap 5 detik.

**Keputusan v2 (tanpa setup tambahan):**
- **Tampilan tetap hidup tiap 5 dtk:** jam, label "x dtk lalu", penjadwal aktivitas idle, dan animasi berjalan terus. Jadi kantor terasa live.
- **Status agent:** di-poll tiap **5 dtk** dari raw selama tab aktif (`document.visibilityState === 'visible'`). Polling berhenti saat tab disembunyikan dan langsung jalan lagi saat tab dibuka. Ini tidak memakai kuota API. Konsekuensinya, perubahan status bisa terlambat sampai **±5 menit** karena cache CDN GitHub.
- **PR/CI/journal:** tetap lewat API tiap **5 menit**, supaya kuota 60/jam cukup walau halaman dibuka berjam-jam. Ada backoff kalau kuota habis.
- **Kejujuran di UI:** header menampilkan "Status dari GitHub · bisa telat sampai 5 menit" (ikon ⓘ). Setiap agent menunjukkan "update hh:mm" dari field `since`.

**Opsi realtime: DIPILIH tangbin (2026-12-06).** Rancangan awalnya: pindahkan *hanya* status agent ke layanan realtime gratis (misalnya Firebase Realtime Database atau Supabase). Agent menulis status lewat HTTPS memakai kunci tulis yang disimpan sebagai secret (bukan di repo). Halaman membaca secara publik lewat subscribe, sehingga keterlambatan ≲ 5 dtk. Syaratnya: tangbin membuat akun gratis di layanan itu, dan jaringan agent harus diizinkan mengakses host-nya (belum diverifikasi). Kalau opsi ini dipilih, `scripts/office-status.sh` menulis ke dua tempat (GitHub + realtime), dan halaman memakai realtime dengan fallback ke GitHub.

### Realtime (keputusan final)
- **Layanan:** Firebase Realtime Database (paket gratis Spark, region `asia-southeast1`). Dipilih karena REST + streaming SSE bisa dipakai tanpa SDK: halaman cukup memakai `EventSource`, dan agent cukup `curl`.
- **Data:** path `/office/status` berisi isi yang sama dengan `status.json`. Rules: `{"rules":{"office":{".read":true,".write":false}}}`. Semua orang bisa membaca, dan tidak ada yang bisa menulis tanpa secret.
- **Jalur tulis (dua lapis):**
  1. **Langsung (≤ 5 dtk):** kalau env `DR_RT_URL` + `DR_RT_SECRET` tersedia di environment agent, `scripts/office-status.sh` melakukan `PUT {url}/office/status/agents/{role}.json?auth=$DR_RT_SECRET` setelah push GitHub.
  2. **Relay (≈ 15–40 dtk):** GitHub Action `office-relay.yml` jalan setiap ada push ke `office-status` dan menyalin `status.json` ke Firebase, memakai repo secret `FIREBASE_DB_SECRET` + variable `FIREBASE_DB_URL`. Ini tetap jalan walaupun jaringan agent tidak bisa menjangkau Firebase.
- **Jalur baca:** halaman membuka `EventSource('{url}/office/status.json')` (stream). Kalau stream gagal, tidak dikonfigurasi, atau error, halaman kembali ke polling raw GitHub tiap 5 dtk. Header menampilkan "🟢 Realtime" atau "🟡 GitHub (bisa telat 5 mnt)".
- **URL database** bersifat publik dan boleh ada di kode (`office/src/data/realtime.ts`). **Secret tidak pernah** masuk repo, client, atau log.
- **Setup oleh tangbin (sekali):** buat project Firebase → Realtime Database (asia-southeast1, locked mode) → pasang rules di atas → ambil Database secret (Project settings → Service accounts → Database secrets) → simpan sebagai repo secret `FIREBASE_DB_SECRET`, dan URL sebagai repo variable `FIREBASE_DB_URL`. Opsional untuk ≤ 5 dtk: tambahkan `DR_RT_URL` dan `DR_RT_SECRET` ke environment variables Claude Code untuk project ini.
- **Batas jujur:** jalur langsung bergantung pada izin jaringan agent ke `*.firebasedatabase.app`. Ini belum terverifikasi dan akan dites setelah setup. Database secret adalah mekanisme lama (legacy) Firebase; kalau suatu saat dicabut Google, jalur tulis diganti ke service account lewat Action.
