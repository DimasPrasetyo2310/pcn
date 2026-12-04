-- Reset PIN link salesperson lewat persetujuan admin
-- * Salesperson yang lupa PIN menekan "Lupa PIN? Minta reset" -> permintaan berstatus pending.
-- * Hanya admin yang bisa Setujui (PIN & sesi dihapus, salesperson membuat PIN baru) atau Tolak.
-- * TL (editor) hanya bisa melihat status PIN, tidak bisa reset langsung.

create table if not exists public.sp_pin_reset_req (
  id bigserial primary key,
  store_code text not null,
  sales_id text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  requested_at timestamptz not null default now(),
  decided_by text,
  decided_at timestamptz
);
create unique index if not exists sp_pin_reset_req_pending on public.sp_pin_reset_req(store_code, sales_id) where status = 'pending';
alter table public.sp_pin_reset_req enable row level security;
revoke all on public.sp_pin_reset_req from anon, authenticated;

-- Salesperson: minta reset (hanya bila sudah punya PIN; satu permintaan pending per orang)
create or replace function public.sp_pin_reset_request(p_key text, p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_store text := public._sp_store(p_key); v_sid text;
begin
  if v_store is null then return jsonb_build_object('ok', false, 'err', 'key'); end if;
  v_sid := public._sp_norm(v_store, p_code);
  if not exists(select 1 from public.sp_link_pins where store_code = v_store and sales_id = v_sid) then
    return jsonb_build_object('ok', false, 'err', 'nopin');
  end if;
  insert into public.sp_pin_reset_req(store_code, sales_id) values (v_store, v_sid) on conflict do nothing;
  return jsonb_build_object('ok', true, 'status', 'pending');
end $$;

-- Status kode: tambah info permintaan reset yang masih menunggu
create or replace function public.sp_pin_state(p_key text, p_code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_store text := public._sp_store(p_key); v_sid text; v_name text; v_lock timestamptz;
begin
  if v_store is null then return jsonb_build_object('ok', false, 'err', 'key'); end if;
  v_sid := public._sp_norm(v_store, p_code);
  select p->>'name' into v_name from public.dashboard_schedule s, jsonb_array_elements(s.doc->'people') p
   where s.store_code::text = v_store and upper(p->>'id') = v_sid limit 1;
  if v_name is null and v_sid <> 'S' || v_store || '-0000001000' then return jsonb_build_object('ok', true, 'found', false); end if;
  select locked_until into v_lock from public.sp_link_pins where store_code = v_store and sales_id = v_sid;
  return jsonb_build_object('ok', true, 'found', true, 'id', v_sid, 'name', coalesce(v_name, 'MASTER TES'),
    'has_pin', exists(select 1 from public.sp_link_pins where store_code = v_store and sales_id = v_sid),
    'reset_pending', exists(select 1 from public.sp_pin_reset_req where store_code = v_store and sales_id = v_sid and status = 'pending'),
    'wait', case when v_lock > now() then ceil(extract(epoch from v_lock - now()) / 60) end);
end $$;

-- Admin: setujui reset (hapus PIN & sesi, tandai permintaan disetujui)
create or replace function public.sp_link_pin_reset(p_store text, p_sales_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_sid text := upper(btrim(coalesce(p_sales_id,'')));
begin
  if coalesce(public.app_role(),'') <> 'admin' then return jsonb_build_object('ok', false, 'err', 'role'); end if;
  delete from public.sp_link_pins where store_code = p_store and sales_id = v_sid;
  delete from public.sp_link_sessions where store_code = p_store and sales_id = v_sid;
  update public.sp_pin_reset_req set status = 'approved', decided_by = coalesce(auth.jwt()->>'email','admin'), decided_at = now()
   where store_code = p_store and sales_id = v_sid and status = 'pending';
  return jsonb_build_object('ok', true);
end $$;

-- Admin: tolak permintaan reset (PIN lama tetap berlaku)
create or replace function public.sp_pin_reset_reject(p_store text, p_sales_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(public.app_role(),'') <> 'admin' then return jsonb_build_object('ok', false, 'err', 'role'); end if;
  update public.sp_pin_reset_req set status = 'rejected', decided_by = coalesce(auth.jwt()->>'email','admin'), decided_at = now()
   where store_code = p_store and sales_id = upper(btrim(coalesce(p_sales_id,''))) and status = 'pending';
  return jsonb_build_object('ok', true);
end $$;

-- Daftar status PIN + permintaan reset (TL & admin boleh melihat; hanya admin yang bisa memutuskan)
create or replace function public.sp_link_pin_list(p_store text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(public.app_role(),'') not in ('admin','editor') then return jsonb_build_object('ok', false, 'err', 'role'); end if;
  return jsonb_build_object('ok', true, 'admin', public.app_role() = 'admin',
    'rows', coalesce((select jsonb_object_agg(sales_id, jsonb_build_object('set_at', set_at, 'locked', locked_until > now()))
      from public.sp_link_pins where store_code = p_store), '{}'::jsonb),
    'req', coalesce((select jsonb_object_agg(sales_id, requested_at)
      from public.sp_pin_reset_req where store_code = p_store and status = 'pending'), '{}'::jsonb));
end $$;

revoke all on function public.sp_pin_reset_request(text,text), public.sp_link_pin_reset(text,text),
  public.sp_pin_reset_reject(text,text), public.sp_link_pin_list(text) from public, anon;
grant execute on function public.sp_pin_reset_request(text,text) to anon, authenticated;
grant execute on function public.sp_link_pin_reset(text,text), public.sp_pin_reset_reject(text,text), public.sp_link_pin_list(text) to authenticated;
