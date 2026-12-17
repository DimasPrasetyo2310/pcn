-- Follow Up Customer harian di link salesperson (salesperson.html?k=KEY).
-- Data customer TIDAK disimpan di server: file diunggah sales hanya dibaca di browser
-- (localStorage, terhapus otomatis saat ganti hari). Server hanya menyimpan angka per sales per hari.
create table if not exists public.fu_daily (
  sales_id   text not null,
  day        date not null,
  uploaded   int  not null default 0,
  contacted  int  not null default 0,
  updated_at timestamptz not null default now(),
  primary key (sales_id, day)
);
alter table public.fu_daily enable row level security;
drop policy if exists fu_daily_select on public.fu_daily;
create policy fu_daily_select on public.fu_daily for select to authenticated
  using ((select public.app_role()) is not null);

-- Dipanggil dari link salesperson (sesi PIN). p_uploaded: catat jumlah member diunggah.
-- p_contact: tambah 1 kontak; ditolak bila sudah 40 hari ini (WIB).
create or replace function public.fu_sp_day(p_key text, p_token text, p_uploaded int default null, p_contact boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_sid text; v_day date := (now() at time zone 'Asia/Jakarta')::date; r public.fu_daily; v_lim int := 40;
begin
  v_sid := public._sp_session(p_key, p_token);
  if v_sid is null then return jsonb_build_object('ok', false, 'err', 'pin'); end if;
  insert into public.fu_daily(sales_id, day) values (v_sid, v_day) on conflict do nothing;
  select * into r from public.fu_daily where sales_id = v_sid and day = v_day for update;
  if p_uploaded is not null then
    update public.fu_daily set uploaded = least(greatest(p_uploaded, 0), 10000), updated_at = now()
      where sales_id = v_sid and day = v_day returning * into r;
  end if;
  if p_contact then
    if r.contacted >= v_lim then
      return jsonb_build_object('ok', false, 'err', 'limit', 'uploaded', r.uploaded, 'contacted', r.contacted, 'limit', v_lim);
    end if;
    update public.fu_daily set contacted = contacted + 1, updated_at = now()
      where sales_id = v_sid and day = v_day returning * into r;
  end if;
  return jsonb_build_object('ok', true, 'sid', v_sid, 'day', v_day, 'uploaded', r.uploaded, 'contacted', r.contacted, 'limit', v_lim);
end $$;
revoke all on function public.fu_sp_day(text,text,int,boolean) from public;
grant execute on function public.fu_sp_day(text,text,int,boolean) to anon, authenticated;
