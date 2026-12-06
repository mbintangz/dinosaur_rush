# Panduan Virtual Office 🦕🏢

Virtual office ("Tangbin Gamehouse") adalah halaman buat mantau tim agent Dinosaur Rush sekilas: siapa lagi kerja, siapa lagi nunggu kamu, dan siapa lagi santai.

**Buka:** https://mbintangz.github.io/dinosaur_rush/office/
Bisa di HP dan PC. Mau lihat contoh tampilan tanpa data asli? Tambahin `?demo=1`.

<img src="img/vo-01-siang.jpg" alt="Virtual office siang: studio isometrik dengan 6 agent, statistik di atas, panel Tim di kanan" width="720">

---

## 1. Bagian atas: header & statistik

| Bagian | Artinya |
|---|---|
| **Update · jam** | Data terakhir berhasil diambil jam segitu. Titiknya 🟢 kalau realtime (atau demo), 🟡 kalau lagi pakai cadangan GitHub. 🟠 **data tertunda** = gagal ngambil, dicoba lagi otomatis |
| 🟢 **Realtime** / 🟡 **GitHub (bisa telat 5 mnt)** / 🧪 **Demo** | Sumber status. Demo = data contoh dari `?demo=1`. Realtime = langsung dari database (beberapa detik). GitHub = cadangan, bisa telat sampai 5 menit (lihat bagian 6) |
| 🖼️ **Ganti avatar** | Pasang gambar avatar sendiri (bagian 4) |
| **Jam WIB** | Jam sekarang |
| **Auto / Siang / Malam** | Tema. Auto = siang jam 06.00–17.59 WIB, malam di luar itu. Pilihanmu diingat di browser |

Empat kotak statistik:

| Kotak | Artinya |
|---|---|
| **Aktif** (mis. 5/6) | Jumlah agent yang statusnya bukan idle |
| **Sprint** (mis. 2/4) | Jumlah centang `- [x]` / total checklist di file plan sprint aktif |
| **PR open** | Pull request yang masih kebuka di repo |
| **CI dev** | Status CI terakhir di `development`: ✅ Hijau, ❌ Merah, 🟡 Jalan |

## 2. Ruangan studio

Studio-nya satu ruangan terbuka dilihat dari atas miring (isometrik):

| Zona | Isinya | Dipakai buat |
|---|---|---|
| **Area kerja** (tengah, karpet hijau) | 5 meja | Agent yang lagi kerja/review/nunggu |
| **Ruang kaca** (kiri belakang) | meja Aizen | Aizen kerja |
| **Pojok server** (kiri) | rak server, lampu LED | dekorasi |
| **Pantry** (kiri depan) | mesin kopi, kulkas, meja bar | ngopi, makan mi |
| **Lobby** (depan) | meja resepsionis, patung Bronto | dekorasi |
| **Lounge & pojok game** (kanan depan) | sofa, bean bag, TV, arcade, rak figur dino | main game, tidur, baca |
| **Ruang rapat** (kanan belakang) | meja panjang, TV, whiteboard | ngobrol |
| **Dinding belakang** | jendela, papan kanban | peregangan |

**Geser** (drag satu jari / mouse) buat menggeser kamera, **cubit** (dua jari) atau **scroll mouse** buat zoom.

<img src="img/vo-02-malam-hp.jpg" alt="Virtual office malam di HP: lampu meja nyala, jendela berbintang, panel Tim di bawah" width="300">

Malam hari lampu meja, lampu gantung, dan layar-layar nyala, jendelanya jadi langit berbintang.

## 3. Status agent: baca label & panel Tim

Tiap agent punya label nama di atas kepala, dan kartu di panel **Tim** (kanan di PC, bawah di HP).

| Status | Di ruangan | Di panel |
|---|---|---|
| **kerja** | duduk di meja, ngetik ⌨️ | **Kerja** |
| **review** | di meja, ngecek 🔍 | **Review** |
| **nunggu** | berdiri di meja, angkat tangan ✋ + balon **!** merah | **Nunggu kamu**: artinya dia nunggu jawaban/keputusanmu |
| **idle** | jalan ke zona lain dan ngapain aja (lihat bawah) | **💤 Idle · aktivitas** |

Di kartu juga ada: tugas singkat, **"update jam"** (kapan statusnya terakhir diubah), dan **"sejak x mnt lalu"**.
Kalau status non-idle nggak berubah lebih dari **2 jam**, muncul **⏳ mungkin basi**: bisa jadi agent-nya lupa update.

**Aktivitas idle** (cuma hiburan, bukan data asli):

