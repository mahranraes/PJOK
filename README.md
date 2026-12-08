# PJOK Guru SMP – APK Android

Folder `www/` berisi aplikasi web (PWA). GitHub Actions membungkusnya dengan Capacitor menjadi APK.

## Cara membuat APK
1. Buat repository baru di GitHub (boleh private).
2. Unggah **semua isi** folder ini, termasuk folder tersembunyi `.github`.
3. Buka tab **Actions** → workflow **Build APK** → **Run workflow** (atau otomatis berjalan saat push ke `main`).
4. Tunggu sekitar 5–8 menit. Buka run yang selesai, lalu unduh **PJOK-Guru-APK** di bagian *Artifacts* (file zip berisi `PJOK-Guru-SMP.apk`).
5. Salin APK ke HP, buka, dan izinkan *Install dari sumber tidak dikenal*.

Untuk membuat Release dengan APK terlampir, beri tag, misalnya `git tag v1.0 && git push --tags`.

## Memindahkan data dari versi web ke APK
Penyimpanan APK terpisah dari browser. Di versi web buka **Cadangan Data → Unduh cadangan**, lalu di APK buka **Cadangan Data → Pulihkan**.

## Catatan
- APK yang dihasilkan adalah build *debug* (cukup untuk dipasang langsung). Untuk Play Store diperlukan build release bertanda tangan.
- Menyimpan PDF/Word/Excel dan cadangan di APK membuka lembar Bagikan/Simpan Android (lihat `www/android-shim.js`).
