-- Review omset YTD (halaman ytd.html). Satu baris per rekap: bulanan, kategori, brand, tipe_brand.
-- rows berisi array JSON hasil rekap file Retail and Distribution Sales + Report Compare FFC and Nav + budget store_budget_monthly.
create table if not exists public.store_ytd_review (
  store_code text not null default '10005',
  dataset    text not null,
  rows       jsonb not null,
  period     text,
  updated_at timestamptz not null default now(),
  primary key (store_code, dataset)
);
alter table public.store_ytd_review enable row level security;
drop policy if exists store_ytd_select on public.store_ytd_review;
create policy store_ytd_select on public.store_ytd_review for select to authenticated using (app_role() is not null);
drop policy if exists store_ytd_insert on public.store_ytd_review;
create policy store_ytd_insert on public.store_ytd_review for insert to authenticated with check (app_role() = any (array['admin','editor']));
drop policy if exists store_ytd_update on public.store_ytd_review;
create policy store_ytd_update on public.store_ytd_review for update to authenticated using (app_role() = any (array['admin','editor'])) with check (app_role() = any (array['admin','editor']));
drop policy if exists store_ytd_delete on public.store_ytd_review;
create policy store_ytd_delete on public.store_ytd_review for delete to authenticated using (app_role() = any (array['admin','editor']));
