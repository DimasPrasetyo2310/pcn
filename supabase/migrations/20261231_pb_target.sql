-- Target Private Brand: target per kategori/bulan (dari file TARGET PRIVATE BRAND), dibagi hari kerja sales PB pembagi per zona.
create table if not exists public.pb_target(
  store_code text not null, ym text not null, category text not null, zona text not null, target numeric not null,
  source text, uploaded_by text, uploaded_at timestamptz default now(), primary key(store_code, ym, category));
-- Exclusive: follow=true ikut target per hari kerja zona tapi tidak ikut membagi (Aby Heatsafe, Ceramax); follow=false hanya penanda (Davies)
create table if not exists public.pb_exclusive(
  store_code text not null, sales_id text not null, name text, zona text, follow boolean not null default true,
  primary key(store_code, sales_id));
alter table public.pb_target enable row level security;
alter table public.pb_exclusive enable row level security;
revoke all on public.pb_target, public.pb_exclusive from anon, authenticated;

-- Hari kerja: semua kode jadwal kecuali kosong, OFF, RO*, CT/CUTI, MT/MEET
create or replace function public._pb_work(c text) returns boolean language sql immutable set search_path = public as $$
  select coalesce(upper(btrim(c)),'') !~ '^(|OFF|RO.*|CT|CUTI|MT|MEET)$'
$$;

