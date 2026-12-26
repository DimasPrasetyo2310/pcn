-- Surat Penawaran (SP) & Proforma Invoice (PI): dibuat sales lewat link salesperson, disetujui admin/manager,
-- diarsip (Excel) lalu dihapus per bulan. Tabel tanpa policy: akses hanya lewat fungsi di bawah.
create table if not exists public.sp_docs(
  id uuid primary key default gen_random_uuid(),
  store_code text not null default '10005',
  kind text not null check (kind in ('SP','PI')),
  no text not null unique,
  ym text not null,
  sales_id text not null,
  sales_name text,
  status text not null default 'menunggu' check (status in ('menunggu','disetujui','ditolak')),
  cust jsonb not null default '{}',
  items jsonb not null default '[]',
  meta jsonb not null default '{}',
  total numeric not null default 0,
  from_no text,
  note text,
  decided_by text,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists sp_docs_sales on public.sp_docs(store_code, sales_id, updated_at desc);
create index if not exists sp_docs_status on public.sp_docs(store_code, status, ym);
create table if not exists public.sp_doc_counter(store_code text not null, kind text not null, ym text not null, last int not null default 0, primary key(store_code,kind,ym));
create table if not exists public.doc_approvers(email text primary key, added_at timestamptz not null default now());
create table if not exists public.doc_archive_log(store_code text not null, ym text not null, at timestamptz not null default now(), by text, primary key(store_code,ym));
alter table public.sp_docs enable row level security;
alter table public.sp_doc_counter enable row level security;
alter table public.doc_approvers enable row level security;
alter table public.doc_archive_log enable row level security;

-- Validasi isi dokumen (null = valid). Batas sama dengan formulir di halaman salesperson.
create or replace function public._sp_doc_validate(p jsonb) returns text language plpgsql immutable as $$
declare it jsonb; n int := coalesce(jsonb_array_length(p->'items'),0); c jsonb := coalesce(p->'cust','{}');
begin
  if coalesce(p->>'kind','') not in ('SP','PI') then return 'jenis'; end if;
  if n = 0 then return 'kosong'; end if;
  if n > 15 then return 'baris'; end if; -- 15 barang: muat 1 halaman A4
  if length(coalesce(c->>'name',''))>120 or length(coalesce(c->>'company',''))>120 or length(coalesce(c->>'addr',''))>120
     or length(coalesce(c->>'up',''))>120 or length(coalesce(c->>'hp',''))>30 or length(coalesce(p->'meta'->>'note',''))>300 then return 'teks'; end if;
  if btrim(coalesce(c->>'name',''))='' and btrim(coalesce(c->>'company',''))='' then return 'pelanggan'; end if;
  for it in select * from jsonb_array_elements(p->'items') loop
    if length(coalesce(it->>'name',''))>120 or length(coalesce(it->>'no',''))>40 or length(coalesce(it->>'uom',''))>12 then return 'teks'; end if;
    if btrim(coalesce(it->>'name',''))='' then return 'nama'; end if;
    if coalesce((it->>'qty')::numeric,0) <= 0 then return 'qty'; end if;
    if coalesce((it->>'disc')::numeric,0) < 0 or coalesce((it->>'disc')::numeric,0) > 100 then return 'disc'; end if;
    if coalesce((it->>'price')::numeric,0) < 0 then return 'harga'; end if;
  end loop;
  if coalesce((p->'meta'->>'delivery')::numeric,0) < 0 then return 'harga'; end if;
  return null;
end $$;

-- Total dihitung ulang di server: sum(qty × round(price × (1 − disc/100))) + delivery
create or replace function public._sp_doc_total(p jsonb) returns numeric language sql immutable as $$
  select coalesce((select sum((x->>'qty')::numeric * round(coalesce((x->>'price')::numeric,0) * (1 - coalesce((x->>'disc')::numeric,0)/100)))
                   from jsonb_array_elements(p->'items') x),0) + coalesce((p->'meta'->>'delivery')::numeric,0)
$$;

create or replace function public._sp_doc_next_no(p_kind text, p_ym text) returns text language sql security definer set search_path = public as $$
  insert into public.sp_doc_counter as c(store_code,kind,ym,last) values ('10005',p_kind,p_ym,1)
  on conflict (store_code,kind,ym) do update set last = c.last + 1
  returning p_kind || '/10005/' || p_ym || '/' || lpad(last::text, 3, '0')
$$;

create or replace function public.is_doc_approver() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.app_role(),'') = 'admin'
      or exists(select 1 from public.doc_approvers a where lower(a.email) = lower(coalesce(auth.jwt()->>'email','')))
