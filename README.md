# SeaDesk Rust untuk SeaPhone (Windows x64)

Ekstrak paket ZIP ke satu folder dan buka `seadesk-rust.exe`. Memerlukan Microsoft Edge WebView2 Evergreen Runtime. Aplikasi ini independen dari SeaPhone. Tidak perlu .NET maupun instalasi Rust untuk menjalankan build portable.

## Masuk di aplikasi
1. Pilih nomor panel di toolbar, lalu **Login email**. Halaman milik `https://cloud.seaphone.net/login-email` akan terbuka di panel tersebut.
2. Masukkan alamat Gmail atau email yang didukung SeaPhone. Selesaikan verifikasi yang ditampilkan di halaman resmi. Tidak perlu memberikan password Gmail ke SeaDesk. Akun dan kebijakan login dikelola SeaPhone.
3. Tekan **Daftar HP**, pilih perangkat, dan gunakan **+ Panel** untuk membuka perangkat lain. Posisi panel mengikuti urutan nomor yang tersisa dari kiri ke kanan. Semua panel memakai satu profil sesi di `%LOCALAPPDATA%\SeaDeskRust\WebProfile`, terpisah dari Chrome dan SeaDesk versi C#.

Memakai alamat `@gmail.com` di form email berbeda dari tombol OAuth **Continue with Google**. Jika Google menolak browser tertanam, gunakan jalur email dalam panel. **Browser eksternal** membuka situs resmi di browser default, bukan memindahkan atau menyinkronkan sesi ke aplikasi. SeaDesk tidak membaca token, inbox, password, atau OTP, dan tidak menyalin sesi dari browser lain. Untuk keluar dari akun, gunakan menu logout SeaPhone.

Maksimum 4 panel manual. **Muat ulang**, **Tutup**, dan **Daftar HP** hanya berlaku ke panel yang dipilih dan bisa mengakhiri tampilan streaming di panel itu. Batas jumlah stream ditentukan penyedia.

## Build dan uji
Dari folder sumber di Windows x64 dengan toolchain Rust MSVC dan Windows SDK:

```
cargo test --release --locked
cargo build --release --locked
.\target\release\seadesk-rust.exe --smoke-test
```

Smoke test memakai profil sementara dan halaman HTML lokal, tanpa jaringan atau login. Test ini tidak membuktikan login atau stream perangkat produksi.
