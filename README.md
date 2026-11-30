# Dashboard Pencapaian Salesperson (MITRA10 Percetakan Negara)

## Alamat situs (GitHub Pages)

- Beranda: https://dimasprasetyo2310.github.io/pcn/
- Dashboard Salesperson: https://dimasprasetyo2310.github.io/pcn/dashboard.html
- Follow Up Customer: https://dimasprasetyo2310.github.io/pcn/followup.html
- Setiap push ke `main` diterbitkan otomatis oleh `.github/workflows/pages.yml`.
- Link tim sales (hanya baca, tanpa login): `dashboard.html?t=TOKEN`. Token dikelola di tabel `share_links` (lihat `supabase/tim_share_link.sql`); token tidak disimpan di repo.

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
supabase/schema.sql tabel dan aturan akses (sudah dijalankan di proyek Anda)
build-config.js     menulis public/config.js dari environment variables
```

## Peran
- admin: melihat, mengunggah, menghapus data, dan mengatur peran.
- editor: melihat, mengunggah, dan menghapus data.
- viewer: hanya melihat. User baru otomatis menjadi viewer.

## Langkah pemasangan
1. Supabase, Authentication, Sign In / Providers, Email: matikan "Allow new users to sign up" supaya hanya user buatan Anda yang bisa masuk.
2. Authentication, Users, Add user: buat akun untuk Anda dan tim (centang Auto Confirm User).
3. Jadikan akun Anda admin lewat SQL Editor: `select public.set_user_role('EMAIL-ANDA','admin');` (fungsi ada di supabase/setup_login_portal.sql).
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
Halaman `monitoring.html` memakai login dan peran yang sama. Datanya dari tabel `store_daily` dan `store_day_category` (lihat `supabase/monitoring_store.sql`).
Admin dan editor mengunggah dua file: Report Compare FFC and Nav (traffic, invoice, sales NAV dan FFC) dan Sales Detail Report (sales per kategori). Data pada tanggal yang sama diganti.

## Monitoring penjualan YTD
Halaman `ytd.html` (`js/ytd.js`, `js/ytd_ppt.js`, `ytd_ppt.css`) memakai login yang sama.
- Data harian dibaca dari tabel `store_ytd_pack` (lihat `supabase/ytd_pack.sql`): kind `main` (sales per hari x kategori x master brand x tipe brand x source, invoice & traffic, budget & phasing) dan `item` (sales & qty per hari x item). Isinya JSON yang dipotong per `idx`.
- Admin/editor mengganti data lewat tombol "Unggah data YTD" (file `.json.gz` yang disiapkan dari Retail and Distribution Sales + Report Compare FFC and Nav).
- Filter bulan/tanggal berlaku untuk kartu, grafik, tabel, popup master brand -> item, dan mode presentasi.
- Mode presentasi: slide 16:9 per zonasi (judul, detail zonasi, kategori + spotlight minus, master brand, item, plan berikutnya). Plan disimpan di `store_ytd_review` (dataset `plan:<zona>`). Tombol "Cetak / PDF" mencetak slide.

## Mode presentasi MTD (Monitoring Sales Bulanan)
Tombol "Mode presentasi" di `monitoring.html` (`js/mtd_ppt.js`, `ytd_ppt.css`, `deck_anim.css`). Pilih zonasi, bulan, dan tanggal akhir.
- Data dari RPC `mtd_pack` dan `sp_mtd` (lihat `supabase/mtd_ppt.sql`), `dashboard_schedule` (zonasi & target salesperson), `store_budget_monthly` + `store_budget_phasing`.
- Slide: judul, detail zonasi, kategori (+ spotlight minus & growth per minggu), master brand, item, spotlight item minus, salesperson per zonasi, salesperson < 60%, plan, penutup.
- Animasi bisa dimatikan (tombol "Animasi"); mengikuti pengaturan "kurangi gerakan" perangkat. Plan per bulan per zonasi disimpan di `store_ytd_review` (dataset `mtdplan:YYYY-MM:<zona>`), dapat diedit admin/editor.

## Follow up customer
Halaman `followup.html` (`js/followup.js`) memakai login yang sama. Tabel: `fu_customers`, `fu_logs`, `fu_salespeople` (lihat `supabase/followup_customer.sql`).
- Admin dan editor melihat semua customer, mengimpor Excel, dan menghapus customer.
- Akun sales (peran viewer) hanya melihat customer dengan nama salesperson yang dipetakan ke email login-nya.
- Sales masuk dengan ID Salesperson (atau angkanya saja) + PIN 6 angka; akunnya berupa email buatan `<id>@sales.mitra10pcn.id`. Sales bisa mengganti PIN sendiri (tombol "Ganti PIN").
- Admin memetakan nama salesperson ke ID/email, membuat akun, atau mereset PIN lewat tombol "Akun Salesperson".
- Tampilan utama: ringkasan per salesperson (ID, nama, total database, progres). Klik nama untuk popup daftar customer dengan tombol "Kirim WA" (membuka wa.me berisi pesan dari template, lalu dicatat ke fu_logs).
- Template pesan WhatsApp disimpan di tabel `fu_templates` (lihat `supabase/followup_templates.sql`); mendukung kode {salam} {nama} {sales} {member} {toko} dan variasi kata {a|b|c}.
- Kolom `member_no` (No Member) dipakai untuk mencegah data dobel saat impor.
- Data customer (no. HP) hanya ada di Supabase, tidak disimpan di repo.

## Pemeriksaan otomatis

- `node tests/undef.js public` memeriksa sintaks dan identifier yang tidak dikenal.
- `node tests/smoke.js` memuat semua halaman di Chromium dengan Supabase palsu dan gagal bila ada error JS.
- Workflow `Pemeriksaan kesehatan dashboard` menjalankan keduanya di setiap push, PR, dan setiap hari.

### Edit teks presentasi (YTD & MTD)
Admin/editor bisa menekan **Edit teks** di toolbar presentasi, lalu klik judul, subjudul, judul bagian, catatan, label kartu, atau poin untuk mengubahnya (Enter = selesai). Perubahan tersimpan otomatis di `store_ytd_review`: YTD per zonasi (`txt:<zona>`), MTD per bulan per zonasi (`mtdtxt:YYYY-MM:<zona>`). Tombol **Kembalikan teks asli slide ini** menghapus perubahan pada slide yang sedang dibuka. Angka di kartu, tabel, dan grafik tetap mengikuti data.
