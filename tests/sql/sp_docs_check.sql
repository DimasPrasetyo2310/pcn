-- Cek fungsi dokumen penawaran/proforma. Jalankan di SQL editor / execute_sql; semua dalam transaksi yang di-rollback.
begin;
do $$
declare ok jsonb := '{"kind":"SP","cust":{"type":"PT","name":"","company":"PT Uji","up":"Budi","hp":"0812"},"meta":{"delivery":150000},"items":[{"no":"1","name":"Cat","qty":4,"uom":"PAIL","price":1250000,"disc":10}]}';
        many jsonb; r jsonb;
begin
  r := public.sp_doc_submit('x','x','{}'::jsonb);
  assert r->>'err' = 'pin', 'sesi salah harus pin: '||r;
  assert public._sp_doc_validate(ok) is null, 'dokumen valid ditolak';
  select jsonb_set(ok,'{items}',(select jsonb_agg(ok->'items'->0) from generate_series(1,16))) into many;
  assert public._sp_doc_validate(many) = 'baris', 'baris';
  assert public._sp_doc_validate(jsonb_set(ok,'{items,0,qty}','0')) = 'qty', 'qty';
  assert public._sp_doc_validate(jsonb_set(ok,'{items,0,disc}','101')) = 'disc', 'disc';
  assert public._sp_doc_validate(jsonb_set(ok,'{items,0,name}',to_jsonb(repeat('a',121)))) = 'teks', 'teks';
  assert public._sp_doc_total(ok) = 4650000, 'total: '||public._sp_doc_total(ok);
  assert public._sp_doc_next_no('SP','9912') = 'SP/10005/9912/001', 'no 1';
  assert public._sp_doc_next_no('SP','9912') = 'SP/10005/9912/002', 'no 2';
  assert (public.doc_purge('9912'))->>'err' = 'role', 'purge tanpa admin';
end $$;
rollback;
select 'sp_docs_check ok' as hasil;
