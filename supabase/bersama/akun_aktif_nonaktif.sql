-- Aktif / nonaktif akun dashboard (khusus admin)
-- Nonaktif = login diblokir (banned), semua sesi dikeluarkan, dan app_role() = null sehingga data langsung tertutup.

-- Peran ditahan bila akun wajib ganti password ATAU dinonaktifkan
create or replace function public.app_role()
returns text language sql stable security definer set search_path = public as $$
  select r.role from public.user_roles r
   where r.user_id = auth.uid()
     and not exists (select 1 from public.pw_change_required c where c.user_id = auth.uid())
     and not exists (select 1 from auth.users u where u.id = auth.uid() and u.banned_until > now())
$$;

create or replace function public.pw_admin_set_active(p_email text, p_active boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_uid uuid;
begin
  if coalesce(public.app_role(),'') <> 'admin' then return jsonb_build_object('ok', false, 'err', 'role'); end if;
  select r.user_id into v_uid from public.user_roles r
   where lower(r.email) = lower(btrim(coalesce(p_email,''))) and r.role in ('admin','editor') limit 1;
  if v_uid is null then return jsonb_build_object('ok', false, 'err', 'nouser'); end if;
  if v_uid = auth.uid() then return jsonb_build_object('ok', false, 'err', 'self'); end if;
  if p_active then
    update auth.users set banned_until = null, updated_at = now() where id = v_uid;
  else
    update auth.users set banned_until = 'infinity', updated_at = now() where id = v_uid;
    delete from auth.refresh_tokens where user_id::text = v_uid::text;
    delete from auth.sessions where user_id = v_uid;
  end if;
  return jsonb_build_object('ok', true, 'active', p_active);
end $$;

-- Daftar akun: tambah status aktif
create or replace function public.pw_admin_list() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(public.app_role(),'') <> 'admin' then return jsonb_build_object('ok', false, 'err', 'role'); end if;
  return jsonb_build_object('ok', true, 'rows', coalesce((
    select jsonb_agg(jsonb_build_object(
      'email', u.email, 'role', r.role, 'last_login', u.last_sign_in_at,
      'active', not coalesce(u.banned_until > now(), false),
      'must_change', c.user_id is not null, 'reason', c.reason,
      'req_at', (select q.requested_at from public.pw_reset_req q where q.user_id = u.id and q.status = 'pending'),
      'me', u.id = auth.uid())
      order by (select q.requested_at from public.pw_reset_req q where q.user_id = u.id and q.status = 'pending') nulls last,
               coalesce(u.banned_until > now(), false), r.role, u.email)
    from public.user_roles r join auth.users u on u.id = r.user_id
    left join public.pw_change_required c on c.user_id = u.id
    where r.role in ('admin','editor')), '[]'::jsonb));
end $$;

revoke all on function public.pw_admin_set_active(text, boolean) from public, anon;
grant execute on function public.pw_admin_set_active(text, boolean) to authenticated;
