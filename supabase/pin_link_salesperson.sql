-- PIN 4 angka untuk link salesperson (salesperson.html?k=...)
-- * Pertama kali membuka link, salesperson membuat PIN sendiri.
-- * Setelah itu link hanya bisa dibuka dengan kode + PIN; hasilnya token sesi (berlaku 30 hari di perangkat itu).
-- * Semua fungsi link (pencapaian, movement, approval, follow up) wajib memakai token sesi, bukan kode mentah.
-- * Salah PIN 5x: terkunci 15 menit; 15x berturut-turut: terkunci 24 jam. TL/admin bisa reset PIN dari dashboard.

create table if not exists public.sp_link_pins (
  store_code text not null,
  sales_id text not null,
  pin_hash text not null,
  fails int not null default 0,
  locked_until timestamptz,
  set_at timestamptz not null default now(),
  primary key (store_code, sales_id)
);
create table if not exists public.sp_link_sessions (
  token text primary key,
  store_code text not null,
  sales_id text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists sp_link_sessions_sid on public.sp_link_sessions(store_code, sales_id);
alter table public.sp_link_pins enable row level security;
alter table public.sp_link_sessions enable row level security;
revoke all on public.sp_link_pins, public.sp_link_sessions from anon, authenticated;

-- Kunci link -> kode toko
create or replace function public._sp_store(p_key text) returns text
language sql stable security definer set search_path = public as $$
  select store_code::text from public.share_links where token = p_key and not revoked and scope = 'sales'
$$;
-- Kode yang diketik (681 / 0000000681 / S10005-0000000681) -> ID lengkap
create or replace function public._sp_norm(p_store text, p_code text) returns text
language sql immutable set search_path = public as $$
  select case when upper(btrim(coalesce(p_code,''))) ~ '^[0-9]{1,10}$'
              then 'S' || p_store || '-' || lpad(btrim(p_code), 10, '0')
              else upper(btrim(coalesce(p_code,''))) end
$$;
-- Token sesi -> ID salesperson (null bila tidak sah / kedaluwarsa)
create or replace function public._sp_session(p_key text, p_token text) returns text
language sql stable security definer set search_path = public as $$
  select s.sales_id from public.sp_link_sessions s
   where s.token = p_token and s.store_code = public._sp_store(p_key) and s.expires_at > now()
$$;
create or replace function public._sp_new_session(p_store text, p_sid text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare t text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  delete from public.sp_link_sessions where expires_at < now();
  insert into public.sp_link_sessions(token, store_code, sales_id, expires_at) values (t, p_store, p_sid, now() + interval '30 days');
  return t;
end $$;

-- Status kode: terdaftar di jadwal? sudah punya PIN?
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
    'wait', case when v_lock > now() then ceil(extract(epoch from v_lock - now()) / 60) end);
end $$;

-- Buat PIN pertama kali (hanya bila belum ada PIN)
create or replace function public.sp_pin_create(p_key text, p_code text, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v_store text := public._sp_store(p_key); v_sid text; st jsonb;
begin
  if v_store is null then return jsonb_build_object('ok', false, 'err', 'key'); end if;
  if coalesce(p_pin,'') !~ '^[0-9]{4}$' then return jsonb_build_object('ok', false, 'err', 'format'); end if;
  st := public.sp_pin_state(p_key, p_code);
  if not coalesce((st->>'found')::boolean, false) then return jsonb_build_object('ok', false, 'err', 'notfound'); end if;
  v_sid := st->>'id';
  insert into public.sp_link_pins(store_code, sales_id, pin_hash) values (v_store, v_sid, extensions.crypt(p_pin, extensions.gen_salt('bf')))
  on conflict (store_code, sales_id) do nothing;
  if not found then return jsonb_build_object('ok', false, 'err', 'exists'); end if;
  return jsonb_build_object('ok', true, 'token', public._sp_new_session(v_store, v_sid));
end $$;

-- Masuk dengan kode + PIN
create or replace function public.sp_pin_login(p_key text, p_code text, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v_store text := public._sp_store(p_key); v_sid text; r record;
begin
  if v_store is null then return jsonb_build_object('ok', false, 'err', 'key'); end if;
  v_sid := public._sp_norm(v_store, p_code);
  select * into r from public.sp_link_pins where store_code = v_store and sales_id = v_sid for update;
  if not found then return jsonb_build_object('ok', false, 'err', 'nopin'); end if;
  if r.locked_until > now() then
    return jsonb_build_object('ok', false, 'err', 'locked', 'wait', ceil(extract(epoch from r.locked_until - now()) / 60));
  end if;
  if r.pin_hash <> extensions.crypt(coalesce(p_pin,''), r.pin_hash) then
    update public.sp_link_pins set fails = fails + 1,
      locked_until = case when fails + 1 >= 15 and (fails + 1) % 5 = 0 then now() + interval '24 hours'
                          when (fails + 1) % 5 = 0 then now() + interval '15 minutes' else locked_until end
     where store_code = v_store and sales_id = v_sid;
    if (r.fails + 1) % 5 = 0 then
      return jsonb_build_object('ok', false, 'err', 'locked', 'wait', case when r.fails + 1 >= 15 then 1440 else 15 end);
    end if;
    return jsonb_build_object('ok', false, 'err', 'bad', 'left', 5 - ((r.fails + 1) % 5));
  end if;
  update public.sp_link_pins set fails = 0, locked_until = null where store_code = v_store and sales_id = v_sid;
  return jsonb_build_object('ok', true, 'token', public._sp_new_session(v_store, v_sid));
end $$;

-- Ganti PIN (salesperson sendiri, perlu PIN lama). Semua sesi lain ikut keluar.
create or replace function public.sp_pin_change_link(p_key text, p_token text, p_old text, p_new text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v_store text := public._sp_store(p_key); v_sid text := public._sp_session(p_key, p_token); h text;
begin
  if v_sid is null then return jsonb_build_object('ok', false, 'err', 'pin'); end if;
  if coalesce(p_new,'') !~ '^[0-9]{4}$' then return jsonb_build_object('ok', false, 'err', 'format'); end if;
  select pin_hash into h from public.sp_link_pins where store_code = v_store and sales_id = v_sid;
  if h is null or h <> extensions.crypt(coalesce(p_old,''), h) then return jsonb_build_object('ok', false, 'err', 'bad'); end if;
  update public.sp_link_pins set pin_hash = extensions.crypt(p_new, extensions.gen_salt('bf')), fails = 0, locked_until = null, set_at = now()
   where store_code = v_store and sales_id = v_sid;
  delete from public.sp_link_sessions where store_code = v_store and sales_id = v_sid and token <> p_token;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.sp_pin_logout(p_key text, p_token text) returns jsonb
language sql security definer set search_path = public as $$
  delete from public.sp_link_sessions where token = p_token and store_code = public._sp_store(p_key) returning jsonb_build_object('ok', true)
$$;

-- Reset PIN oleh TL/admin (salesperson membuat PIN baru saat membuka link berikutnya)
create or replace function public.sp_link_pin_reset(p_store text, p_sales_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(public.app_role(),'') not in ('admin','editor') then return jsonb_build_object('ok', false, 'err', 'role'); end if;
  delete from public.sp_link_pins where store_code = p_store and sales_id = upper(btrim(p_sales_id));
  delete from public.sp_link_sessions where store_code = p_store and sales_id = upper(btrim(p_sales_id));
  return jsonb_build_object('ok', true);
end $$;
-- Status PIN semua salesperson (untuk dashboard TL/admin)
create or replace function public.sp_link_pin_list(p_store text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(public.app_role(),'') not in ('admin','editor') then return jsonb_build_object('ok', false, 'err', 'role'); end if;
  return jsonb_build_object('ok', true, 'rows', coalesce((select jsonb_object_agg(sales_id, jsonb_build_object('set_at', set_at, 'locked', locked_until > now()))
    from public.sp_link_pins where store_code = p_store), '{}'::jsonb));
end $$;

-- Fungsi lama diganti nama (_raw, internal), lalu dibungkus: token sesi -> ID salesperson
alter function public.sp_view_data(text,text) rename to sp_view_data_raw;
alter function public.sp_mv_view(text,text) rename to sp_mv_view_raw;
alter function public.sp_approve_anon(text,text,text,uuid,text,boolean) rename to sp_approve_anon_raw;
alter function public.fu_sp_tasks(text,text) rename to fu_sp_tasks_raw;
alter function public.fu_sp_send(text,text,bigint,bigint,text) rename to fu_sp_send_raw;
alter function public.fu_sp_status(text,text,bigint,text,text) rename to fu_sp_status_raw;
revoke all on function public.sp_view_data_raw(text,text), public.sp_mv_view_raw(text,text),
  public.sp_approve_anon_raw(text,text,text,uuid,text,boolean), public.fu_sp_tasks_raw(text,text),
  public.fu_sp_send_raw(text,text,bigint,bigint,text), public.fu_sp_status_raw(text,text,bigint,text,text)
  from public, anon, authenticated;

create function public.sp_view_data(p_key text, p_code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_sid text;
begin
  if public._sp_store(p_key) is null then return jsonb_build_object('ok', false, 'err', 'key'); end if;
  v_sid := public._sp_session(p_key, p_code);
  if v_sid is null then return jsonb_build_object('ok', false, 'err', 'pin'); end if;
  return public.sp_view_data_raw(p_key, v_sid);
end $$;
create function public.sp_mv_view(p_key text, p_code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_sid text := public._sp_session(p_key, p_code);
begin
  if v_sid is null then return jsonb_build_object('ok', false, 'err', 'pin'); end if;
  return public.sp_mv_view_raw(p_key, v_sid);
end $$;
create function public.sp_approve_anon(p_key text, p_code text, p_kind text, p_approver uuid, p_pin text, p_on boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_sid text := public._sp_session(p_key, p_code);
begin
  if v_sid is null then return jsonb_build_object('ok', false, 'err', 'pin'); end if;
  return public.sp_approve_anon_raw(p_key, v_sid, p_kind, p_approver, p_pin, p_on);
end $$;
create function public.fu_sp_tasks(p_key text, p_code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_sid text := public._sp_session(p_key, p_code);
begin
  if v_sid is null then return jsonb_build_object('ok', false, 'err', 'pin'); end if;
  return public.fu_sp_tasks_raw(p_key, v_sid);
end $$;
create function public.fu_sp_send(p_key text, p_code text, p_customer_id bigint, p_template_id bigint, p_text text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_sid text := public._sp_session(p_key, p_code);
begin
  if v_sid is null then return jsonb_build_object('ok', false, 'err', 'pin'); end if;
  return public.fu_sp_send_raw(p_key, v_sid, p_customer_id, p_template_id, p_text);
end $$;
create function public.fu_sp_status(p_key text, p_code text, p_customer_id bigint, p_status text, p_note text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_sid text := public._sp_session(p_key, p_code);
begin
  if v_sid is null then return jsonb_build_object('ok', false, 'err', 'pin'); end if;
  return public.fu_sp_status_raw(p_key, v_sid, p_customer_id, p_status, p_note);
end $$;

-- Hak panggil
revoke all on function public._sp_store(text), public._sp_norm(text,text), public._sp_session(text,text), public._sp_new_session(text,text) from public, anon, authenticated;
revoke all on function public.sp_pin_state(text,text), public.sp_pin_create(text,text,text), public.sp_pin_login(text,text,text),
  public.sp_pin_change_link(text,text,text,text), public.sp_pin_logout(text,text),
  public.sp_view_data(text,text), public.sp_mv_view(text,text), public.sp_approve_anon(text,text,text,uuid,text,boolean),
  public.fu_sp_tasks(text,text), public.fu_sp_send(text,text,bigint,bigint,text), public.fu_sp_status(text,text,bigint,text,text),
  public.sp_link_pin_reset(text,text), public.sp_link_pin_list(text) from public;
grant execute on function public.sp_pin_state(text,text), public.sp_pin_create(text,text,text), public.sp_pin_login(text,text,text),
  public.sp_pin_change_link(text,text,text,text), public.sp_pin_logout(text,text),
  public.sp_view_data(text,text), public.sp_mv_view(text,text), public.sp_approve_anon(text,text,text,uuid,text,boolean),
  public.fu_sp_tasks(text,text), public.fu_sp_send(text,text,bigint,bigint,text), public.fu_sp_status(text,text,bigint,text,text)
  to anon, authenticated;
grant execute on function public.sp_link_pin_reset(text,text), public.sp_link_pin_list(text) to authenticated;

revoke all on function public.sp_link_pin_reset(text,text), public.sp_link_pin_list(text) from anon;
