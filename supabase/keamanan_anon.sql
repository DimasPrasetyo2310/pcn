-- Pengamanan akses tanpa login. Sudah diterapkan di proyek Supabase (migrasi "harden_anon_access").
-- Pengunjung tanpa login (anon) tidak bisa membaca/menulis tabel apa pun secara langsung.
-- Halaman link salesperson & link tim tetap berjalan karena memakai fungsi khusus yang memeriksa kunci link + PIN.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from anon, public;
-- Fungsi data (security invoker) hanya untuk pengguna yang login.
do $$ declare f record; begin
  for f in select p.oid::regprocedure sig from pg_proc p where p.pronamespace='public'::regnamespace
    and p.proname in ('mon_brand_by','mon_items_by','mtd_extra','mtd_pack','pareto_summary','person_sales','salper_day_counts','sp_brand_zone','sp_items_zone','sp_mtd','_loc_kind','fu_sales_email')
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;
