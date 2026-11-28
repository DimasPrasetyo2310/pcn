-- Wajib ganti password: akun yang masih memakai password default ("Mitra10") ditandai,
-- diminta membuat password baru saat login, dan aksesnya ke data ditahan (app_role() = null)
-- sampai password diganti.

create table if not exists public.pw_change_required (
  user_id uuid primary key references auth.users(id) on delete cascade,
  reason text,
  created_at timestamptz not null default now()
);
alter table public.pw_change_required enable row level security;
revoke all on public.pw_change_required from anon, authenticated;

-- Tandai semua akun yang password-nya masih default
insert into public.pw_change_required(user_id, reason)
select u.id, 'password default'
  from auth.users u
 where u.encrypted_password = extensions.crypt('Mitra10', u.encrypted_password)
on conflict (user_id) do nothing;

-- Apakah akun yang sedang login wajib ganti password?
-- Juga menandai otomatis akun baru yang dibuat dengan password default.
create or replace function public.pw_must_change()
returns boolean language plpgsql security definer set search_path = public, extensions as $$
begin
  if auth.uid() is null then return false; end if;
  if exists(select 1 from auth.users u where u.id = auth.uid()
             and u.encrypted_password = extensions.crypt('Mitra10', u.encrypted_password)) then
    insert into public.pw_change_required(user_id, reason) values (auth.uid(), 'password default')
    on conflict (user_id) do nothing;
  end if;
  return exists(select 1 from public.pw_change_required where user_id = auth.uid());
end $$;

-- Dipanggil setelah password diganti: lepas penanda jika password sudah bukan default
create or replace function public.pw_changed()
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'err', 'auth'); end if;
  if exists(select 1 from auth.users u where u.id = auth.uid()
             and u.encrypted_password = extensions.crypt('Mitra10', u.encrypted_password)) then
    return jsonb_build_object('ok', false, 'err', 'default');
  end if;
  delete from public.pw_change_required where user_id = auth.uid();
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.pw_must_change() from public, anon;
revoke all on function public.pw_changed() from public, anon;
grant execute on function public.pw_must_change() to authenticated;
grant execute on function public.pw_changed() to authenticated;

-- Peran ditahan selama akun wajib ganti password (semua aturan RLS memakai app_role())
create or replace function public.app_role()
returns text language sql stable security definer set search_path = public as $$
  select r.role from public.user_roles r
   where r.user_id = auth.uid()
     and not exists (select 1 from public.pw_change_required c where c.user_id = auth.uid())
$$;
