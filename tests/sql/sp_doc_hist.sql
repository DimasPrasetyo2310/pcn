-- Riwayat: tercatat saat diajukan & diputuskan, khusus admin, tetap ada setelah hapus bulanan (transaksi di-rollback)
begin;
do $$
declare k text := (select token from share_links where scope='sales' and not revoked limit 1);
 tok text := 'h-'||md5(random()::text); r jsonb; did uuid; adm uuid := (select user_id from user_roles where role='admin' limit 1);
 mgr uuid := (select u.id from auth.users u where u.email='agus.imam@mitra10.com');
 doc jsonb := '{"kind":"SP","cust":{"type":"PT","company":"PT Riwayat","hp":"0812999"},"meta":{"delivery":0},"items":[{"name":"Cat","qty":2,"price":100000,"disc":0}]}';
begin
  insert into sp_link_sessions(token,store_code,sales_id,expires_at) values (tok,'10005','S10005-0000000164',now()+interval '1 hour');
  r := sp_doc_submit(k,tok,doc); did := (r->>'id')::uuid;
  assert (select status from sp_doc_hist where id=did)='menunggu', 'hist tidak tercatat';
  perform set_config('request.jwt.claims',json_build_object('sub',mgr,'email','agus.imam@mitra10.com','role','authenticated')::text,true);
  assert (doc_hist(null)->>'err')='role', 'manager bisa lihat riwayat';
  r := doc_decide(did,true,''); assert r->>'ok'='true', 'decide '||r;
  assert (select status from sp_doc_hist where id=did)='disetujui', 'keputusan tidak tercatat';
  perform set_config('request.jwt.claims',json_build_object('sub',adm,'email','admin','role','authenticated')::text,true);
  r := doc_hist(null); assert r->>'ok'='true' and r->'rows'->0->>'cust_hp'='0812999', 'riwayat admin '||r;
  delete from doc_archive_log where ym=(select ym from sp_docs where id=did); perform doc_archive((select ym from sp_docs where id=did)); perform doc_purge((select ym from sp_docs where id=did));
  assert not exists(select 1 from sp_docs where id=did), 'purge gagal';
  assert (doc_hist_get(did)->'doc'->'items'->0->>'name')='Cat', 'riwayat hilang setelah hapus';
end $$; rollback; select 'sp_doc_hist ok' hasil;
