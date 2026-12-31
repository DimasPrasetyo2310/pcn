-- Target Private Brand (dalam transaksi, di-rollback): pembagi per zona, exclusive ikut target, Davies & non-PB tanpa target, role
begin;
do $$
declare k text := (select token from share_links where scope='sales' and not revoked limit 1); c jsonb; r jsonb;
 id_of text; adm uuid := (select user_id from user_roles where role='admin' limit 1);
begin
  c := public._pb_calc('10005','2027-01');
  assert jsonb_array_length(c->'ZONA 1'->'div')=11, 'zona 1 harus 11 pembagi';
  assert (select string_agg(x->>'name',',' order by x->>'name') from jsonb_array_elements(c->'ZONA 2'->'div') x)='FIRMANSYAH,NABILA PB,RIKO PB,SINTA PB', 'pembagi zona 2';
  assert jsonb_array_length(c->'ZONA 2'->'follow')=3, 'exclusive zona 2';
  assert c->'ZONA 5'->'cats'='["TOOLS"]'::jsonb and (c->'ZONA 5'->>'target')::numeric=143111580, 'zona 5 hanya tools';
  assert (c->'ZONA 1'->>'rate')::numeric=0.0025 and (c->'ZONA 2'->>'rate')::numeric=0.005, 'rate';
  select p->>'id' into id_of from dashboard_schedule s, jsonb_array_elements(s.doc->'people') p where p->>'name'='ABY HEATSAFE';
  r := public.sp_view_data_raw(k,id_of); assert (r->'pbt'->'2027-01'->>'target')::numeric=(c->'ZONA 2'->>'pm')::numeric, 'exclusive ikut target bulan per orang zona';
  assert (c->'ZONA 1'->>'pm')::numeric=round(1311925000/11.0), 'zona 1: target dibagi 11 orang';
  select p->>'id' into id_of from dashboard_schedule s, jsonb_array_elements(s.doc->'people') p where p->>'name'='GATOT';
  r := public.sp_view_data_raw(k,id_of); assert jsonb_typeof(r->'pbt') is distinct from 'object', 'Davies tidak boleh mendapat target';
  select p->>'id' into id_of from dashboard_schedule s, jsonb_array_elements(s.doc->'people') p where coalesce(p->>'brand','')<>'PRIVATE BRAND' and p->>'id' not in (select sales_id from pb_exclusive) limit 1;
  r := public.sp_view_data_raw(k,id_of); assert jsonb_typeof(r->'pbt') is distinct from 'object', 'sales non-PB tidak boleh mendapat target';
  perform set_config('request.jwt.claims','{"role":"anon"}',true);
  assert (public.pb_zone('10005','2027-01')->>'err')='role', 'tanpa login tidak boleh';
  assert (public.pb_target_save('10005','[]'::jsonb)->>'err')='role', 'tanpa login tidak boleh simpan';
  perform set_config('request.jwt.claims',json_build_object('sub',adm,'role','authenticated')::text,true);
  assert (public.pb_zone('10005','2027-01')->>'ok')='true', 'admin bisa lihat';
end $$; rollback; select 'pb_target ok' hasil;
