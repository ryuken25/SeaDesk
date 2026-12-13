# SeaDesk Rust untuk SeaPhone (Windows x64)

Ekstrak paket ZIP ke satu folder dan buka `seadesk-rust.exe`. Memerlukan Microsoft Edge WebView2 Evergreen Runtime. Aplikasi ini independen dari SeaPhone. Tidak perlu .NET maupun instalasi Rust untuk menjalankan build portable.

## Masuk di aplikasi
1. Pilih nomor panel di toolbar, lalu **Login email**. Halaman milik `https://cloud.seaphone.net/login-email` akan terbuka di panel tersebut.
2. Masukkan alamat Gmail atau email yang didukung SeaPhone. Selesaikan verifikasi yang ditampilkan di halaman resmi. Tidak perlu memberikan password Gmail ke SeaDesk. Akun dan kebijakan login dikelola SeaPhone.
3. Tekan **Daftar HP**, pilih perangkat, dan gunakan **+ Panel** untuk membuka perangkat lain. Posisi panel mengikuti urutan nomor yang tersisa dari kiri ke kanan. Semua panel memakai satu profil sesi di `%LOCALAPPDATA%\SeaDeskRust\WebProfile`, terpisah dari Chrome dan SeaDesk versi C#.

Memakai alamat `@gmail.com` di form email berbeda dari tombol OAuth **Continue with Google**. Jika Google menolak browser tertanam, gunakan jalur email dalam panel. **Browser eksternal** membuka situs resmi di browser default, bukan memindahkan atau menyinkronkan sesi ke aplikasi. SeaDesk tidak membaca token, inbox, password, atau OTP, dan tidak menyalin sesi dari browser lain. Untuk keluar dari akun, gunakan menu logout SeaPhone.

Maksimum 4 panel manual. **Muat ulang**, **Tutup**, dan **Daftar HP** hanya berlaku ke panel yang dipilih dan bisa mengakhiri tampilan streaming di panel itu. Batas jumlah stream ditentukan penyedia.

## Baru di 0.2.0
- **Lab QA lokal** membuka simulator offline terpisah. Centang pengikut untuk tap/swipe dari HP 1. Pause membatalkan gesture aktif, Resume tidak memutar ulang input. Pilihan target bulk paste terpisah dari pilihan pengikut. Pilih misalnya HP 1 dan HP 3, isi dua baris, lihat pratinjau, lalu terapkan. Tidak mengirim input ke SeaPhone.
- **Drop ke Files:** dari satu perangkat, buka menu resmi **File Upload**, lalu tarik satu file dari Explorer ke dalam panel itu. SeaDesk mencoba memilih tab Files, menambahkan file, dan memulai item baru melalui kontrol resmi. Tidak membuka menu Apps atau meminta instalasi. Jika tidak mengenali tujuan/tab, drop ditolak. Status transfer dan keputusan vendor atas file tetap ditentukan SeaPhone. Tidak ada jaminan transfer lebih cepat. Belum diuji pada perangkat live.

## Build dan uji
Dari folder sumber di Windows x64 dengan toolchain Rust MSVC dan Windows SDK:

```
cargo test --release --locked
cargo build --release --locked
.\target\release\seadesk-rust.exe --smoke-test
```

Smoke test memakai profil sementara dan halaman HTML lokal, tanpa jaringan atau login. Test ini tidak membuktikan login atau stream perangkat produksi.
