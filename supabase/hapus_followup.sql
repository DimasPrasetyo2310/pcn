-- Project Follow Up Customer dibatalkan (30 Nov 2026). Sudah dijalankan sebagai migrasi `hapus_followup_customer`:
-- semua tabel fu_*, fungsi fu_*/_fu_*, policy storage template, dan 139 akun sales (@sales.mitra10pcn.id,
-- peran viewer, belum pernah login) dihapus. fu_customers dan fu_logs kosong saat dihapus.
-- Bucket storage `fu-templates` (2 gambar template) dihapus manual lewat Supabase Dashboard > Storage.
drop policy if exists fu_tpl_img_insert on storage.objects;
drop policy if exists fu_tpl_img_update on storage.objects;
drop policy if exists fu_tpl_img_delete on storage.objects;
drop table if exists public.fu_logs, public.fu_customers, public.fu_templates, public.fu_salespeople, public.fu_settings cascade;
do $$ declare r record; begin
  for r in select p.oid::regprocedure as f from pg_proc p join pg_namespace s on s.oid=p.pronamespace
           where s.nspname='public' and p.proname ~ '^_?fu_' loop
    execute 'drop function if exists '||r.f||' cascade';
  end loop;
end $$;
delete from public.user_roles where user_id in (select id from auth.users where email like '%@sales.mitra10pcn.id');
delete from auth.users where email like '%@sales.mitra10pcn.id';
