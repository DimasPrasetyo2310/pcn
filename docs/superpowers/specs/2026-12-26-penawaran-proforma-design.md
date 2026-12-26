# Surat Penawaran & Proforma Invoice (halaman salesperson) — Desain

## Tujuan
Salesperson membuat Surat Penawaran dan Proforma Invoice untuk pelanggan (perorangan, PT, CV, dan lainnya) langsung dari halaman salesperson, lalu mengirimnya sebagai PDF atau gambar. Proforma bukan faktur pajak; faktur resmi tetap dari kasir (NAV).

## Goals
- Menu baru **Penawaran & Proforma** di `salesperson.html` (login ID + PIN yang sudah ada).
- Formulir: jenis pelanggan (Perorangan / PT / CV / Lainnya), nama atau nama perusahaan, Up. (kontak), No. HP, alamat (opsional).
- Tabel barang diisi sendiri oleh sales: No, No item, Nama barang, Qty, UOM, Harga price list, Disc (%), Harga net (otomatis = price list × (1 − disc%)), Total (= Qty × Harga net).
- Di bawah tabel: Subtotal barang, Delivery charge (Rp, boleh 0), TOTAL (termasuk PPN 11%). Tidak ada rincian DPP/PPN, tidak ada NPWP.
- Penawaran: "Berlaku s.d." (default +14 hari). Proforma: "Jatuh tempo" (default +7 hari) dan mencantumkan nomor penawaran asal bila dibuat dari penawaran.
- Satu klik **Jadikan Proforma** dari penawaran (data disalin, nomor PI baru).
- Nomor otomatis urut per bulan per jenis: `SP/10005/YYMM/001`, `PI/10005/YYMM/001`, diambil dari Supabase saat dokumen pertama kali disimpan.
- Hasil: **Cetak / PDF** (A4, lewat cetak browser) dan **Salin gambar** (untuk WhatsApp).
- Desain sesuai `desain-dokumen-final` yang disetujui: pita hijau kiri (desain 8), tabel hijau tema (pola desain 4), logo MITRA10 dari file pengguna di kop, watermark banyak logo kecil + tulisan "MITRA10 Percetakan Negara".
- Kop: MITRA10 Percetakan Negara · Jl. Percetakan Negara, Komplek Rawasari Mas · Jakarta, Indonesia · Email: Cs.Pcnegara@mitra10.com.
- Term and Condition tetap (teks dari pengguna, rekening BCA 801 551 1563 a/n PT Catur Mitra Sejati Sentosa, tautan faktur pajak).
- Tanda tangan: "Hormat kami," + nama salesperson + ID.

## Approval (keputusan pengguna)
- **Semua** Surat Penawaran dan Proforma Invoice wajib disetujui sebelum bisa dicetak, dijadikan PDF, atau disalin sebagai gambar. Sebelum disetujui hanya bisa dilihat dengan tanda "DRAFT – menunggu approval".
- Penyetuju: akun **admin** (pengguna) dan akun **manager**. Daftar manager disimpan sebagai daftar email penyetuju (tabel `doc_approvers`), diatur admin; peran akun lain tidak berubah.
- Alur status: Draft → Menunggu approval → Disetujui / Ditolak (dengan catatan). Dokumen yang ditolak bisa diperbaiki sales lalu diajukan lagi. Mengubah dokumen yang sudah disetujui mengembalikannya ke Menunggu approval.
- Penyetuju melihat menu **Approval dokumen** (dengan jumlah yang menunggu) di Monitoring dan Dashboard: isi lengkap dokumen, tombol Setujui / Tolak, dan riwayat per sales.

## Penyimpanan (keputusan pengguna)
- Dokumen (teks data saja, tanpa PDF/gambar; ±3–5 KB per dokumen) disimpan di Supabase: tabel `sp_docs` (nomor, jenis, sales, pelanggan, barang, total, status, penyetuju, waktu). Sales mengakses lewat RPC dengan sesi ID + PIN (seperti `sp_view_data`); penyetuju lewat RLS.
- Nomor otomatis urut per bulan per jenis dari Supabase saat dokumen pertama kali diajukan.
- **Bulanan:** mulai tanggal 1, penyetuju admin mendapat tombol **Unduh arsip bulan lalu** (Excel: daftar dokumen + rincian barang). Setelah arsip diunduh, tombol **Hapus dokumen bulan lalu** aktif. Data tidak dihapus sebelum arsip diunduh.

## Batas pemakaian (agar tidak melewati kuota Supabase)
- Per dokumen: maksimal 50 baris barang; teks dibatasi (nama barang 120 karakter, catatan 300 karakter). Ditolak di server, bukan hanya di layar.
- Per bulan: maksimal 2.000 dokumen per toko (±10 MB). Bila tercapai, pengajuan baru ditolak dengan pesan "kuota dokumen bulan ini penuh, minta admin mengarsip".
- Daftar approval hanya memuat ringkasan; isi lengkap diunduh saat satu dokumen dibuka (hemat egress).
- Menu approval menampilkan ukuran tabel dokumen saat ini; peringatan bila lebih dari 15 MB atau arsip bulan lalu belum diunduh lewat tanggal 7.
- Tidak membaca log Supabase sama sekali (Log Query tidak bertambah).

## Non-goals
- Tidak ada daftar harga/pricelist, tidak ada pilihan item dari master.
- Bukan faktur pajak; tidak ada NPWP, DPP, atau nomor seri pajak.

## Anti-goals
- Nomor dokumen dobel antar sales.
- Dokumen terlihat seperti faktur pajak resmi.
- Menambah beban database berarti (dibatasi oleh hapus bulanan).
- Dokumen terkirim ke pelanggan tanpa approval.

## Pendekatan yang dipertimbangkan
- A. Halaman salesperson + simpan di Supabase: riwayat bisa dilihat admin, tapi menambah database (ditolak pengguna).
- B. Pembuat dokumen tanpa simpan: tidak ada nomor urut dan riwayat.
- Penyimpanan di perangkat sales: hemat database, tapi admin tidak bisa memberi approval (ditinggalkan setelah pengguna meminta approval).
- **Dipilih: A** — simpan di Supabase, hapus bulanan setelah arsip diunduh.

## Panggilan saya (boleh dikoreksi)
1. Masa berlaku penawaran default 14 hari, jatuh tempo proforma default 7 hari (bisa diubah di formulir).
2. Nomor diambil saat pertama kali **Simpan**; mengubah dokumen tidak mengganti nomor.
3. Disc dibulatkan ke rupiah terdekat per barang; Delivery charge tidak didiskon.
4. Logo disimpan sebagai `public/img/logo-mitra10.png` dari file yang dikirim pengguna (resolusi rendah, ±260 px).

## Diserahkan ke pembangun
Tata letak formulir di HP dan desktop, nama fungsi, ukuran cetak A4 (`@page`), validasi (minimal 1 barang, Qty > 0, Disc 0–100), dan tes: satu tes hitungan (harga net, total, delivery) dan smoke test bahwa menu terbuka tanpa error.
