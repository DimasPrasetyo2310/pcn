-- Paket data harian halaman ytd.html. Diunggah admin/editor lewat tombol "Unggah data YTD".
-- kind 'main' = sales per hari x kategori x master brand x tipe brand x tipe penjualan, invoice & traffic harian, budget & phasing.
-- kind 'item' = sales & qty per hari x item. Isi JSON dipotong per ~1 juta karakter (idx 0,1,2,...).
create table if not exists public.store_ytd_pack (
  store_code text not null default '10005',
  kind       text not null,
  idx        int  not null,
  data       text not null,
  made       text,
  updated_at timestamptz not null default now(),
  primary key (store_code, kind, idx)
);
alter table public.store_ytd_pack enable row level security;
drop policy if exists store_ytd_pack_select on public.store_ytd_pack;
create policy store_ytd_pack_select on public.store_ytd_pack for select to authenticated using (app_role() is not null);
drop policy if exists store_ytd_pack_insert on public.store_ytd_pack;
create policy store_ytd_pack_insert on public.store_ytd_pack for insert to authenticated with check (app_role() = any (array['admin','editor']));
drop policy if exists store_ytd_pack_update on public.store_ytd_pack;
create policy store_ytd_pack_update on public.store_ytd_pack for update to authenticated using (app_role() = any (array['admin','editor'])) with check (app_role() = any (array['admin','editor']));
drop policy if exists store_ytd_pack_delete on public.store_ytd_pack;
create policy store_ytd_pack_delete on public.store_ytd_pack for delete to authenticated using (app_role() = any (array['admin','editor']));
-- Plan per zonasi untuk mode presentasi disimpan di store_ytd_review (dataset 'plan:Zona 1', dst.).
