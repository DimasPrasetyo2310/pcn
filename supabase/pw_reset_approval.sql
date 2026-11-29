-- Reset password akun dashboard (admin/editor) lewat persetujuan admin
-- * Di halaman login, user menekan "Lupa password?" dan mengisi email -> permintaan pending.
-- * Hanya admin yang melihat daftar akun + permintaan, lalu Setujui (dibuat password sementara acak,
--   ditampilkan sekali ke admin, akun wajib ganti password saat login) atau Tolak.
-- * Password tidak pernah disimpan dalam bentuk teks; yang tampil hanya status akun.

create table if not exists public.pw_reset_req (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  requested_at timestamptz not null default now(),
  decided_by text,
  decided_at timestamptz
);
create unique index if not exists pw_reset_req_pending on public.pw_reset_req(user_id) where status = 'pending';
alter table public.pw_reset_req enable row level security;
revoke all on public.pw_reset_req from anon, authenticated;

-- Minta reset (tanpa login). Selalu menjawab ok agar tidak membocorkan email mana yang terdaftar.
create or replace function public.pw_reset_request(p_email text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_uid uuid;
begin
  select r.user_id into v_uid from public.user_roles r
   where lower(r.email) = lower(btrim(coalesce(p_email,''))) and r.role in ('admin','editor') limit 1;
  if v_uid is not null then
    insert into public.pw_reset_req(user_id) values (v_uid) on conflict do nothing;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- Daftar akun dashboard + status (khusus admin)
create or replace function public.pw_admin_list() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(public.app_role(),'') <> 'admin' then return jsonb_build_object('ok', false, 'err', 'role'); end if;
  return jsonb_build_object('ok', true, 'rows', coalesce((
    select jsonb_agg(jsonb_build_object(
      'email', u.email, 'role', r.role, 'last_login', u.last_sign_in_at,
      'must_change', c.user_id is not null, 'reason', c.reason,
      'req_at', (select q.requested_at from public.pw_reset_req q where q.user_id = u.id and q.status = 'pending'),
      'me', u.id = auth.uid())
      order by (select q.requested_at from public.pw_reset_req q where q.user_id = u.id and q.status = 'pending') nulls last, r.role, u.email)
    from public.user_roles r join auth.users u on u.id = r.user_id
    left join public.pw_change_required c on c.user_id = u.id
    where r.role in ('admin','editor')), '[]'::jsonb));
end $$;

-- Setujui / reset: buat password sementara acak, wajib ganti saat login, keluarkan semua sesi
create or replace function public.pw_admin_reset(p_email text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v_uid uuid; v_tmp text; abc text := 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'; i int;
begin
  if coalesce(public.app_role(),'') <> 'admin' then return jsonb_build_object('ok', false, 'err', 'role'); end if;
  select r.user_id into v_uid from public.user_roles r
   where lower(r.email) = lower(btrim(coalesce(p_email,''))) and r.role in ('admin','editor') limit 1;
  if v_uid is null then return jsonb_build_object('ok', false, 'err', 'nouser'); end if;
  if v_uid = auth.uid() then return jsonb_build_object('ok', false, 'err', 'self'); end if;
  v_tmp := '';
  for i in 1..8 loop v_tmp := v_tmp || substr(abc, 1 + (get_byte(extensions.gen_random_bytes(1), 0) % length(abc)), 1); end loop;
  v_tmp := v_tmp || (10 + get_byte(extensions.gen_random_bytes(1), 0) % 90)::text;  -- pasti ada angka
  update auth.users set encrypted_password = extensions.crypt(v_tmp, extensions.gen_salt('bf')), updated_at = now() where id = v_uid;
  delete from auth.refresh_tokens where user_id::text = v_uid::text;
  delete from auth.sessions where user_id = v_uid;
  insert into public.pw_change_required(user_id, reason) values (v_uid, 'password sementara dari admin')
  on conflict (user_id) do update set reason = excluded.reason, created_at = now();
  update public.pw_reset_req set status = 'approved', decided_by = coalesce(auth.jwt()->>'email','admin'), decided_at = now()
   where user_id = v_uid and status = 'pending';
  return jsonb_build_object('ok', true, 'temp', v_tmp);
end $$;

create or replace function public.pw_admin_reject(p_email text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(public.app_role(),'') <> 'admin' then return jsonb_build_object('ok', false, 'err', 'role'); end if;
  update public.pw_reset_req q set status = 'rejected', decided_by = coalesce(auth.jwt()->>'email','admin'), decided_at = now()
   from public.user_roles r where r.user_id = q.user_id and lower(r.email) = lower(btrim(coalesce(p_email,''))) and q.status = 'pending';
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.pw_reset_request(text), public.pw_admin_list(), public.pw_admin_reset(text), public.pw_admin_reject(text) from public, anon;
grant execute on function public.pw_reset_request(text) to anon, authenticated;
grant execute on function public.pw_admin_list(), public.pw_admin_reset(text), public.pw_admin_reject(text) to authenticated;
