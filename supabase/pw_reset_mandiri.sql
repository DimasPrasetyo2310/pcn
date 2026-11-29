-- Lupa password akun tim: user membuat password baru SENDIRI setelah admin menyetujui (tanpa password sementara)
-- 1. Di halaman login, user meminta reset -> menerima token rahasia yang disimpan di perangkatnya.
-- 2. Admin menyetujui di dashboard / Monitoring.
-- 3. Di perangkat yang sama, user membuat password baru (berlaku 24 jam sejak disetujui, sekali pakai).

alter table public.pw_reset_req add column if not exists token_hash text;
alter table public.pw_reset_req add column if not exists used_at timestamptz;

-- Minta reset: kembalikan token (token palsu untuk email tak terdaftar / sudah ada permintaan pending,
-- agar tidak membocorkan informasi dan tidak bisa membajak permintaan orang lain)
drop function if exists public.pw_reset_request(text);
create function public.pw_reset_request(p_email text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare v_uid uuid; v_tok text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  select r.user_id into v_uid from public.user_roles r
   where lower(r.email) = lower(btrim(coalesce(p_email,''))) and r.role in ('admin','editor') limit 1;
  if v_uid is not null then
    -- permintaan lama (dibuat sebelum ada token) diberi token baru
    update public.pw_reset_req set token_hash = extensions.crypt(v_tok, extensions.gen_salt('bf'))
     where user_id = v_uid and status = 'pending' and token_hash is null;
    if not found then
      insert into public.pw_reset_req(user_id, token_hash) values (v_uid, extensions.crypt(v_tok, extensions.gen_salt('bf')))
      on conflict do nothing;
    end if;
  end if;
  return jsonb_build_object('ok', true, 'token', v_tok);
end $$;

-- Cek status permintaan dari perangkat peminta
create or replace function public.pw_reset_status(p_email text, p_token text) returns jsonb
language plpgsql stable security definer set search_path = public, extensions as $$
declare q record;
begin
  select q2.* into q from public.pw_reset_req q2 join public.user_roles r on r.user_id = q2.user_id
   where lower(r.email) = lower(btrim(coalesce(p_email,''))) and q2.token_hash is not null
     and q2.token_hash = extensions.crypt(coalesce(p_token,''), q2.token_hash)
   order by q2.id desc limit 1;
  if not found then return jsonb_build_object('ok', true, 'status', 'none'); end if;
  if q.used_at is not null then return jsonb_build_object('ok', true, 'status', 'done'); end if;
  if q.status = 'approved' and q.decided_at < now() - interval '24 hours' then return jsonb_build_object('ok', true, 'status', 'expired'); end if;
  return jsonb_build_object('ok', true, 'status', q.status);
end $$;

-- Buat password baru (hanya bila disetujui admin, token cocok, belum dipakai, <= 24 jam)
create or replace function public.pw_reset_complete(p_email text, p_token text, p_new text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare q record; v_local text := lower(split_part(btrim(coalesce(p_email,'')), '@', 1));
begin
  select q2.* into q from public.pw_reset_req q2 join public.user_roles r on r.user_id = q2.user_id
   where lower(r.email) = lower(btrim(coalesce(p_email,''))) and q2.token_hash is not null
     and q2.token_hash = extensions.crypt(coalesce(p_token,''), q2.token_hash)
   order by q2.id desc limit 1 for update;
  if not found then return jsonb_build_object('ok', false, 'err', 'none'); end if;
  if q.used_at is not null then return jsonb_build_object('ok', false, 'err', 'done'); end if;
  if q.status <> 'approved' then return jsonb_build_object('ok', false, 'err', q.status); end if;
  if q.decided_at < now() - interval '24 hours' then return jsonb_build_object('ok', false, 'err', 'expired'); end if;
  if length(coalesce(p_new,'')) < 8 or p_new !~ '[A-Za-z]' or p_new !~ '[0-9]' or p_new ~* 'mitra10'
     or (length(v_local) >= 3 and position(v_local in lower(p_new)) > 0) then
    return jsonb_build_object('ok', false, 'err', 'weak');
  end if;
  update auth.users set encrypted_password = extensions.crypt(p_new, extensions.gen_salt('bf')), updated_at = now() where id = q.user_id;
  delete from auth.refresh_tokens where user_id::text = q.user_id::text;
  delete from auth.sessions where user_id = q.user_id;
  delete from public.pw_change_required where user_id = q.user_id;
  update public.pw_reset_req set used_at = now() where id = q.id;
  return jsonb_build_object('ok', true);
end $$;

-- Admin: setujui (tanpa mengubah password; user membuat password sendiri)
create or replace function public.pw_admin_approve(p_email text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if coalesce(public.app_role(),'') <> 'admin' then return jsonb_build_object('ok', false, 'err', 'role'); end if;
  update public.pw_reset_req q set status = 'approved', decided_by = coalesce(auth.jwt()->>'email','admin'), decided_at = now()
   from public.user_roles r where r.user_id = q.user_id and lower(r.email) = lower(btrim(coalesce(p_email,''))) and q.status = 'pending'
     and r.user_id <> auth.uid();
  get diagnostics n = row_count;
  return jsonb_build_object('ok', n > 0, 'err', case when n = 0 then 'nopending' end);
end $$;

-- Password sementara tidak dipakai lagi
drop function if exists public.pw_admin_reset(text);

revoke all on function public.pw_reset_request(text), public.pw_reset_status(text,text), public.pw_reset_complete(text,text,text),
  public.pw_admin_approve(text) from public;
grant execute on function public.pw_reset_request(text), public.pw_reset_status(text,text), public.pw_reset_complete(text,text,text) to anon, authenticated;
revoke all on function public.pw_admin_approve(text) from anon;
grant execute on function public.pw_admin_approve(text) to authenticated;
