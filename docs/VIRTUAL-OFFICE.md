# Panduan Virtual Office (udah pindah) 🦕🏢

Virtual office sekarang punya repo sendiri: **[mbintangz/virtual-office](https://github.com/mbintangz/virtual-office)**.

- **Buka dashboard:** https://mbintangz.github.io/virtual-office/ (`?demo=1` buat data contoh). Alamat lama `/dinosaur_rush/office/` cuma redirect ke sana selama 30 hari.
- **Panduan lengkap** (baca dashboard, ganti avatar, setup Firebase, troubleshooting) dan **protokol status** (`STATUS_PROTOCOL.md`) ada di repo itu.
- **Agent update status** dari repo virtual-office, bukan dari repo game:

```bash
git clone https://github.com/mbintangz/virtual-office.git
cd virtual-office
scripts/office-status.sh <role> <kerja|review|nunggu|idle> "<tugas singkat, maks 60 karakter>"
```

File ini sengaja disisain cuma buat penunjuk, biar link lama ke `docs/VIRTUAL-OFFICE.md` nggak mati.