| Aktivitas | Tempat |
|---|---|
| 🎮 main game | pojok game |
| ☕ ngopi | mesin kopi |
| 🍜 makan mi | pantry |
| 💬 ngobrol (berdua) | ruang rapat / tengah |
| 📖 baca | rak buku |
| 🙆 peregangan | jendela, atau di meja pas baru berdiri |
| 😴 tidur | sofa |

Aturannya: agent yang baru selesai kerja selalu peregangan dulu 10 detik. Malam hari dan kalau udah idle lebih dari 1 jam, mereka lebih sering tidur. Aktivitas dipilih acak tapi tetap sama tiap blok 10 menit, jadi dua orang yang buka halaman barengan lihat hal yang sama.

**Jurnal** (di bawah panel Tim): 20 kejadian terakhir dalam jam WIB, gabungan perubahan status agent, push, PR, dan CI.

## 4. Tap avatar 👋

Tap (atau klik) avatar mana aja: dia noleh, melambai, terus muncul balon sapaan. Tiap agent punya 3 sapaan yang gantian. Kalau dia lagi **nunggu**, sapaannya jadi "Bro, gue lagi nunggu jawaban lo nih 🙋".
Area tap-nya sengaja dibikin lebih besar dari badannya biar gampang kena di HP. Geser kamera nggak dihitung sebagai tap.

## 5. Ganti avatar 🖼️

<img src="img/vo-03-ganti-avatar.jpg" alt="Panel Ganti avatar: tombol Impor banyak, 6 slot dengan Pilih gambar dan Hapus, Reset semua, Tutup" width="560">

Mau avatar sesuai selera sendiri? Tekan **🖼️ Ganti avatar**.

**Cara cepat: Impor banyak (semua sekaligus)**
1. Tekan **📥 Impor banyak**, lalu pilih beberapa gambar sekaligus (maks 6, satu per agent).
2. Muncul daftar **"Cek dulu sebelum disimpan"**. Tiap gambar punya pratinjau dan pilihan **buat siapa**. Kalau nama file-nya ngandung nama agent (misal `rukia.png`), langsung kepilih otomatis. Sisanya diisi berurutan, tinggal kamu ganti kalau salah.
3. Centang **Hapus latar** udah nyala otomatis kalau latarnya polos (misal putih). Matiin kalau hasilnya kepotong aneh.
4. Tekan **Simpan semua**, atau **Batal** kalau nggak jadi. Kalau ada 2 gambar buat orang yang sama, yang terakhir yang dipakai.

**Per agent**: di slot tiap agent tekan **Pilih gambar** / **Ganti**. **Hapus** = balik ke avatar chibi bawaan. **Reset semua** = hapus semua gambar.

Gambarnya langsung kepasang di ruangan dan jadi foto kecil di panel Tim.

Penting:
- Gambar **cuma disimpan di browser itu** (IndexedDB). Hapus latar dan potongnya juga dikerjain di HP/PC-mu sendiri, nggak ada yang di-upload ke mana pun, nggak masuk repo, nggak kelihatan orang lain. Buka di HP/browser lain = avatar bawaan lagi.
- Kalau data situs dihapus atau buka di mode Samaran, gambarnya hilang (dan di mode Samaran memang nggak bisa nyimpen).
- Format **PNG, JPG, atau WebP**, maks **8 MB**. Gambar otomatis dipotong rapat ke badan karakternya dan diperkecil ke maks 512 px, jadi tinggi semua avatar seragam.

Tips biar bagus:
- Paling bagus: **PNG/WebP yang udah transparan**. Kalau nggak punya, gambar dengan **latar putih polos** juga oke, latarnya dihapus otomatis. Latar ramai (foto, gradasi) nggak bisa dihapus otomatis.
- Gambar **badan penuh, berdiri tegak** lebih enak dilihat daripada cuma wajah. Rasio tegak (lebih tinggi daripada lebar) paling pas.
- Kasih nama file sesuai agent (`aizen.png`, `ichigo.png`, dst.) biar Impor banyak langsung masangin ke orang yang benar.
- Gambar statis tetap kelihatan hidup: jalan, duduk, melambai, dan aktivitas idle dianimasikan dengan goyang/lompat kecil.

## 6. Dari mana datanya

```
agent  ──scripts/office-status.sh──►  status.json di branch office-status
                                         │
               (jalur cepat, opsional) ──┼──► Firebase /office/status ──► halaman (Realtime, ±beberapa detik)
                                         │        ▲
                                         └── Action office-relay.yml (±15–40 dtk)
                                         │
                                         └──► raw.githubusercontent.com ──► halaman (cadangan, telat ≤ 5 mnt)
```

