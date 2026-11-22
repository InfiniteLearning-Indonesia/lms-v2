# Panduan Menjalankan Frontend Preview

> Panduan ini untuk membuka dashboard fixture lokal sebagai Mentee, Mentor, Fasilitator, atau Admin.
> Preview hanya untuk melihat dan mencoba UI. Ini bukan login sungguhan dan tidak menyimpan perubahan ke backend.

## 1. Buka terminal dan masuk ke folder frontend

```bash
cd "/Users/infinitelearning/Documents/GitHub Projects/Infinite Learning Projects/LMS Project/lms-v2"
```

Jika baru pertama kali membuka project atau dependency belum terpasang, jalankan:

```bash
npm ci
```

Langkah instalasi cukup dilakukan sekali, atau diulang setelah dependency project berubah.

## 2. Pilih actor preview

Jalankan **satu** command berikut. Actor harus dipilih saat server dinyalakan.

### Mentee / Student

```bash
LMS_DEV_PREVIEW_ACTOR=student npm run dev:preview -- -p 3101
```

Buka [http://localhost:3101/app](http://localhost:3101/app). Class fixture:

```text
/app/classes/bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
```

### Mentor / Teacher

```bash
LMS_DEV_PREVIEW_ACTOR=teacher npm run dev:preview -- -p 3101
```

Buka [http://localhost:3101/app](http://localhost:3101/app). Class fixture dan halaman Learning:

```text
/app/classes/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
/app/classes/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/learning
```

### Fasilitator

```bash
LMS_DEV_PREVIEW_ACTOR=facilitator npm run dev:preview -- -p 3101
```

Buka [http://localhost:3101/app](http://localhost:3101/app), lalu pilih Class. Class fixture:

```text
/app/classes/bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
```

Fasilitator tersedia sebagai view baca terbatas, dengan akses fixture untuk Class, peserta, progres, dan kehadiran.

### Admin / Site Admin

```bash
LMS_DEV_PREVIEW_ACTOR=siteAdmin npm run dev:preview -- -p 3101
```

Buka halaman Admin:

```text
http://localhost:3101/app/admin/classes
```

Halaman Admin lainnya:

```text
http://localhost:3101/app/admin/users
http://localhost:3101/app/admin/reports
http://localhost:3101/app/admin/audit
http://localhost:3101/app/admin/migrations
```

> Perhatikan kapitalisasi `siteAdmin`; nilai actor harus persis seperti di atas.

## 3. Ganti actor atau role

Preview tidak menyediakan pengalih role di dalam dashboard. Untuk melihat role lain:

1. Kembali ke terminal tempat server berjalan.
2. Tekan `Ctrl+C` untuk menghentikan server.
3. Jalankan command actor yang baru.
4. Buka kembali URL preview di browser.

Jika port `3101` sedang dipakai, gunakan port lain, misalnya `3102`:

```bash
LMS_DEV_PREVIEW_ACTOR=teacher npm run dev:preview -- -p 3102
```

Kemudian buka `http://localhost:3102/app` atau route yang dituju.

## 4. Catatan tentang preview

- Gunakan `npm run dev:preview`, bukan `npm run dev`, agar fixture actor tersedia.
- Jika tidak mengatur `LMS_DEV_PREVIEW_ACTOR`, actor default adalah `student`.
- Preview hanya aktif dalam mode development dan memakai fixture lokal.
- Preview tidak membuat session login atau mengubah backend.
- Final command yang menunggu integrasi backend tetap disabled atau menampilkan dependency state.
- Nilai actor yang tersedia: `student`, `teacher`, `teacherStudent`, `facilitator`, `siteAdmin`.
