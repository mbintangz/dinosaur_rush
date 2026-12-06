# Protokol status Virtual Office

Halaman: https://mbintangz.github.io/dinosaur_rush/office/ (tambah `?demo=1` buat lihat contoh tampilan).

Status tiap agent disimpan di `status.json` pada branch **`office-status`** (branch khusus, nggak memicu deploy dan nggak ngotorin `development`). Halaman office baca file ini tiap 60 detik.

## Cara update
```bash
scripts/office-status.sh <role> <state> "<tugas singkat>"
# contoh
scripts/office-status.sh ichigo kerja "Bikin tombol pause"
scripts/office-status.sh rukia nunggu "Nanya target FPS ke tangbin"
scripts/office-status.sh ichigo idle ""
```
- `role`: `aizen`, `rukia`, `ichigo`, `urahara`, `ulqiorra`, `inoue`.
- Script ini menulis lewat `git push` ke `office-status` (izinnya bagian dari rencana virtual office yang di-merge tangbin di PR 4). Kalau ada agent lain yang nulis barengan, push-nya ditolak, lalu script otomatis ambil ulang dan coba lagi (maks 3x), jadi update nggak ada yang hilang.
- Butuh `git` dan `node`. Nggak perlu token tambahan selain akses push repo yang udah dipakai sesi.

## Kapan wajib update
| Kejadian | State |
|---|---|
| Mulai kerjain task | `kerja` |
| Lagi review / tes kerjaan orang lain | `review` |
| Nunggu jawaban / keputusan tangbin | `nunggu` |
| Selesai, atau nggak ada yang dikerjain | `idle` |

Status non-`idle` yang nggak berubah lebih dari 2 jam ditandai "⏳ mungkin basi", jadi update lagi kalau task-nya masih jalan lama.

## Aturan isi
- Tugas maks **60 karakter**, satu baris (script motong otomatis).
- File ini **publik**. Jangan pernah isi rahasia, token, email, atau info pribadi siapa pun.
- Tulis dalam bahasa Indonesia santai, singkat, jelas (contoh: "Tes Sprint 1 di HP", bukan detail teknis panjang).

## Ganti sprint aktif
Progress sprint di halaman diambil dari jumlah centang `- [x]` / total di file plan sprint aktif. Pas sprint baru mulai, Aizen set sekali:
```bash
OFFICE_PLAN=docs/superpowers/plans/<plan-sprint-baru>.md scripts/office-status.sh aizen kerja "Mulai Sprint 2"
```

## Batas data
- Status & progress sprint: dibaca tiap 60 dtk dari raw.githubusercontent.com (bisa telat sampai ~1 menit).
- PR open, CI, dan jurnal GitHub: dari GitHub API publik tanpa token yang limitnya 60 request/jam per IP, jadi cuma diambil tiap 5 menit. Kalau kena limit, muncul badge "data tertunda" dan refresh mundur ke 5 menit.

## Relay realtime (Firebase)
- Tiap push `status.json` ke `office-status` menjalankan `.github/workflows/office-relay.yml`, yang menyalin file itu ke Firebase RTDB `/office/status` (≈15–40 dtk).
- GitHub menjalankan workflow push dari file di branch yang di-push, jadi `office-relay.yml` juga harus ada di branch `office-status`. Kalau workflow di `development` berubah, salin juga ke `office-status`.
- Secret `FIREBASE_DB_SECRET` cuma lewat env Action; log cuma `relay ok HTTP <kode>`. URL database publik (fallback di workflow kalau variable `FIREBASE_DB_URL` kosong).
