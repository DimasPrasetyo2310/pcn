# Dashboard Pencapaian Salesperson (MITRA10 Percetakan Negara)

File dikelompokkan per project; lihat [PETA_FILE.md](PETA_FILE.md).

## Alamat situs (GitHub Pages)

- Beranda: https://dimasprasetyo2310.github.io/pcn/
- Dashboard Salesperson: https://dimasprasetyo2310.github.io/pcn/dashboard.html
- Setiap push ke `main` diterbitkan otomatis oleh `.github/workflows/pages.yml`.
- Link tim sales (hanya baca, tanpa login): `dashboard.html?t=TOKEN`. Token dikelola di tabel `share_links` (lihat `supabase/salesperson/tim_share_link.sql`); token tidak disimpan di repo.

Situs statis dengan login Supabase. Tidak perlu npm install atau bundler.

```
public/
  index.html        mengarah ke login
  login.html        halaman masuk
  dashboard.html    dashboard (menjaga sesi, menampilkan peran)
  config.js         URL dan publishable key Supabase
  js/login.js
  js/dashboard.js
  monitoring.html   monitoring sales bulanan level toko (traffic, invoice, basket size, sales)
  js/monitoring.js
supabase/bersama/schema.sql tabel dan aturan akses (sudah dijalankan di proyek Anda)
build-config.js     menulis public/config.js dari environment variables
```

## Peran
- admin: melihat, mengunggah, menghapus data, dan mengatur peran.
- editor: melihat, mengunggah, dan menghapus data.
- viewer: hanya melihat. User baru otomatis menjadi viewer.

## Langkah pemasangan
1. Supabase, Authentication, Sign In / Providers, Email: matikan "Allow new users to sign up" supaya hanya user buatan Anda yang bisa masuk.
2. Authentication, Users, Add user: buat akun untuk Anda dan tim (centang Auto Confirm User).
3. Jadikan akun Anda admin lewat SQL Editor: `select public.set_user_role('EMAIL-ANDA','admin');` (fungsi ada di supabase/bersama/setup_login_portal.sql).
   `update public.user_roles set role='admin' where email='EMAIL-ANDA';`
   Untuk editor: `update public.user_roles set role='editor' where email='EMAIL-TIM';`