- **Status agent**: dari `status.json` di branch `office-status`.
  - **Realtime (utama)**: halaman langganan ke Firebase Realtime Database. Status berubah dalam hitungan detik.
  - **GitHub (cadangan)**: kalau Firebase error 3× dalam 30 detik, halaman otomatis pindah ke GitHub, baca `status.json` tiap 30 detik (60 detik kalau lagi gagal). CDN GitHub nge-cache sampai 5 menit, jadi bisa telat.
  - Paksa mode GitHub: tambahin `?rt=0` di link.
- **Progres sprint**: file plan sprint aktif, tiap 60 detik.
- **PR open, CI, jurnal**: GitHub API publik tanpa login, tiap 5 menit (batasnya 60 request/jam per IP). Kena limit = badge 🟠 data tertunda.

## 7. Setup Firebase relay (buat yang ngurus repo)

Ini sekali setup. Jangan pernah taruh secret di kode, di `status.json`, atau di chat.

1. **Bikin database**: di Firebase console, bikin project, lalu **Realtime Database** (region Asia Tenggara biar dekat).
2. **Rules** (cuma bagian status yang boleh dibaca publik, nulis cuma lewat secret):
   ```json
   {
     "rules": {
       ".read": false,
       ".write": false,
       "office": { "status": { ".read": true } }
     }
   }
   ```
3. **Database secret**: Project settings → Service accounts → Database secrets. Simpan ke GitHub repo: **Settings → Secrets and variables → Actions**:
   - Secret `FIREBASE_DB_SECRET` = database secret tadi.
   - (Opsional) Variable `FIREBASE_DB_URL` = URL database. Kalau kosong, workflow pakai URL bawaan yang tertulis di `office-relay.yml`.
4. **URL di halaman**: URL database (bukan secret, aman publik) ada di `office/src/data/realtime.ts` (`RT_URL`). Ganti kalau pindah database.
5. **Workflow di dua branch**: GitHub ngejalanin workflow push dari file di branch yang di-push, jadi `.github/workflows/office-relay.yml` harus ada juga di branch `office-status`. Kalau versi di `development` berubah, salin juga ke `office-status`.
6. **Cek**: jalanin `scripts/office-status.sh inoue idle ""`, buka tab **Actions → office-relay**. Log yang benar cuma `relay ok HTTP 200`. Halaman office harus nunjukin 🟢 **Realtime**.

Kalau secret belum diisi, relay cuma ngasih notice "relay dilewati" dan halaman tetap jalan lewat GitHub.

**Jalur cepat agent (opsional)**: kalau sesi agent punya env `DR_RT_URL` dan `DR_RT_SECRET`, `office-status.sh` juga langsung nulis status agent itu ke Firebase (≤ 3 detik). Gagal = diam aja, relay Action yang nyusul. Isi env ini lewat pengaturan environment, jangan di-commit.

**Kalau realtime mati:**

| Gejala | Coba ini |
|---|---|
| Header 🟡 GitHub terus | Cek tab Actions → office-relay ijo? Rules `office/status` `.read: true`? URL di `realtime.ts` benar? |
| Relay merah `HTTP 401` | Secret salah atau udah diganti di Firebase. Update `FIREBASE_DB_SECRET` |
| Relay nggak jalan sama sekali | `office-relay.yml` belum ada di branch `office-status` |
| Status nggak berubah sama sekali | Agent belum jalanin `office-status.sh`, atau push-nya gagal |

## 8. Buat agent: update status

Aturan lengkapnya di [`office/STATUS_PROTOCOL.md`](../office/STATUS_PROTOCOL.md). Ringkasnya:

```bash
scripts/office-status.sh <role> <kerja|review|nunggu|idle> "<tugas singkat, maks 60 karakter>"
```

- Mulai task → `kerja`. Review/tes kerjaan orang → `review`. Nunggu tangbin → `nunggu`. Selesai → `idle`.
- `status.json` **publik**: jangan isi rahasia, token, email, atau info pribadi.

## 9. Parameter URL

| Param | Fungsi |
|---|---|
| `?demo=1` | Data contoh, tanpa ngambil data asli |
| `?rt=0` | Matiin realtime, paksa pakai GitHub |
| `?quality=high\|mid\|low` | Paksa kualitas grafis (default otomatis turun kalau < 45 fps) |
| `?stats=1` | Tampilkan FPS & draw call |
