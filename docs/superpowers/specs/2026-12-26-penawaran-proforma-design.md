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

## Penyimpanan (keputusan pengguna)
- Isi dokumen disimpan **di perangkat masing-masing sales** (browser, IndexedDB dengan cadangan localStorage), per ID salesperson. Tidak disimpan di Supabase.
- Supabase hanya menyimpan **penghitung nomor**: tabel `sp_doc_counter(store_code, kind, ym, last)` — satu baris per jenis per bulan — dan RPC `sp_doc_next(p_key, p_code, p_kind)` (SECURITY DEFINER, cek sesi sales seperti `sp_view_data`) yang menaikkan dan mengembalikan nomor.
- Daftar **Dokumen saya** di perangkat: cari, buka, ubah, duplikat, hapus.
- **Unduh cadangan / Pulihkan** (file JSON) supaya dokumen bisa dipindah ke perangkat lain atau tidak hilang saat cache dibersihkan (panggilan saya; murah dan mengurangi risiko kehilangan).

## Non-goals
- Tidak ada daftar harga/pricelist, tidak ada pilihan item dari master.
- Admin tidak bisa melihat dokumen sales (akibat penyimpanan di perangkat).
- Bukan faktur pajak; tidak ada NPWP, DPP, atau nomor seri pajak.

## Anti-goals
- Nomor dokumen dobel antar sales.
- Dokumen terlihat seperti faktur pajak resmi.
- Menambah beban database berarti (hanya penghitung nomor).

## Pendekatan yang dipertimbangkan
- A. Halaman salesperson + simpan di Supabase: riwayat bisa dilihat admin, tapi menambah database (ditolak pengguna).
- B. Pembuat dokumen tanpa simpan: tidak ada nomor urut dan riwayat.
- **Dipilih: A dengan penyimpanan di perangkat** + nomor urut dari Supabase.

## Panggilan saya (boleh dikoreksi)
1. Masa berlaku penawaran default 14 hari, jatuh tempo proforma default 7 hari (bisa diubah di formulir).
2. Nomor diambil saat pertama kali **Simpan**; mengubah dokumen tidak mengganti nomor.
3. Disc dibulatkan ke rupiah terdekat per barang; Delivery charge tidak didiskon.
4. Logo disimpan sebagai `public/img/logo-mitra10.png` dari file yang dikirim pengguna (resolusi rendah, ±260 px).

## Diserahkan ke pembangun
Tata letak formulir di HP dan desktop, nama fungsi, ukuran cetak A4 (`@page`), validasi (minimal 1 barang, Qty > 0, Disc 0–100), dan tes: satu tes hitungan (harga net, total, delivery) dan smoke test bahwa menu terbuka tanpa error.