$$;

-- ===== Sales (sesi link salesperson) =====
create or replace function public.sp_doc_submit(p_key text, p_token text, p_doc jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_sid text; v_err text; v_ym text := to_char(now() at time zone 'Asia/Jakarta','YYMM'); v_id uuid; v_no text; v_name text; d record;
begin
  v_sid := public._sp_session(p_key, p_token);
  if v_sid is null then return jsonb_build_object('ok',false,'err','pin'); end if;
  p_doc := public._sp_doc_clean(p_doc);
  v_err := public._sp_doc_validate(p_doc);
  if v_err is not null then return jsonb_build_object('ok',false,'err',v_err); end if;
  select p->>'name' into v_name from public.dashboard_schedule s, jsonb_array_elements(s.doc->'people') p where s.store_code='10005' and p->>'id'=v_sid limit 1;
  if nullif(p_doc->>'id','') is not null then
    select * into d from public.sp_docs where id = (p_doc->>'id')::uuid and sales_id = v_sid;
    if not found then return jsonb_build_object('ok',false,'err','tidak_ada'); end if;
    update public.sp_docs set cust = p_doc->'cust', items = p_doc->'items', meta = coalesce(p_doc->'meta','{}'), total = public._sp_doc_total(p_doc),
      status = 'menunggu', note = null, decided_by = null, decided_at = null, updated_at = now() where id = d.id;
    return jsonb_build_object('ok',true,'id',d.id,'no',d.no,'status','menunggu');
  end if;
  if (select count(*) from public.sp_docs where store_code='10005' and ym = v_ym) >= 2000 then return jsonb_build_object('ok',false,'err','kuota'); end if;
  v_no := public._sp_doc_next_no(p_doc->>'kind', v_ym);
  insert into public.sp_docs(kind,no,ym,sales_id,sales_name,cust,items,meta,total,from_no)
  values (p_doc->>'kind', v_no, v_ym, v_sid, v_name, p_doc->'cust', p_doc->'items', coalesce(p_doc->'meta','{}'), public._sp_doc_total(p_doc), nullif(left(p_doc->>'from_no',40),''))
  returning id into v_id;
  return jsonb_build_object('ok',true,'id',v_id,'no',v_no,'status','menunggu');
end $$;

create or replace function public.sp_doc_list(p_key text, p_token text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_sid text;
begin
  v_sid := public._sp_session(p_key, p_token);
  if v_sid is null then return jsonb_build_object('ok',false,'err','pin'); end if;
  return jsonb_build_object('ok',true,'rows',coalesce((select jsonb_agg(jsonb_build_object('id',id,'kind',kind,'no',no,'status',status,
     'cust_name',coalesce(nullif(cust->>'company',''),cust->>'name'),'total',total,'updated_at',updated_at,'note',note) order by updated_at desc)
     from public.sp_docs where sales_id = v_sid),'[]'::jsonb));
end $$;

create or replace function public.sp_doc_get(p_key text, p_token text, p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_sid text; r jsonb;
begin
  v_sid := public._sp_session(p_key, p_token);
  if v_sid is null then return jsonb_build_object('ok',false,'err','pin'); end if;
  select to_jsonb(d) into r from public.sp_docs d where id = p_id and sales_id = v_sid;
  if r is null then return jsonb_build_object('ok',false,'err','tidak_ada'); end if;
  return jsonb_build_object('ok',true,'doc',r);
end $$;

create or replace function public.sp_item_search(p_key text, p_token text, p_q text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare q text := btrim(coalesce(p_q,''));
begin
  if public._sp_session(p_key, p_token) is null then return jsonb_build_object('ok',false,'err','pin'); end if;
  if length(q) < 2 then return jsonb_build_object('ok',true,'rows','[]'::jsonb); end if;
  q := replace(replace(replace(q,'\','\\'),'%','\%'),'_','\_');
  return jsonb_build_object('ok',true,'rows',coalesce((select jsonb_agg(jsonb_build_object('no',item_no,'name',item_name)) from (
    select item_no, max(item_name) item_name from public.store_day_item
     where store_code='10005' and (item_no ilike q||'%' or item_name ilike '%'||q||'%')
     group by item_no order by max(sale_date) desc limit 10) x),'[]'::jsonb));
end $$;

-- ===== Penyetuju (admin / manager di doc_approvers) =====
create or replace function public.doc_pending_count() returns int language sql stable security definer set search_path = public as $$
  select case when public.is_doc_approver() then (select count(*)::int from public.sp_docs where status='menunggu') else 0 end
$$;

create or replace function public.doc_list(p_status text default null, p_ym text default null) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_doc_approver() then return jsonb_build_object('ok',false,'err','role'); end if;
  return jsonb_build_object('ok',true,'rows',coalesce((select jsonb_agg(jsonb_build_object('id',id,'kind',kind,'no',no,'status',status,'sales_id',sales_id,'sales_name',sales_name,
     'cust_name',coalesce(nullif(cust->>'company',''),cust->>'name'),'total',total,'n',jsonb_array_length(items),'updated_at',updated_at,'decided_by',decided_by) order by updated_at desc)
     from public.sp_docs where (p_status is null or status = p_status) and (p_ym is null or ym = p_ym)),'[]'::jsonb));
end $$;

create or replace function public.doc_get(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not public.is_doc_approver() then return jsonb_build_object('ok',false,'err','role'); end if;
  select to_jsonb(d) into r from public.sp_docs d where id = p_id;
  return case when r is null then jsonb_build_object('ok',false,'err','tidak_ada') else jsonb_build_object('ok',true,'doc',r) end;
end $$;

create or replace function public.doc_decide(p_id uuid, p_ok boolean, p_note text) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.is_doc_approver() then return jsonb_build_object('ok',false,'err','role'); end if;
  if not p_ok and btrim(coalesce(p_note,'')) = '' then return jsonb_build_object('ok',false,'err','catatan'); end if;
  update public.sp_docs set status = case when p_ok then 'disetujui' else 'ditolak' end, note = nullif(left(btrim(coalesce(p_note,'')),300),''),
    decided_by = coalesce(auth.jwt()->>'email','admin'), decided_at = now() where id = p_id and status = 'menunggu';
  if not found then return jsonb_build_object('ok',false,'err','status'); end if;
  return jsonb_build_object('ok',true);
end $$;

create or replace function public.doc_archive(p_ym text) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.is_doc_approver() then return jsonb_build_object('ok',false,'err','role'); end if;
  insert into public.doc_archive_log(store_code,ym,by) values ('10005',p_ym,coalesce(auth.jwt()->>'email','admin'))
  on conflict (store_code,ym) do update set at = now(), by = excluded.by;
  return jsonb_build_object('ok',true,'docs',coalesce((select jsonb_agg(to_jsonb(d) order by d.no) from public.sp_docs d where d.ym = p_ym),'[]'::jsonb));
end $$;

create or replace function public.doc_purge(p_ym text) returns jsonb language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if coalesce(public.app_role(),'') <> 'admin' then return jsonb_build_object('ok',false,'err','role'); end if;
  if not exists(select 1 from public.doc_archive_log where store_code='10005' and ym = p_ym) then return jsonb_build_object('ok',false,'err','arsip'); end if;
  if exists(select 1 from public.sp_docs d where d.ym = p_ym and d.updated_at > (select at from public.doc_archive_log where store_code='10005' and ym = p_ym)) then
    return jsonb_build_object('ok',false,'err','berubah'); end if;
  delete from public.sp_docs where ym = p_ym; get diagnostics n = row_count;
  return jsonb_build_object('ok',true,'deleted',n);
end $$;

create or replace function public.doc_usage() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare lm text := to_char((now() at time zone 'Asia/Jakarta') - interval '1 month','YYMM');
begin
  if not public.is_doc_approver() then return jsonb_build_object('ok',false,'err','role'); end if;
  return jsonb_build_object('ok',true,'bytes',pg_total_relation_size('public.sp_docs'),'count',(select count(*) from public.sp_docs),
    'last_month',lm,'last_month_docs',(select count(*) from public.sp_docs where ym = lm),
    'last_month_archived',exists(select 1 from public.doc_archive_log where store_code='10005' and ym = lm));
end $$;

revoke all on function public._sp_doc_next_no(text,text) from public, anon, authenticated;
revoke all on function public.sp_doc_submit(text,text,jsonb), public.sp_doc_list(text,text), public.sp_doc_get(text,text,uuid), public.sp_item_search(text,text,text),
  public.is_doc_approver(), public.doc_pending_count(), public.doc_list(text,text), public.doc_get(uuid), public.doc_decide(uuid,boolean,text),
  public.doc_archive(text), public.doc_purge(text), public.doc_usage() from public;
grant execute on function public.sp_doc_submit(text,text,jsonb), public.sp_doc_list(text,text), public.sp_doc_get(text,text,uuid), public.sp_item_search(text,text,text) to anon, authenticated;
grant execute on function public.is_doc_approver(), public.doc_pending_count(), public.doc_list(text,text), public.doc_get(uuid), public.doc_decide(uuid,boolean,text),
  public.doc_archive(text), public.doc_purge(text), public.doc_usage() to authenticated;
insert into public.doc_approvers(email) values ('agus.imam@mitra10.com'),('idham.fidiandra@mitra10.com'),('mumun@mitra10.com'),('elysabeth.daeli@mitra10.com') on conflict do nothing;

-- Simpan hanya kolom yang dikenal (batas ukuran tidak bisa diakali dengan field tambahan); dipanggil pertama di sp_doc_submit
create or replace function public._sp_doc_clean(p jsonb) returns jsonb language sql immutable set search_path = public as $$
  select jsonb_build_object(
    'kind', p->>'kind', 'id', p->>'id', 'from_no', left(coalesce(p->>'from_no',''),40),
    'cust', jsonb_build_object('type',left(coalesce(p->'cust'->>'type',''),20),'name',coalesce(p->'cust'->>'name',''),'company',coalesce(p->'cust'->>'company',''),
                               'up',coalesce(p->'cust'->>'up',''),'hp',coalesce(p->'cust'->>'hp',''),'addr',coalesce(p->'cust'->>'addr','')),
    'meta', jsonb_build_object('date',left(coalesce(p->'meta'->>'date',''),10),'until',left(coalesce(p->'meta'->>'until',''),10),
                               'delivery',coalesce((p->'meta'->>'delivery')::numeric,0),'note',coalesce(p->'meta'->>'note','')),
    'items', coalesce((select jsonb_agg(jsonb_build_object('no',coalesce(x->>'no',''),'name',coalesce(x->>'name',''),'qty',coalesce((x->>'qty')::numeric,0),
                               'uom',coalesce(x->>'uom',''),'price',coalesce((x->>'price')::numeric,0),'disc',coalesce((x->>'disc')::numeric,0)) order by o)
                       from jsonb_array_elements(case when jsonb_typeof(p->'items')='array' then p->'items' else '[]'::jsonb end) with ordinality e(x,o)),'[]'::jsonb))
$$;
alter function public._sp_doc_validate(jsonb) set search_path = public;
alter function public._sp_doc_total(jsonb) set search_path = public;
