# Dinosaur Rush: Dokumen Desain v1

Tanggal: 2026-12-06 · Pemilik: tangbin · Status: final draf v1, menunggu persetujuan akhir tangbin

## 1. Maksud dan alasan
tangbin ingin menjadi developer game indie dengan IP original: cerita, konsep, dan arah visual/musik berasal darinya. Game pertama adalah *time killer* tentang dinosaurus darat yang berlari menyelamatkan diri dari kepunahan di zaman purba. Game ini dimainkan dengan **satu tangan** di HP, sesi pendek, dan bisa dinikmati **anak 5 tahun sampai orang dewasa yang main di kendaraan umum**. Target akhirnya Android, iOS, dan PC.

Ukuran sukses tahap ini: tangbin bisa membuka satu link di Chrome HP Android, memainkan tutorial dan 3 stage, lalu merasakan dorongan "satu kali lagi".

## 2. Goals, non-goals, anti-goals
**Goals (v1)**
- Runner 3D: tutorial dan 3 stage, 3 dino darat (Bronto, T-Rex, Stego) yang masing-masing punya BA dan SA unik.
- Setiap stage berdurasi 90 sampai 180 detik, terdiri dari 3 wave, dan punya misi reguler serta misi khusus.
- Bisa dimainkan lewat link di browser HP Android.

**Non-goals (v1)**
- Dino laut dan udara (sudah direncanakan untuk masa depan, jadi arsitektur tidak boleh menghalanginya).
- Rilis ke Play Store, App Store, atau Steam; monetisasi (iklan/IAP); leaderboard online; akun.

**Anti-goals** (gagal walaupun secara teknis jalan)
- Butuh dua tangan atau gerakan presisi yang sulit untuk anak 5 tahun.
- Patah-patah di HP Android kelas menengah.
- Tidak bisa dipahami tanpa suara.
- Ada kekerasan realistis (darah).
- Terlihat seperti tiruan game lain. Crossy Road dan runner populer hanya dipakai sebagai referensi genre, bukan untuk ditiru tampilan, aset, atau karakternya.

## 3. Batasan
- **tangbin tidak mau menginstal software apa pun.** Semua dibangun dari prompt di sisi Claude, lalu dites langsung di HP Android lewat link.
- Orientasi portrait, input sentuh, dan keyboard untuk PC.
- Performa: target 60 fps di Android kelas menengah, batas bawah 30 fps.
- Teknologi web 3D, supaya nantinya bisa dibungkus menjadi aplikasi Android/iOS (misalnya Capacitor) dan PC (misalnya Electron/Tauri). Rilis iOS kelak butuh akun Apple Developer dan build di Mac atau layanan cloud.
- Aset (model, animasi, musik, SFX) dibuat oleh Claude berdasarkan arahan tangbin, dan harus bisa diganti dengan karya tangbin sendiri tanpa mengubah kode.

## 4. Pendekatan yang dipertimbangkan
| Pendekatan | Kelebihan | Kekurangan | Status |
|---|---|---|---|
| **A. Web 3D (Three.js/Babylon.js), dites lewat link** | Siklus prompt → main di HP hanya beberapa menit, tidak perlu install apa pun, nanti bisa dibungkus ke semua platform | Performa sedikit di bawah native, sehingga detail 3D harus hemat | **Dipilih tangbin** |
| B. Godot, dikirim sebagai file APK | Native, performa lebih baik | Setiap revisi harus download dan install APK ulang, sehingga iterasi lambat | Tidak dipilih |
| Unity | Paling matang untuk mobile | Butuh tangbin menginstal editor | Dicoret |
| Unreal | Grafis tinggi | Terlalu berat untuk HP, padahal grafis realistis tidak dibutuhkan | Dicoret |

Alasan memilih A: di tahap mencari "rasa" game, kecepatan iterasi lebih penting daripada performa maksimal.

## 5. Keputusan desain
### 5.1 Gaya main (diputuskan tangbin)
- **Runner**: dino berlari otomatis ke depan, pemain bereaksi. Bukan gaya maju per langkah.
- Stage punya garis akhir (goal). Ini bukan mode tanpa akhir.

### 5.2 Kontrol (aksi boleh digabung, disetujui tangbin; pemetaan di bawah adalah usulan Claude)
- Track 3 jalur. Geser kiri/kanan = pindah jalur ("belok").
- Geser atas = lompat. Geser bawah = nunduk.
- Tap = Basic Attack (BA).
- Tahan lalu lepas = Special Attack (SA), memakai meter energi.
- "Lari biasa" otomatis. "Lari cepat" dilebur menjadi BA Bronto dan Stego.
- PC: panah/WASD, Spasi = BA, Shift = SA.

