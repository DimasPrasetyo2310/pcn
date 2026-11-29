-- Popup master brand -> item untuk monitoring.html (per source, tipe brand, zonasi) dan dashboard.html (per zonasi salesperson).
-- security invoker: RLS tabel sumber tetap berlaku.

-- Master brand per source / tipe brand (store_day_detail) atau per kumpulan kategori (store_day_brand), tahun berjalan & tanggal sama tahun lalu.
create or replace function public.mon_brand_by(p_store text, p_from date, p_to date, p_dim text, p_val text, p_cats text[] default null)
returns jsonb language sql stable security invoker set search_path=public as $$
with r as (select p_from f, p_to t, (p_from - interval '1 year')::date lf, (p_to - interval '1 year')::date lt),
src as (
  select master_brand b, category c, sale_date d, sales s from store_day_detail, r
   where p_dim in ('source','typebrand') and store_code=p_store and ((sale_date between r.f and r.t) or (sale_date between r.lf and r.lt))
     and ((p_dim='source' and source_type=p_val) or (p_dim='typebrand' and master_type_brand=p_val))
  union all
  select master_brand, category, sale_date, sales from store_day_brand, r
   where p_dim='cats' and store_code=p_store and category = any(p_cats) and ((sale_date between r.f and r.t) or (sale_date between r.lf and r.lt))),
ag as (select b, sum(case when d>=(select f from r) then s else 0 end) ty, sum(case when d<=(select lt from r) then s else 0 end) ly, string_agg(distinct c, '|') cats from src group by b)
select coalesce(jsonb_agg(jsonb_build_array(b, round(ly), round(ty), cats) order by ty desc),'[]'::jsonb) from ag where round(ty)<>0 or round(ly)<>0;
$$;

-- Item satu master brand (opsional dibatasi kategori), tahun berjalan & tahun lalu.
create or replace function public.mon_items_by(p_store text, p_from date, p_to date, p_brand text, p_cats text[] default null)
returns jsonb language sql stable security invoker set search_path=public as $$
with r as (select p_from f, p_to t, (p_from - interval '1 year')::date lf, (p_to - interval '1 year')::date lt),
ag as (select item_no, max(item_name) n, max(category) c,
    sum(case when sale_date>=r.f then sales else 0 end) ty, sum(case when sale_date<=r.lt then sales else 0 end) ly,
    sum(case when sale_date>=r.f then qty else 0 end) qty, sum(case when sale_date<=r.lt then qty else 0 end) qly
  from store_day_item, r where store_code=p_store and master_brand=p_brand and (p_cats is null or category = any(p_cats))
   and ((sale_date between r.f and r.t) or (sale_date between r.lf and r.lt)) group by item_no)
select coalesce(jsonb_agg(jsonb_build_array(item_no, n, c, round(ly), round(ty), qly, qty) order by ty desc),'[]'::jsonb) from ag where round(ty)<>0 or round(ly)<>0;
$$;

-- Master brand dari penjualan salesperson (dashboard_days.people[].brands) untuk daftar ID salesperson.
create or replace function public.sp_brand_zone(p_store text, p_from date, p_to date, p_ids text[] default null)
returns jsonb language sql stable security invoker set search_path=public as $$
select coalesce(jsonb_agg(jsonb_build_array(b, round(s), n) order by s desc),'[]'::jsonb) from (
  select kv.key b, sum((kv.value)::numeric) s, count(distinct p->>'id') n
  from dashboard_days d, jsonb_array_elements(d.doc->'people') p, jsonb_each_text(coalesce(p->'brands','{}'::jsonb)) kv
  where d.store_code=p_store and d.sale_date between p_from and p_to and (p_ids is null or p->>'id' = any(p_ids))
  group by kv.key) x where round(s)<>0;
$$;

-- Item satu master brand dari penjualan salesperson (people[].it = [kategori, brand, item_no, nama, qty, sales]).
create or replace function public.sp_items_zone(p_store text, p_from date, p_to date, p_brand text, p_ids text[] default null)
returns jsonb language sql stable security invoker set search_path=public as $$
select coalesce(jsonb_agg(jsonb_build_array(no, n, c, q, round(s), sp) order by s desc),'[]'::jsonb) from (
  select e->>2 no, max(e->>3) n, max(e->>0) c, sum((e->>4)::numeric) q, sum((e->>5)::numeric) s, string_agg(distinct coalesce(p->>'name',''), ', ') sp
  from dashboard_days d, jsonb_array_elements(d.doc->'people') p, jsonb_array_elements(coalesce(p->'it','[]'::jsonb)) e
  where d.store_code=p_store and d.sale_date between p_from and p_to and (p_ids is null or p->>'id' = any(p_ids)) and e->>1 = p_brand
  group by e->>2) x where round(s)<>0;
$$;

grant execute on function public.mon_brand_by(text,date,date,text,text,text[]) to authenticated;
grant execute on function public.mon_items_by(text,date,date,text,text[]) to authenticated;
grant execute on function public.sp_brand_zone(text,date,date,text[]) to authenticated;
grant execute on function public.sp_items_zone(text,date,date,text,text[]) to authenticated;
