# Surat Penawaran & Proforma Invoice Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sales membuat Surat Penawaran (SP) dan Proforma Invoice (PI) di halaman salesperson; admin dan manager menyetujui; dokumen dicetak/PDF/gambar hanya setelah disetujui; arsip Excel lalu hapus bulanan.

**Architecture:** Perhitungan murni di `doc_calc.js`, tampilan dokumen di `doc_render.js` (dipakai halaman sales dan halaman penyetuju), UI sales di `sp_docs.js` (pola modul seperti `sp_followup.js`, sesi dari event `sp:render`), UI penyetuju di `doc_approval.js` (dimuat di Monitoring dan Dashboard). Data di Supabase: tabel `sp_docs`, `sp_doc_counter`, `doc_approvers`; sales lewat RPC SECURITY DEFINER dengan sesi `_sp_session(p_key,p_token)`, penyetuju lewat RPC yang memeriksa `is_doc_approver()`.

**Tech Stack:** HTML/JS tanpa build (GitHub Pages), Supabase Postgres + RPC, SheetJS 0.18.5 (cdnjs) untuk arsip, `window.DomShot` (js/shot.js) untuk gambar, `window.print()` + `@page A4` untuk PDF. Tes: node assert + Playwright smoke (`tests/smoke.js`), `tests/undef.js`.

**Spec:** `docs/superpowers/specs/2026-12-26-penawaran-proforma-design.md`

## Global Constraints

- Nomor: `SP/10005/YYMM/NNN` dan `PI/10005/YYMM/NNN`, urut per bulan per jenis, NNN 3 digit, diberikan server saat pertama kali diajukan; mengubah dokumen tidak mengganti nomor.
- Harga netto termasuk PPN 11%; tidak ada NPWP, DPP, atau rincian PPN. Baris: No, No item, Nama barang, Qty, UOM, Harga price list, Disc (%), Harga net = round(price × (1 − disc/100)), Total = Qty × Harga net. Bawah: Subtotal barang, Delivery charge (Rp, tidak didiskon), TOTAL (termasuk PPN 11%).
- Default: SP "Berlaku s.d." +14 hari; PI "Jatuh tempo" +7 hari; PI dari SP mencantumkan nomor SP asal.
- Status: `menunggu` → `disetujui` | `ditolak` (catatan wajib saat tolak). Mengubah dokumen `disetujui`/`ditolak` mengembalikannya ke `menunggu`. Draf yang belum diajukan hanya di localStorage sales.
- Cetak/PDF/Salin gambar hanya untuk `disetujui`; selain itu tampil watermark "DRAFT – menunggu approval".
- Penyetuju: `app_role()='admin'` atau email login ada di `doc_approvers`.
- Batas server: maks 50 baris; nama barang ≤120, No item ≤40, UOM ≤12, catatan ≤300, nama/perusahaan/alamat ≤120; maks 2.000 dokumen per toko per bulan (pesan: "Kuota dokumen bulan ini penuh, minta admin mengarsip."); Qty > 0; Disc 0–100; harga ≥ 0.
- Kop: "MITRA10 Percetakan Negara" · "Jl. Percetakan Negara, Komplek Rawasari Mas" · "Jakarta, Indonesia" · "Email: Cs.Pcnegara@mitra10.com"; logo `public/img/logo-mitra10.png` (file pengguna).
- Term and Condition (teks tetap, urutan ini):
  1. Harga Netto dan Incl PPN 11%
  2. Pengiriman barang akan dilakukan jika sudah dilakukan pembayaran penuh pemesanan
  3. Pembayaran mohon ditransfer via Bank BCA No. Rek 801 551 1563 a/n PT Catur Mitra Sejati Sentosa
  4. Pembayaran dapat dilakukan menggunakan Cash, Transfer, dan Credit card
  5. Harga dapat berubah sewaktu waktu tanpa pemberitahuan terlebih dahulu
  6. Faktur Pajak dilakukan mandiri melalui https://taxinvoicerequest.mitra10.com/ max 7 hari setelah terbit struk /invoice