### 5.3 Dinosaurus (dari tangbin)
| Dino | BA | SA |
|---|---|---|
| Bronto | Melaju lebih cepat untuk menerobos | Berguling 2x untuk menerobos |
| T-Rex | Seruduk | Gigit 2x |
| Stego | Melaju lebih cepat untuk menerobos | Berputar ke samping, memukul dengan ekor |

BA Bronto dan Stego sengaja dibiarkan sama untuk v1 (keputusan tangbin). Pembedanya ada di SA.

### 5.4 Stage dan wave (dari tangbin)
- 1 stage = 3 wave, total 90 sampai 180 detik.
- Wave 1: rintangan normal. Wave 2: rintangan 2x. Wave 3 (final): rintangan 3x dan efek **danger**.
- Ada dino yang direkomendasikan per stage, tapi pemain bebas memilih dino lain.
- Ada misi reguler dan misi khusus per stage.
- Konten v1:
  - Tutorial
  - Stage 1 "Land": menyeberangi sungai dan daratan hijau
  - Stage 2 "Dirt": menyeberangi danau lumpur dan gurun
  - Stage 3 "Forest": menyeberangi rawa dan hutan
- Tingkat kesulitan naik di setiap stage.

### 5.5 Arah visual dan audio (usulan Claude, disetujui secara implisit)
- 3D stylized: bentuk bulat dan chunky, full colour, cerah. "Detail" ditaruh pada animasi dan dekorasi lingkungan, bukan jumlah poligon.
- Efek serangan bergaya kartun: rintangan pecah menjadi bintang/debu, tanpa darah.
- Efek danger wave 3 harus terbaca tanpa suara: langit memerah, layar bergetar, ada meteor, dan getaran HP (vibration API).

### 5.6 Nyawa dan gagal (disetujui tangbin)
- Dino punya **3 hati**. Tabrakan: dino tersandung sebentar, hati berkurang 1.
- Hati habis: ulang dari **awal wave yang sedang berjalan**, bukan awal stage.
- Tujuan: anak-anak tetap bisa tamat; pemain dewasa mengejar "tamat tanpa kena".

### 5.7 Misi, hadiah, progres (disetujui tangbin)
- **Misi reguler** (contoh): tamatkan stage; kumpulkan 50 telur emas; hancurkan 10 batu.
- **Misi khusus** (contoh): tamat tanpa tertabrak; tamat memakai dino rekomendasi.
- Setiap misi memberi **bintang**. Bintang membuka stage dan dino berikutnya.
- Awal: hanya Bronto terbuka; T-Rex dan Stego terbuka lewat progres. Progres disimpan lokal di perangkat.
- Butuh: koleksi telur emas di track, layar hasil (bintang & misi), peta stage, simpan progres.

### 5.8 Target serangan dan pengejar (disetujui tangbin)
- Yang bisa diserang hanya **benda** (batu, batang kayu, sarang semak, dll.). Tidak ada makhluk hidup sebagai target.
- Rintangan dibagi: harus dihindari (pindah jalur/lompat/nunduk) dan bisa dihancurkan (BA/SA). Tiap stage wajib punya keduanya supaya BA/SA bermakna.
- Ada **awan debu meteor** yang mengejar dari belakang. Di wave 3 awan ini mendekat dan terlihat di layar, menjadi bagian dari efek danger.

### 5.9 Keputusan Rukia (SA) yang perlu dicek tangbin
- **Patokan performa**: HP Android kelas menengah (sekitar 3 tahun terakhir, RAM 4 GB). Belum ada HP tes spesifik.
- **Dino laut/udara**: v1 tidak mendesain gerakannya. Kode gerak dino dibuat modular (satu modul per tipe), jadi tipe baru bisa ditambah tanpa membongkar sistem lari 3 jalur.
- **Format aset**: model dan animasi dalam glTF/GLB dengan nama animasi standar (run, jump, duck, ba, sa, hit); audio dalam OGG/MP3. Untuk v1, Claude membuat ulang aset sesuai arahan tangbin. Aset buatan tangbin bisa menggantikan file dengan nama yang sama.

## 6. Diserahkan ke builder
- Pilihan Three.js atau Babylon.js, struktur kode, dan cara hosting link uji.
- Pipeline aset (prosedural lewat kode, atau Blender headless di cloud), dengan syarat aset bisa diganti.
- Jenis rintangan per tema, angka tuning (kecepatan, jarak rintangan, isi meter SA), dan isi tutorial.
- Musik dan SFX original untuk v1 (boleh berupa placeholder sederhana).
