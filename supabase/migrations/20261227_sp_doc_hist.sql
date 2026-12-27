-- Riwayat ringkas Surat Penawaran & Proforma (khusus admin). Tetap ada setelah dokumen bulanan dihapus (doc_purge).
create table if not exists public.sp_doc_hist(
  id uuid primary key, store_code text, kind text, no text, ym text, sales_id text, sales_name text,
  cust jsonb, items jsonb, total numeric, status text, note text, decided_by text, decided_at timestamptz,
  created_at timestamptz, updated_at timestamptz);
create index if not exists sp_doc_hist_ym on public.sp_doc_hist(store_code, ym);
alter table public.sp_doc_hist enable row level security;
revoke all on public.sp_doc_hist from anon, authenticated;

-- Salin setiap pengajuan/perubahan/keputusan ke riwayat (hapus dokumen tidak menghapus riwayat)
create or replace function public._sp_doc_hist() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.sp_doc_hist(id,store_code,kind,no,ym,sales_id,sales_name,cust,items,total,status,note,decided_by,decided_at,created_at,updated_at)
  values (new.id,new.store_code,new.kind,new.no,new.ym,new.sales_id,new.sales_name,new.cust,new.items,new.total,new.status,new.note,new.decided_by,new.decided_at,new.created_at,new.updated_at)
  on conflict (id) do update set kind=excluded.kind,no=excluded.no,ym=excluded.ym,sales_id=excluded.sales_id,sales_name=excluded.sales_name,cust=excluded.cust,
    items=excluded.items,total=excluded.total,status=excluded.status,note=excluded.note,decided_by=excluded.decided_by,decided_at=excluded.decided_at,updated_at=excluded.updated_at;
  return new;
end $$;
revoke all on function public._sp_doc_hist() from public, anon, authenticated;
drop trigger if exists sp_docs_hist on public.sp_docs;
create trigger sp_docs_hist after insert or update on public.sp_docs for each row execute function public._sp_doc_hist();

insert into public.sp_doc_hist(id,store_code,kind,no,ym,sales_id,sales_name,cust,items,total,status,note,decided_by,decided_at,created_at,updated_at)
select id,store_code,kind,no,ym,sales_id,sales_name,cust,items,total,status,note,decided_by,decided_at,created_at,updated_at from public.sp_docs
on conflict (id) do nothing;

-- Daftar ringkas (tanpa rincian barang, hemat egress); maks 500 terbaru
create or replace function public.doc_hist(p_ym text default null) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if public.app_role() is distinct from 'admin' then return jsonb_build_object('ok',false,'err','role'); end if;
  return jsonb_build_object('ok',true,'rows',coalesce((select jsonb_agg(x order by x->>'created_at' desc) from (
    select jsonb_build_object('id',id,'kind',kind,'no',no,'ym',ym,'status',status,'sales_id',sales_id,'sales_name',sales_name,
      'cust_name',coalesce(nullif(cust->>'company',''),cust->>'name'),'cust_hp',cust->>'hp','total',total,'n',jsonb_array_length(coalesce(items,'[]')),
      'created_at',created_at) x
    from public.sp_doc_hist where (p_ym is null or ym = p_ym) order by created_at desc limit 500) t),'[]'::jsonb),
    'yms',coalesce((select jsonb_agg(distinct ym order by ym desc) from public.sp_doc_hist),'[]'::jsonb));
end $$;
create or replace function public.doc_hist_get(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if public.app_role() is distinct from 'admin' then return jsonb_build_object('ok',false,'err','role'); end if;
  select to_jsonb(h) into r from public.sp_doc_hist h where id = p_id;
  if r is null then return jsonb_build_object('ok',false,'err','tidak_ada'); end if;
  return jsonb_build_object('ok',true,'doc',r);
end $$;
revoke all on function public.doc_hist(text), public.doc_hist_get(uuid) from public, anon;
grant execute on function public.doc_hist(text), public.doc_hist_get(uuid) to authenticated;

-- (migrasi sp_doc_hist_meta) simpan juga meta (tanggal, delivery, catatan) dan from_no
alter table public.sp_doc_hist add column if not exists meta jsonb, add column if not exists from_no text;
create or replace function public._sp_doc_hist() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.sp_doc_hist(id,store_code,kind,no,ym,sales_id,sales_name,cust,items,meta,from_no,total,status,note,decided_by,decided_at,created_at,updated_at)
  values (new.id,new.store_code,new.kind,new.no,new.ym,new.sales_id,new.sales_name,new.cust,new.items,new.meta,new.from_no,new.total,new.status,new.note,new.decided_by,new.decided_at,new.created_at,new.updated_at)
  on conflict (id) do update set kind=excluded.kind,no=excluded.no,ym=excluded.ym,sales_id=excluded.sales_id,sales_name=excluded.sales_name,cust=excluded.cust,
    items=excluded.items,meta=excluded.meta,from_no=excluded.from_no,total=excluded.total,status=excluded.status,note=excluded.note,decided_by=excluded.decided_by,decided_at=excluded.decided_at,updated_at=excluded.updated_at;
  return new;
end $$;
