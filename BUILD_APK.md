# ToolsOptimizeMine v1.50 - Versi Android (APK)
Dibuat oleh MorganTzyy - Didukung oleh Claude AI

## Cara 1 (paling mudah, tanpa install apa pun): build di GitHub
1. Buat akun di github.com, lalu klik "New repository" (nama bebas, pilih Public atau Private).
2. Di repository itu klik "Add file" > "Upload files". Ekstrak ZIP ini dulu, lalu seret SEMUA isi foldernya
   (termasuk folder `.github`) ke halaman upload. Klik "Commit changes".
   Kalau folder `.github` tidak ikut: klik "Add file" > "Create new file", ketik nama
   `.github/workflows/build-apk.yml`, lalu tempel isi file `build-apk.yml` dari ZIP.
3. Buka tab "Actions". Pilih "Build APK" > "Run workflow". Tunggu sekitar 5-10 menit sampai centang hijau.
4. Klik hasil run-nya, lalu di bagian "Artifacts" download `ToolsOptimizeMine-v1.50-APK`.
5. Ekstrak ZIP itu, kirim `ToolsOptimizeMine-v1.50.apk` ke HP, lalu buka dan install.
   Jika diminta, izinkan "Install dari sumber tidak dikenal".

## Cara 2: build sendiri dengan Android Studio
Butuh Node.js dan Android Studio.
    npm install
    npm run build
    npx cap add android
    npx cap sync android
    npx cap open android
Di Android Studio pilih Build > Build APK(s). Untuk versi 1.50, ubah di
android/app/build.gradle: versionCode 150 dan versionName "1.50".

## Catatan
- Hasil convert/optimize dibagikan lewat tombol "Simpan / Bagikan" (simpan ke Files, Drive, WhatsApp, dll).
- CurseForge butuh API key gratis (console.curseforge.com), isi di menu Setting.