- Desain: `desain-dokumen-final.html` (pita hijau #0d6e5a kiri, tabel kepala/total hijau, baris berselang #f1f8f6, watermark pola SVG berulang logo kecil + "MITRA10 Percetakan Negara" opacity 0.10).
- Tidak membaca log Supabase. Daftar approval hanya memuat ringkasan; isi lengkap diambil saat dibuka.
- Arsip: Excel (sheet "Dokumen" dan "Barang"); hapus bulan hanya bila arsip bulan itu sudah diunduh.

## Review Focus

- Dua sales mengajukan di detik yang sama → nomor tidak boleh dobel (counter `update … returning` dalam satu transaksi).
- Teks tempelan dari Excel/WA dengan tab, titik ribuan "1.250.000", koma desimal, atau baris kosong → baris terbaca benar, baris kosong dilewati.
- Sales lain mencoba membuka dokumen milik orang lain lewat id → ditolak server.
- Dokumen disetujui lalu diubah sales → status kembali `menunggu`, tombol cetak hilang.
- Hapus bulanan tanpa unduh arsip → ditolak server, bukan hanya di layar.

---

### Task 1: Skema & RPC database

**Files:**
- Create: `supabase/migrations/20261226_sp_docs.sql` (salinan migrasi untuk repo)
- Test: `tests/sql/sp_docs_check.sql` (dijalankan lewat `execute_sql`, semua `assert` lewat `do $$ … $$`)

**Interfaces:**
- Produces (semua di schema public):
  - `sp_docs(id uuid pk default gen_random_uuid(), store_code text default '10005', kind text check in ('SP','PI'), no text unique, ym text, sales_id text, sales_name text, status text check in ('menunggu','disetujui','ditolak') default 'menunggu', cust jsonb, items jsonb, meta jsonb, total numeric, from_no text, note text, decided_by text, decided_at timestamptz, created_at timestamptz default now(), updated_at timestamptz default now())`; RLS on, tanpa policy (akses hanya lewat RPC).
  - `sp_doc_counter(store_code text, kind text, ym text, last int, pk(store_code,kind,ym))`; `doc_approvers(email text pk, added_at timestamptz default now())`; `doc_archive_log(store_code text, ym text, at timestamptz, by text, pk(store_code,ym))`. RLS on tanpa policy.
  - Sales (sesi `_sp_session(p_key,p_token)`; null → `{ok:false,err:'pin'}`): `sp_doc_submit(p_key text,p_token text,p_doc jsonb) returns jsonb {ok,id,no,status}` (p_doc: `{id?,kind,cust,items,meta,from_no?}`; id ada → update milik sales itu, status jadi 'menunggu'); `sp_doc_list(p_key,p_token) returns jsonb {ok,rows:[{id,kind,no,status,cust_name,total,updated_at,note}]}`; `sp_doc_get(p_key,p_token,p_id uuid) returns jsonb {ok,doc}`; `sp_item_search(p_key,p_token,p_q text) returns jsonb {ok,rows:[{no,name}]}` (≤10, dari `store_day_item` distinct item_no, `item_no ilike q%` atau `item_name ilike %q%`, q minimal 2 karakter).
  - Penyetuju (login): `is_doc_approver() returns boolean`; `doc_pending_count() returns int`; `doc_list(p_status text default null, p_ym text default null) returns jsonb {ok,rows}` (ringkasan); `doc_get(p_id uuid) returns jsonb {ok,doc}`; `doc_decide(p_id uuid,p_ok boolean,p_note text) returns jsonb {ok}`; `doc_archive(p_ym text) returns jsonb {ok,docs:[…lengkap]}` (mencatat `doc_archive_log`); `doc_purge(p_ym text) returns jsonb {ok,deleted}` (err 'arsip' bila belum ada log); `doc_usage() returns jsonb {ok,bytes,count,last_month_archived}`.
  - Grants: execute ke anon untuk RPC sales (sesi diperiksa di dalam), ke authenticated untuk RPC penyetuju; revoke dari public.

- [ ] **Step 1: Write the failing check** `tests/sql/sp_docs_check.sql`: `sp_doc_submit('x','x','{}')` → `err='pin'`; `_sp_doc_validate(p_doc jsonb) returns text` (null = valid): 51 baris → `'baris'`, Qty 0 → `'qty'`, Disc 101 → `'disc'`, nama barang 121 karakter → `'teks'`, contoh Task 2 → null; dalam transaksi yang di-rollback `_sp_doc_next_no('SP','2612')` dua kali → `SP/10005/2612/001` lalu `SP/10005/2612/002`; `doc_purge('2612')` tanpa log arsip (sebagai admin) → `err='arsip'`.
- [ ] **Step 2: Run** lewat Supabase `execute_sql` → gagal karena fungsi belum ada.
- [ ] **Step 3: Apply migration** (`apply_migration name=sp_docs`) berisi tabel, `_sp_doc_validate`, `_sp_doc_next_no(p_kind text,p_ym text) returns text` (insert … on conflict do update set last=last+1 returning), RPC di atas; `sp_doc_submit` menolak bila jumlah dokumen bulan ini ≥ 2000 dengan `err='kuota'`; total dihitung ulang di server dari items + meta.delivery (tidak percaya klien).
- [ ] **Step 4: Run check** → semua assert lulus; `get_advisors security` tidak memunculkan tabel baru sebagai "policy terbuka".
- [ ] **Step 5: Commit** `supabase/migrations/20261226_sp_docs.sql tests/sql/sp_docs_check.sql`.

### Task 2: Perhitungan & tempel baris (`doc_calc.js`)

**Files:**
- Create: `public/js/doc_calc.js`
- Test: `tests/doccalc.js` (+ langkah di `.github/workflows/health.yml`)

**Interfaces:**
- Produces: `docCalc(items:[{qty,price,disc}], delivery:number) -> {lines:[{net,total}], sub, delivery, total}`; `parsePaste(text:string) -> [{no,name,qty,uom,price,disc}]`; `parseNum(s:string) -> number` (format Indonesia); `validateDoc(doc) -> string|null` (kode sama dengan `_sp_doc_validate`); `docNo` tidak dibuat di klien. `module.exports` bila ada.

- [ ] **Step 1: Write failing test** `tests/doccalc.js`:
  - `docCalc([{qty:4,price:1250000,disc:10},{qty:30,price:185000,disc:5},{qty:20,price:72000,disc:0}],150000)` → nets `[1125000,175750,72000]`, sub `11212500`, total `11362500`.
  - `parseNum('1.250.000')===1250000`, `parseNum('12,5')===12.5`, `parseNum('Rp 72.000')===72000`.
  - `parsePaste('1000123456\tCat tembok 20 L\t4\tPAIL\t1.250.000\t10\n\n1000234567\tKeramik 60x60\t30')` → 2 baris; baris 2 `{no:'1000234567',name:'Keramik 60x60',qty:30,uom:'',price:0,disc:0}`.
  - `parsePaste('Semen 50 kg 20 sak')` (WA, tanpa tab) → `{no:'',name:'Semen 50 kg',qty:20,uom:'SAK'}`.
  - `validateDoc` → 'baris' untuk 51 baris, 'qty', 'disc', null untuk valid.
- [ ] **Step 2: Run** `node tests/doccalc.js` → FAIL (module tidak ada).
- [ ] **Step 3: Implement** fungsi di `public/js/doc_calc.js`. Aturan WA tanpa tab: angka terakhir diikuti kata satuan opsional = qty + uom; sisa = nama; kolom tab berurutan sesuai header tabel.
- [ ] **Step 4: Run** → PASS; tambah step workflow `node tests/doccalc.js`; tambah `docCalc parsePaste parseNum validateDoc renderDoc` ke whitelist `tests/undef.js`.
- [ ] **Step 5: Commit**.

### Task 3: Tampilan dokumen (`doc_render.js`) + logo

**Files:**
- Create: `public/js/doc_render.js`, `public/img/logo-mitra10.png` (dari `/mnt/user-data/uploads/881c4308-image.png`), `public/css/doc.css` (gaya dokumen + `@page{size:A4;margin:12mm}` + `@media print` hanya `.docpage`)
- Test: `tests/docrender.js`

**Interfaces:**
- Consumes: `docCalc` (Task 2).
- Produces: `renderDoc(doc:{kind,no,status,cust:{type,name,company,up,hp,addr},items,meta:{date,until,delivery,note},from_no,sales_name,sales_id}) -> string` (HTML satu `.docpage`); watermark DRAFT bila `status!=='disetujui'`.

- [ ] **Step 1: Write failing test**: `renderDoc` contoh Task 2 berisi `Rp 11.362.500`, `SURAT PENAWARAN`, `Berlaku s.d.`, keenam baris T&C persis, dan `DRAFT` (status menunggu); kind PI berisi `PROFORMA INVOICE`, `Jatuh tempo`, `Ref. penawaran SP/10005/2612/001`; status disetujui tidak berisi `DRAFT`; nama pelanggan `<b>&</b>` ter-escape.
- [ ] **Step 2: Run** `node tests/docrender.js` → FAIL.
- [ ] **Step 3: Implement** mengikuti `desain-dokumen-final.html` (Global Constraints). Perorangan: "Kepada: {name} · {hp}"; badan usaha: "{company}" + "Up. {up} · {hp}". Watermark pola memakai `img/logo-mitra10.png` lewat URL (bukan base64).
- [ ] **Step 4: Run** → PASS; tambahkan ke workflow.
- [ ] **Step 5: Commit**.

### Task 4: Menu sales (`sp_docs.js`)

**Files:**
- Create: `public/js/sp_docs.js`
- Modify: `public/salesperson.html` (tombol "Penawaran & Proforma", overlay `#doc-ovl`, script `doc_calc.js`, `doc_render.js`, `sp_docs.js`, link `css/doc.css`)
- Test: `tests/smoke.js` (cek tombol membuka overlay tanpa error, stub RPC `sp_doc_list` → `{ok:true,rows:[]}`)

**Interfaces:**
- Consumes: event `sp:render` detail `{key,code,id,name}`; RPC Task 1; `docCalc`, `parsePaste`, `validateDoc`, `renderDoc`; `window.DomShot(el,name,{btn})`.
- Produces: localStorage `spdoc_draft_<id>` (draf belum diajukan).

- [ ] **Step 1: Write failing smoke check**: di salesperson.html dengan stub sesi, klik `#doc-open` → `#doc-ovl` tampil, tab "Dokumen saya" kosong menampilkan "Belum ada dokumen".
- [ ] **Step 2: Run** `node tests/smoke.js` → FAIL.
- [ ] **Step 3: Implement** UI: daftar Dokumen saya (status berwarna), Buat baru (SP/PI), formulir pelanggan (jenis menentukan field), tabel barang dengan pencarian item (debounce 300 ms, min 2 huruf, `sp_item_search`), tombol −/+ Qty, Duplikat baris, Hapus baris, kotak "Tempel dari Excel/WA" (`parsePaste`), Delivery charge, pratinjau `renderDoc`; Ajukan approval (`validateDoc` lalu `sp_doc_submit`); dokumen disetujui: Cetak/PDF (`window.print`), Salin gambar (`DomShot`), "Jadikan Proforma" (SP disetujui → formulir PI baru berisi data sama, `from_no`); ditolak menampilkan catatan dan bisa diubah lalu diajukan lagi.
- [ ] **Step 4: Run** smoke + `node tests/undef.js public` → PASS.
- [ ] **Step 5: Commit**.

### Task 5: Menu penyetuju (`doc_approval.js`) + arsip bulanan

**Files:**
- Create: `public/js/doc_approval.js`
- Modify: `public/monitoring.html`, `public/dashboard.html` (script `doc_calc.js`, `doc_render.js`, `doc_approval.js`, link `css/doc.css`)
- Test: `tests/smoke.js` (stub `is_doc_approver`→true, `doc_pending_count`→2: tombol "Approval dokumen (2)" tampil; klik membuka daftar)

**Interfaces:**
- Consumes: RPC penyetuju Task 1, `renderDoc`, SheetJS (`XLSX`, dimuat saat dibutuhkan).
- Produces: tidak ada untuk task lain.

- [ ] **Step 1: Write failing smoke check** seperti di atas.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement**: tombol mengambang/menu hanya bila `is_doc_approver()`; hitung ulang tiap 60 detik saat tab terlihat (`doc_pending_count`); daftar per status dan bulan; buka dokumen (`doc_get` → `renderDoc`); Setujui / Tolak (prompt catatan wajib); bagian Arsip: pilih bulan (default bulan lalu), "Unduh arsip" (`doc_archive` → XLSX sheet Dokumen: No, Jenis, Tanggal, Sales, Pelanggan, Status, Total, Penyetuju; sheet Barang: No dokumen, No item, Nama, Qty, UOM, Price list, Disc, Net, Total), "Hapus dokumen bulan ini" aktif setelah unduh (`doc_purge`, konfirmasi teks permanen); tampil `doc_usage`: ukuran (MB) dan peringatan bila > 15 MB atau tanggal > 7 dan bulan lalu belum diarsip.
- [ ] **Step 4: Run** smoke + undef → PASS.
- [ ] **Step 5: Commit**.

### Task 6: Verifikasi akhir & rilis

- [ ] **Step 1:** Jalankan semua tes: `node tests/undef.js public`, `node tests/smoke.js`, `node tests/doccalc.js`, `node tests/docrender.js`, tes lain di `tests/*.js`.
- [ ] **Step 2:** Uji ujung-ke-ujung di Supabase dengan sesi sales tes (`S10005-0000001000` MASTER TES): submit SP → muncul di `doc_list` → `doc_decide` setujui → `sp_doc_get` status disetujui → submit ulang (ubah) → menunggu; hapus data uji.
- [ ] **Step 3:** Screenshot dokumen (Playwright) dan bandingkan dengan `desain-dokumen-final.html`.
- [ ] **Step 4:** PR + squash merge (gh api), cek deploy Pages.
- [ ] **Step 5:** Tanyakan email manager ke pengguna dan isi `doc_approvers` (hanya dengan persetujuan).
