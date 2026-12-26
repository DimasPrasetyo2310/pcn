-- Uji ujung-ke-ujung (dalam transaksi, di-rollback): sales mengajukan, sales lain tidak bisa membuka, editor bukan penyetuju,
-- manager menyetujui, ubah kembali menunggu, hapus bulanan butuh arsip, field liar tidak tersimpan.
begin;
do $$
declare k text := (select token from share_links where scope='sales' and not revoked limit 1);
 tok text := 'e2e-'||md5(random()::text); r jsonb; did uuid; n int; adm uuid := (select user_id from user_roles where role='admin' limit 1);
 mgr uuid := (select u.id from auth.users u where u.email='agus.imam@mitra10.com'); ed uuid := (select u.id from auth.users u where u.email='benny.pradanang@mitra10.com');
 j text := (select string_agg(md5(i::text),'') from generate_series(1,1500) i);
 doc jsonb := '{"kind":"SP","cust":{"type":"PT","company":"PT Uji E2E","up":"Budi","hp":"0812"},"meta":{"date":"2026-12-26","until":"2027-01-09","delivery":150000},"items":[{"no":"1","name":"Cat","qty":4,"uom":"PAIL","price":1250000,"disc":10}]}';
begin
  insert into sp_link_sessions(token,store_code,sales_id,expires_at) values (tok,'10005','S10005-0000000164',now()+interval '1 hour'),(tok||'b','10005','S10005-0000000043',now()+interval '1 hour');
  r := sp_doc_submit(k,tok,doc); assert r->>'ok'='true', 'submit '||r; did := (r->>'id')::uuid;
  assert (select d.total from sp_docs d where d.id=did)=4650000, 'total server';
  assert (sp_doc_get(k,tok||'b',did)->>'err')='tidak_ada', 'sales lain bisa buka';
  perform set_config('request.jwt.claims',json_build_object('sub',ed,'email','benny.pradanang@mitra10.com','role','authenticated')::text,true);
  assert not is_doc_approver(); assert (doc_decide(did,true,'')->>'err')='role';
  perform set_config('request.jwt.claims',json_build_object('sub',mgr,'email','agus.imam@mitra10.com','role','authenticated')::text,true);
  assert is_doc_approver(); assert (doc_decide(did,false,'')->>'err')='catatan'; assert (doc_decide(did,true,'')->>'ok')='true';
  assert (sp_doc_get(k,tok,did)->'doc'->>'status')='disetujui';
  r := sp_doc_submit(k,tok,jsonb_set(doc,'{id}',to_jsonb(did::text)));
  assert (sp_doc_get(k,tok,did)->'doc'->>'status')='menunggu', 'ubah tidak kembali menunggu';
  assert (doc_purge('2612')->>'err')='role', 'manager tidak boleh hapus';
  r := sp_doc_submit(k,tok,jsonb_build_object('kind','SP','cust',jsonb_build_object('type','PT','company','PT A','junk',j),'meta',jsonb_build_object('delivery',0,'junk',j),'items',jsonb_build_array(jsonb_build_object('name','Cat','qty',1,'price',1,'junk',j))));
  select pg_column_size(d.cust)+pg_column_size(d.items)+pg_column_size(d.meta) into n from sp_docs d where d.id=(r->>'id')::uuid;
  assert n < 2000, 'data liar tersimpan: '||n;
  perform set_config('request.jwt.claims',json_build_object('sub',adm,'email','admin','role','authenticated')::text,true);
  delete from doc_archive_log where ym='2612';
  assert (doc_purge('2612')->>'err')='arsip'; perform doc_archive('2612'); assert (doc_purge('2612')->>'ok')='true';
end $$;
rollback;
select 'sp_docs_e2e ok' as hasil;