-- Hitungan satu bulan: per zona target, kategori, pembagi; target per orang per bulan = target zona ÷ jumlah pembagi (yang punya hari kerja)
create or replace function public._pb_calc(p_store text, p_ym text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare s jsonb; r jsonb := '{}'::jsonb; z record;
begin
  select doc into s from public.dashboard_schedule where store_code::text = p_store limit 1;
  if s is null or not exists(select 1 from public.pb_target where store_code=p_store and ym=p_ym) then return null; end if;
  for z in
    with t as (select upper(btrim(zona)) zona, upper(btrim(category)) cat, target from public.pb_target
               where store_code=p_store and ym=p_ym
                 and not (upper(btrim(zona))='ZONA 5' and upper(btrim(category))<>'TOOLS')), -- Zona 5: hanya TOOLS
         idx as (select (o-1)::int i from jsonb_array_elements_text(s->'dates') with ordinality d(v,o) where left(v,7)=p_ym),
         pp as (select p->>'id' id, p->>'name' nm, upper(btrim(coalesce(p->>'zona',''))) zona, upper(btrim(coalesce(p->>'brand',''))) br,
                  (select count(*) from idx where public._pb_work(p->'c'->>idx.i)) days, x.follow
                from jsonb_array_elements(s->'people') p left join public.pb_exclusive x on x.store_code=p_store and x.sales_id=p->>'id')
    select t.zona, sum(t.target) tg, jsonb_agg(distinct t.cat) cats,
      (select coalesce(sum(days),0) from pp where pp.zona=t.zona and pp.br='PRIVATE BRAND' and pp.follow is null) dd,
      (select count(*) from pp where pp.zona=t.zona and pp.br='PRIVATE BRAND' and pp.follow is null and pp.days>0) nd,
      (select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',nm,'days',days) order by nm),'[]') from pp where pp.zona=t.zona and pp.br='PRIVATE BRAND' and pp.follow is null) dv,
      (select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',nm,'days',days) order by nm),'[]') from pp where pp.zona=t.zona and pp.follow) fo,
      (select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',nm) order by nm),'[]') from pp where pp.zona=t.zona and pp.follow=false) mk
    from t group by t.zona
  loop
    r := r || jsonb_build_object(z.zona, jsonb_build_object('target',z.tg,'cats',z.cats,'days',z.dd,'n',z.nd,'pm',case when z.nd>0 then round(z.tg/z.nd) else 0 end,
      'div',z.dv,'follow',z.fo,'mark',z.mk,'rate',case when z.zona='ZONA 1' then 0.0025 else 0.005 end));
  end loop;
  return r;
end $$;
revoke all on function public._pb_calc(text,text), public._pb_work(text) from public, anon, authenticated;

-- Untuk tabel Daftar MPP & budget dan kartu Monitoring Private Brand
create or replace function public.pb_zone(p_store text, p_ym text) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  -- akun dashboard (admin, TL/editor, viewer); link salesperson (anon) tidak bisa
  if public.app_role() is null then return jsonb_build_object('ok',false,'err','role'); end if;
  return jsonb_build_object('ok',true,'zones',public._pb_calc(p_store,p_ym),
    'excl',(select coalesce(jsonb_object_agg(sales_id, follow),'{}') from public.pb_exclusive where store_code=p_store));
end $$;

-- Simpan file target (admin): ganti semua bulan tahun yang ada di file; exclusive diganti hanya bila dikirim
create or replace function public.pb_target_save(p_store text, p_rows jsonb, p_excl jsonb default null, p_source text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if public.app_role() is distinct from 'admin' then return jsonb_build_object('ok',false,'err','role'); end if;
  if jsonb_typeof(p_rows)<>'array' or jsonb_array_length(p_rows)=0 or jsonb_array_length(p_rows)>2000 then return jsonb_build_object('ok',false,'err','rows'); end if;
  delete from public.pb_target where store_code=p_store and left(ym,4) in (select distinct left(x->>'ym',4) from jsonb_array_elements(p_rows) x);
  insert into public.pb_target(store_code,ym,category,zona,target,source,uploaded_by)
    select p_store, x->>'ym', upper(btrim(x->>'cat')), upper(btrim(x->>'zona')), (x->>'target')::numeric, left(p_source,200), auth.jwt()->>'email'
    from jsonb_array_elements(p_rows) x where x->>'ym' ~ '^20[0-9]{2}-[01][0-9]$' and coalesce(btrim(x->>'cat'),'')<>'' and coalesce(btrim(x->>'zona'),'')<>'' and (x->>'target')::numeric>=0
    on conflict (store_code,ym,category) do update set zona=excluded.zona,target=excluded.target,source=excluded.source,uploaded_by=excluded.uploaded_by,uploaded_at=now();
  get diagnostics n = row_count;
  if p_excl is not null and jsonb_typeof(p_excl)='array' then
    delete from public.pb_exclusive where store_code=p_store;
    insert into public.pb_exclusive(store_code,sales_id,name,zona,follow)
      select p_store, upper(btrim(x->>'id')), x->>'name', upper(btrim(x->>'zona')), coalesce((x->>'follow')::boolean,true)
      from jsonb_array_elements(p_excl) x where upper(btrim(x->>'id')) ~ '^S[0-9]{5}-[0-9]{10}$' on conflict do nothing;
  end if;
  return jsonb_build_object('ok',true,'rows',n);
end $$;
revoke all on function public.pb_zone(text,text), public.pb_target_save(text,jsonb,jsonb,text) from public, anon;
grant execute on function public.pb_zone(text,text), public.pb_target_save(text,jsonb,jsonb,text) to authenticated;

-- Data salesperson: target PB per bulan hanya untuk sales PRIVATE BRAND (bukan penanda) dan exclusive yang ikut target
create or replace function public._pb_person(p_store text, p_sched jsonb, p_p jsonb) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb := '{}'::jsonb; m text; c jsonb; z jsonb; f boolean; zn text := upper(btrim(coalesce(p_p->>'zona',''))); d int;
begin
  select follow into f from public.pb_exclusive where store_code=p_store and sales_id=p_p->>'id';
  if f is false or (f is null and upper(btrim(coalesce(p_p->>'brand','')))<>'PRIVATE BRAND') then return null; end if;
  for m in select distinct left(v,7) from jsonb_array_elements_text(p_sched->'dates') v loop
    c := public._pb_calc(p_store, m); z := c->zn;
    if z is null then continue; end if;
    select count(*) into d from jsonb_array_elements_text(p_sched->'dates') with ordinality x(v,o) where left(v,7)=m and public._pb_work(p_p->'c'->>(o::int-1));
    -- target bulan sama untuk tiap sales (target zona ÷ jumlah pembagi); target harian = target bulan ÷ hari kerja sendiri
    r := r || jsonb_build_object(m, jsonb_build_object('pm',case when d>0 then z->'pm' else '0'::jsonb end,'pd',case when d>0 then round((z->>'pm')::numeric/d) else 0 end,'days',d,'target',case when d>0 then (z->>'pm')::numeric else 0 end,'cats',z->'cats','rate',z->'rate'));
  end loop;
  return case when r='{}'::jsonb then null else r end;
end $$;
revoke all on function public._pb_person(text,jsonb,jsonb) from public, anon, authenticated;

insert into public.pb_exclusive(store_code,sales_id,name,zona,follow) values
 ('10005','S10005-0000000546','ABY HEATSAFE','ZONA 2',true),('10005','S10005-0000000589','SARAH CERAMAX','ZONA 2',true),
 ('10005','S10005-0000000699','ABDUL CERAMAX','ZONA 2',true),('10005','S10005-0000000577','GATOT','ZONA 5',false),
 ('10005','S10005-0000000640','SHIDDIQ','ZONA 5',false) on conflict do nothing;

-- data salesperson ikut membawa target PB (null untuk sales lain)
-- (di database: sp_view_data_raw menambah 'pbt', public._pb_person(v_store, v_sched, v_p) sebelum 'ov')
-- target awal 2027 diisi dari TARGET_PRIVATE_BRAND_27.xlsx (Tools Januari dikoreksi admin menjadi 143.111.580)
