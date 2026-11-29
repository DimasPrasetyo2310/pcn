-- Ringkasan untuk mode presentasi MTD di monitoring.html (js/mtd_ppt.js).
-- security invoker: aturan RLS tabel sumber tetap berlaku untuk pemanggil.

-- Penjualan per kategori, master brand, item, dan KPI harian untuk rentang tanggal (tahun berjalan)
-- beserta tanggal yang sama tahun lalu. Dikembalikan sebagai satu JSON agar tidak terpotong batas baris API.
create or replace function public.mtd_pack(p_store text, p_from date, p_to date)
returns jsonb language sql stable security invoker set search_path=public as $$
with r as (select p_from f, p_to t, (p_from - interval '1 year')::date lf, (p_to - interval '1 year')::date lt),
cat as (
  select category, sum(case when sale_date>=r.f then sales else 0 end) ty, sum(case when sale_date<=r.lt then sales else 0 end) ly
  from store_day_category, r where store_code=p_store and ((sale_date between r.f and r.t) or (sale_date between r.lf and r.lt)) group by category),
br as (
  select category, master_brand, sum(case when sale_date>=r.f then sales else 0 end) ty, sum(case when sale_date<=r.lt then sales else 0 end) ly
  from store_day_brand, r where store_code=p_store and ((sale_date between r.f and r.t) or (sale_date between r.lf and r.lt)) group by category, master_brand),
it as (
  select category, master_brand, item_no, max(item_name) item_name,
    sum(case when sale_date>=r.f then sales else 0 end) ty, sum(case when sale_date<=r.lt then sales else 0 end) ly,
    sum(case when sale_date>=r.f then qty else 0 end) qty, sum(case when sale_date<=r.lt then qty else 0 end) qly
  from store_day_item, r where store_code=p_store and ((sale_date between r.f and r.t) or (sale_date between r.lf and r.lt)) group by category, master_brand, item_no),
dc as (
  select sale_date, sum(sales) s from store_day_category, r where store_code=p_store and ((sale_date between r.f and r.t) or (sale_date between r.lf and r.lt)) group by sale_date),
cd as (
  select sale_date, category, sum(sales) s from store_day_category, r where store_code=p_store and ((sale_date between r.f and r.t) or (sale_date between r.lf and r.lt)) group by sale_date, category),
dd as (
  select sale_date, nav_trx, counter_in from store_daily, r where store_code=p_store and ((sale_date between r.f and r.t) or (sale_date between r.lf and r.lt)))
select jsonb_build_object(
  'from', p_from, 'to', p_to,
  'cat',  coalesce((select jsonb_agg(jsonb_build_array(category, round(ly), round(ty))) from cat),'[]'::jsonb),
  'brand',coalesce((select jsonb_agg(jsonb_build_array(category, master_brand, round(ly), round(ty))) from br where ly<>0 or ty<>0),'[]'::jsonb),
  'item', coalesce((select jsonb_agg(jsonb_build_array(category, master_brand, item_no, item_name, round(ly), round(ty), qly, qty)) from it where ly<>0 or ty<>0),'[]'::jsonb),
  'catd', coalesce((select jsonb_agg(jsonb_build_array(sale_date::text, category, round(s))) from cd),'[]'::jsonb),
  'day',  coalesce((select jsonb_agg(jsonb_build_array(coalesce(dc.sale_date,dd.sale_date)::text, round(coalesce(dc.s,0)), coalesce(dd.nav_trx,0), coalesce(dd.counter_in,0)) order by coalesce(dc.sale_date,dd.sale_date)) from dc full join dd on dd.sale_date=dc.sale_date),'[]'::jsonb)
);
$$;

-- Penjualan per salesperson (tabel dashboard_days, sama dengan dashboard salesperson) untuk rentang tanggal.
create or replace function public.sp_mtd(p_store text, p_from date, p_to date)
returns jsonb language sql stable security invoker set search_path=public as $$
select coalesce(jsonb_agg(jsonb_build_array(id, name, sales, receipts, days)),'[]'::jsonb) from (
  select p->>'id' id, max(p->>'name') name, round(sum(coalesce((p->>'sales')::numeric,0))) sales,
         sum(coalesce((p->>'receipts')::numeric,0)) receipts, count(distinct d.sale_date) days
  from dashboard_days d, jsonb_array_elements(d.doc->'people') p
  where d.store_code=p_store and d.sale_date between p_from and p_to
  group by p->>'id') x;
$$;

grant execute on function public.mtd_pack(text,date,date) to authenticated;
grant execute on function public.sp_mtd(text,date,date) to authenticated;
-- Plan presentasi MTD disimpan di store_ytd_review (dataset 'mtdplan:YYYY-MM:<zona>').