4. Pasang situs:
   - Vercel atau Netlify: hubungkan folder ini, isi environment variable
     `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
     Build command `node build-config.js`, publish directory `public` (sudah diatur di vercel.json dan netlify.toml).
   - Cloudflare Pages (gratis): Workers & Pages, Create, Pages, Connect to Git, pilih repo ini. Framework preset `None`, build command dikosongkan, build output directory `public`. `public/config.js` sudah berisi alamat dan kunci publik Supabase, jadi environment variable tidak perlu diisi. Setelah alamat baru jadi, tambahkan alamat itu di Supabase, Authentication, URL Configuration (Site URL dan Redirect URLs).
   - Tanpa build: edit `public/config.js` lalu unggah folder `public` ke hosting statis apa pun.
5. Buka situs, masuk sebagai admin, lalu unggah file penjualan (misalnya salesperson_mtd.xlsx) dan file jadwal (SCHEDULE_NOV_SALES.xlsx).

Mencoba di komputer sendiri: isi `public/config.js`, lalu `npx serve public` dan buka alamat yang ditampilkan.

## Monitoring sales bulanan (level toko)
Halaman `monitoring.html` memakai login dan peran yang sama. Datanya dari tabel `store_daily` dan `store_day_category` (lihat `supabase/monitoring/monitoring_store.sql`).
Admin dan editor mengunggah dua file: Report Compare FFC and Nav (traffic, invoice, sales NAV dan FFC) dan Sales Detail Report (sales per kategori). Data pada tanggal yang sama diganti.

## Monitoring penjualan YTD
Halaman `ytd.html` (`js/ytd.js`, `js/ytd_ppt.js`, `ytd_ppt.css`) memakai login yang sama.
- Data harian dibaca dari tabel `store_ytd_pack` (lihat `supabase/monitoring/ytd_pack.sql`): kind `main` (sales per hari x kategori x master brand x tipe brand x source, invoice & traffic, budget & phasing) dan `item` (sales & qty per hari x item). Isinya JSON yang dipotong per `idx`.
- Admin/editor mengganti data lewat tombol "Unggah data YTD" (file `.json.gz` yang disiapkan dari Retail and Distribution Sales + Report Compare FFC and Nav).
- Filter bulan/tanggal berlaku untuk kartu, grafik, tabel, popup master brand -> item, dan mode presentasi.
- Mode presentasi: slide 16:9 per zonasi (judul, detail zonasi, kategori + spotlight minus, master brand, item, plan berikutnya). Plan disimpan di `store_ytd_review` (dataset `plan:<zona>`). Tombol "Cetak / PDF" mencetak slide.

## Mode presentasi MTD (Monitoring Sales Bulanan)
Tombol "Mode presentasi" di `monitoring.html` (`js/mtd_ppt.js`, `ytd_ppt.css`, `deck_anim.css`). Pilih zonasi, bulan, dan tanggal akhir.
- Data dari RPC `mtd_pack` dan `sp_mtd` (lihat `supabase/monitoring/mtd_ppt.sql`), `dashboard_schedule` (zonasi & target salesperson), `store_budget_monthly` + `store_budget_phasing`.
- Slide: judul, detail zonasi, kategori (+ spotlight minus & growth per minggu), master brand, item, spotlight item minus, salesperson per zonasi, salesperson < 60%, plan, penutup.
- Animasi bisa dimatikan (tombol "Animasi"); mengikuti pengaturan "kurangi gerakan" perangkat. Plan per bulan per zonasi disimpan di `store_ytd_review` (dataset `mtdplan:YYYY-MM:<zona>`), dapat diedit admin/editor.

## Pemeriksaan otomatis

- `node tests/undef.js public` memeriksa sintaks dan identifier yang tidak dikenal.
- `node tests/smoke.js` memuat semua halaman di Chromium dengan Supabase palsu dan gagal bila ada error JS.
- `node tests/hemat.js` memastikan data hanya diunduh ulang bila berubah (`public/js/hemat.js`).
- Order Movement di halaman salesperson diambil paling sering tiap 10 menit (tombol muat ulang mengambil saat itu juga; `node tests/movement.js`). Bagian lain mengambil jadwal lewat `jadwal()` di `hemat.js`.
- `node tests/bulan.js` memastikan pergantian bulan: histori yang sudah dihapus tidak tampil dan MTD hanya menghitung bulan berjalan (halaman salesperson dan link tim).
- Halaman YTD hanya tampil untuk admin, Store Manager, dan Asst Manager (`public/js/akses.js`, diuji `node tests/akses.js`). Ini penyaring tampilan; hak baca database tidak berubah.
- Workflow `Pemeriksaan kesehatan dashboard` menjalankan keduanya di setiap push, PR, dan setiap hari.

### Edit teks presentasi (YTD & MTD)
Admin/editor bisa menekan **Edit teks** di toolbar presentasi, lalu klik judul, subjudul, judul bagian, catatan, label kartu, atau poin untuk mengubahnya (Enter = selesai). Perubahan tersimpan otomatis di `store_ytd_review`: YTD per zonasi (`txt:<zona>`), MTD per bulan per zonasi (`mtdtxt:YYYY-MM:<zona>`). Tombol **Kembalikan teks asli slide ini** menghapus perubahan pada slide yang sedang dibuka. Angka di kartu, tabel, dan grafik tetap mengikuti data.

### Presentasi Private Brand (Monitoring Sales Bulanan)
Tombol **Presentasi Private Brand** di Monitoring membuka deck Private Brand Jan–Nov dibanding tahun lalu: per zonasi, kategori, master brand, item per kategori, serta pencapaian tim PB (ranking, tren bulanan, "paling sering 100%" dengan konfeti, dan slide motivasi).
- Data dari paket ringkas `store_ytd_pack` kind `pb` (diunggah admin/editor lewat tombol **Unggah paket PB** di dalam presentasi), disimpan di browser sehingga hanya diunduh ulang saat ada unggahan baru. Tidak memuat data YTD besar.
- Aturan: hanya Type/Master Type Brand = Private Brand; pencapaian salesperson = PB di kategori zonasinya dibanding budget PB per orang; PB di luar zonasi ditampilkan sebagai kolom informasi; bulan sebelum karyawan baru mulai tidak dihitung.
- Plan per zonasi: `store_ytd_review` dataset `pbplan:<zona>`; editan teks: `pbtxt:<zona>`.
- Uji hitungan: `node tests/pb_calc.js`.
