# Simulasi Budget & Pencapaian (Monitoring Sales) — Desain

## Tujuan
Admin menyusun rencana sisa hari sampai akhir bulan untuk mengejar sisa target, termasuk hari event promo yang punya budget tersendiri. Pencapaian aktual terisi otomatis dari data harian.

## Goals
- Tabel per hari (tanggal 1 s.d. akhir bulan) di Monitoring Sales.
- Hari lewat: terkunci, tampil aktual. Hari ke depan: bisa diatur.
- Cara atur = pendekatan C: tiap hari punya **bobot** (default 1; hari event misalnya 2). Sisa target dibagi otomatis sesuai bobot. Admin bisa ketik **nominal manual** di satu hari: hari itu terkunci, sisanya dibagi ulang.
- Hari event diberi tanda + nama + (opsional) budget event nominal.
- Ringkasan di atas tabel: target bulan, aktual MTD, sisa target, sisa hari, rata-rata per hari yang dikejar, total rencana vs sisa target (kurang/lebih).
- Hanya admin yang melihat dan mengedit.

## Non-goals
- Tidak mengubah budget resmi (store_budget_monthly / store_budget_phasing / KPI).
- Hanya satu rencana per bulan (tanpa banyak skenario), tanpa per kategori, tanpa ekspor.

## Anti-goals (gagal walau "jalan")
- Budget resmi tertimpa oleh simulasi.
- Editor/viewer bisa melihat atau mengubah simulasi.
- Angka sisa target berbeda dari kartu Sales/BE di Monitoring.

## Pendekatan yang dipertimbangkan
- A. Nominal per hari: sederhana, tapi hitung pembagian manual.
- B. Persentase phasing: konsisten dengan format resmi, tapi kurang intuitif.
- **C. Bobot otomatis + nominal manual (dipilih admin)**: paling cocok untuk mengejar sisa target.

## Keputusan
- Akses: hanya `admin` (peran lain tidak ada akses; peran "manager" tidak dibuat).
- Simpanan terpisah: tabel baru `sim_budget_day(store_code, sim_date, weight numeric default 1, manual_amount numeric null, event_name text null, updated_by, updated_at)`. Budget event = nominal manual di hari event (kolom event_amount terpisah tidak dibuat), PK (store_code, sim_date). RLS: select/insert/update/delete hanya jika `app_role()='admin'`.
- Perhitungan: sisa = target bulan − aktual hari yang sudah lewat. Hari yang dikunci (manual_amount atau event_amount terisi) dikurangkan dari sisa; sisanya dibagi ke hari tak terkunci sesuai bobot. Jika sisa < 0, tampilkan peringatan, jangan nol-kan diam-diam.
- UI (disetujui admin 11 Des 2026: tema sama dengan Monitoring, dibuka lewat tombol): tombol "Simulasi budget" di Monitoring membuka panel, hanya tampil untuk admin (disembunyikan untuk non-admin), simpan otomatis (jeda singkat), tombol "Reset simulasi bulan ini".

## Panggilan saya (periksa, boleh dikoreksi)
1. **Budget event = bagian dari target bulanan** (hanya mengalihkan pembagian, tidak menambah target). Jika event ternyata target tambahan, ubah: sisa target ditambah total budget event.
2. Hari berjalan: dihitung sebagai hari rencana (aktual sementara tampil), sisa target dihitung dari hari sebelumnya. Mengikuti cut-off jam 02:00 yang sudah ada.
3. Target bulan dan aktual memakai sumber yang sama dengan kartu Sales/BE di Monitoring.

## Diserahkan ke pembangun
Letak persis UI, gaya tabel (ikut tema Monitoring), pembulatan Rp, nama fungsi, dan tes: satu tes cek fungsi pembagian bobot (jumlah rencana = sisa target) dan satu tes smoke bahwa bagian ini tersembunyi untuk non-admin.
