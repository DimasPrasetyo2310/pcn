// Salin data sekali jalan dari project dashboard lama ke project Salesperson (-Salper).
// Project lama HANYA dibaca. Di project baru hanya menambah yang belum ada (aman dijalankan ulang),
// kecuali jadwal: diganti bila jadwal lama mencakup lebih banyak tanggal.
(function(){
const STORE='10005';
const OLD=window.OLD_CONFIG||{}, NEW=window.APP_CONFIG||{};
const $=id=>document.getElementById(id);
const log=(t,cls)=>{ const li=document.createElement('li'); li.textContent=t; if(cls) li.className=cls; $('log').appendChild(li); };
const must=r=>{ if(r.error) throw new Error(r.error.message||r.error.code||'gagal'); return r.data; };
const mk=c=>window.supabase.createClient(c.SUPABASE_URL,c.SUPABASE_PUBLISHABLE_KEY);
const src=mk(OLD), dst=mk(NEW);

async function semua(buat){ const out=[]; for(let a=0;;a+=1000){ const d=must(await buat().range(a,a+999))||[]; out.push(...d); if(d.length<1000) return out; } }
const potong=(a,n)=>{ const o=[]; for(let i=0;i<a.length;i+=n) o.push(a.slice(i,i+n)); return o; };
async function tambah(tabel,rows,onConflict){ for(const c of potong(rows,500)) must(await dst.from(tabel).upsert(c,{onConflict,ignoreDuplicates:true})); }
const buang=(r,...k)=>{ const o=Object.assign({},r); k.concat('uploaded_by').forEach(x=>delete o[x]); return o; };

async function salinTabel(tabel,kolomUrut,onConflict,label){
  const rows=await semua(()=>{ let q=src.from(tabel).select('*').eq('store_code',STORE); kolomUrut.forEach(k=>{ q=q.order(k); }); return q; });
  await tambah(tabel,rows.map(r=>buang(r)),onConflict);
  log(label+': '+rows.length+' baris diperiksa, yang belum ada sudah ditambahkan.','ok');
}
async function salinJadwal(){
  const q=c=>c.from('dashboard_schedule').select('doc,source,uploaded_at').eq('store_code',STORE).maybeSingle();
  const lama=must(await q(src)), baru=must(await q(dst));
  const n=x=>((x&&x.doc&&x.doc.dates)||[]).length;
  if(!lama){ log('Jadwal: tidak ada di project lama.'); return; }
  if(baru&&n(baru)>=n(lama)){ log('Jadwal: jadwal di project baru sudah selengkap yang lama, tidak diubah.'); return; }
  must(await dst.from('dashboard_schedule').upsert({store_code:STORE,doc:lama.doc,source:lama.source,uploaded_at:new Date().toISOString()},{onConflict:'store_code'}));
  log('Jadwal & target: disalin ('+((lama.doc.people||[]).length)+' orang, '+n(lama)+' tanggal).','ok');
}
async function salinPenjualan(){
  const daftar=c=>semua(()=>c.from('dashboard_days').select('sale_date').eq('store_code',STORE).order('sale_date'));
  const ada=new Set((await daftar(dst)).map(r=>r.sale_date));
  const perlu=(await daftar(src)).map(r=>r.sale_date).filter(d=>!ada.has(d));
  for(const d of perlu){
    const r=must(await src.from('dashboard_days').select('*').eq('store_code',STORE).eq('sale_date',d).maybeSingle());
    if(r) must(await dst.from('dashboard_days').upsert(buang(r),{onConflict:'store_code,sale_date',ignoreDuplicates:true}));
  }
  log('Penjualan per salesperson: '+perlu.length+' hari disalin, '+ada.size+' hari sudah ada.','ok');
}
async function salinLokasi(){
  const sudah=new Set((await semua(()=>dst.from('mv_loc').select('np_no').eq('store_code',STORE).order('id'))).map(r=>r.np_no));
  const lama=(await semua(()=>src.from('mv_loc').select('*').eq('store_code',STORE).order('id'))).filter(r=>!sudah.has(r.np_no));
  // satu nota selalu dalam satu paket, agar jalankan ulang setelah gagal tidak meninggalkan nota setengah
  const nota=new Map(); lama.forEach(r=>{ (nota.get(r.np_no)||nota.set(r.np_no,[]).get(r.np_no)).push(buang(r,'id')); });
  let paket=[];
  const kirim=async()=>{ if(paket.length) must(await dst.from('mv_loc').insert(paket)); paket=[]; };
  for(const g of nota.values()){ if(paket.length+g.length>500) await kirim(); paket.push(...g); }
  await kirim();
  log('Suggest Location: '+lama.length+' baris disalin.','ok');
}
async function salinPromo(){
  const lama=must(await src.from('promo_items').select('*').eq('store_code',STORE))||[];
  const ada=new Set((must(await dst.from('promo_items').select('file_path').eq('store_code',STORE))||[]).map(r=>r.file_path));
  let n=0;
  for(const r of lama.filter(x=>!ada.has(x.file_path))){
    const res=await fetch(src.storage.from('promo').getPublicUrl(r.file_path).data.publicUrl);
    if(!res.ok){ log('Materi promo "'+r.title+'" tidak bisa diunduh, dilewati.','warn'); continue; }
    const up=await dst.storage.from('promo').upload(r.file_path,await res.blob(),{contentType:r.mime,upsert:false});
    if(up.error&&!/exist|duplicate/i.test(up.error.message||'')) throw new Error(up.error.message);
    const o=Object.assign({},r); delete o.id; must(await dst.from('promo_items').insert(o)); n++;
  }
  log('Materi promo: '+n+' disalin.','ok');
}
// Approval dan peran akun tidak bisa ditulis dari browser: dibuatkan file SQL untuk SQL Editor project -Salper.
const lit=v=>v===null||v===undefined?'null':typeof v==='boolean'?String(v):"'"+String(v).replace(/'/g,"''")+"'";
function buatSql(appr,akun){
  const K=['store_code','sales_id','sale_date','tl_ok','tl_by','tl_at','mod_ok','mod_by','mod_at'];
  let s='-- Jalankan HANYA di SQL Editor project -Salper. Aman dijalankan ulang.\nbegin;\n';
  if(appr.length){
    s+='alter table public.sp_approvals disable trigger sp_appr_stamp;\n';
    potong(appr,500).forEach(c=>{ s+='insert into public.sp_approvals ('+K.join(',')+') values\n'+c.map(r=>'('+K.map(k=>lit(r[k])).join(',')+')').join(',\n')+'\non conflict do nothing;\n'; });
    s+='alter table public.sp_approvals enable trigger sp_appr_stamp;\n';
  }
  const tim=akun.filter(a=>a.email&&(a.role==='admin'||a.role==='editor'));
  if(tim.length) s+='-- Peran akun tim (hanya berlaku untuk akun yang sudah dibuat di Authentication > Users)\nupdate public.user_roles r set role = v.role from (values\n'+tim.map(a=>'('+lit(a.email)+','+lit(a.role)+')').join(',\n')+'\n) v(email,role) where lower(r.email) = lower(v.email);\n';
  s+='commit;\nselect (select count(*) from public.sp_approvals) as approval, (select count(*) from public.user_roles where role in (\'admin\',\'editor\')) as akun_tim;\n';
  return s;
}
async function siapkanSql(){
  const appr=await semua(()=>src.from('sp_approvals').select('*').eq('store_code',STORE).order('sale_date').order('sales_id'));
  const akun=must(await src.from('user_roles').select('email,role').order('email'))||[];
  const ada=new Set((must(await dst.from('user_roles').select('email'))||[]).map(a=>String(a.email).toLowerCase()));
  const kurang=akun.filter(a=>(a.role==='admin'||a.role==='editor')&&!ada.has(String(a.email).toLowerCase())).map(a=>a.email);
  const url=URL.createObjectURL(new Blob([buatSql(appr,akun)],{type:'text/plain'}));
  const a=$('sql'); a.href=url; a.download='salper_approval_dan_akun.sql'; $('sqlbox').hidden=false;
  $('kurang').textContent=kurang.length?kurang.join('\n'):'Semua akun tim sudah ada.';
  log('Approval: '+appr.length+' baris disiapkan dalam file SQL.','ok');
}

let jalan=false;
async function salin(){
  if(jalan) return; jalan=true; $('go').disabled=true; $('log').textContent='';
  const langkah=[
    ['Budget zona',()=>salinTabel('zone_budget',['month','zona'],'store_code,month,zona','Budget zona')],
    ['Budget bulanan',()=>salinTabel('store_budget_monthly',['year','month','category'],'store_code,year,month,category','Budget bulanan')],
    ['Jadwal',salinJadwal],['Penjualan',salinPenjualan],
    ['Nota NAV',()=>salinTabel('mv_nav',['np_no'],'store_code,np_no','Nota Penjualan NAV')],
    ['Stock Movement',()=>salinTabel('mv_moves',['move_date','item_no'],'store_code,move_date,item_no','Stock Movement')],
    ['Suggest Location',salinLokasi],['Materi promo',salinPromo],['Approval dan akun',siapkanSql]];
  let gagal=0;
  for(const [nama,f] of langkah){
    $('now').textContent='Menyalin '+nama+'…';
    try{ await f(); }catch(e){ gagal++; log(nama+' GAGAL: '+(e&&e.message||e),'err'); }
  }
  $('now').textContent=gagal?gagal+' bagian gagal. Tekan tombol lagi untuk mengulang.':'Selesai. Lanjutkan langkah di bawah.';
  jalan=false; $('go').disabled=false;
}
async function peran(c){
  const {data:{session}}=await c.auth.getSession(); if(!session) return {session:null,role:null};
  const r=await c.from('user_roles').select('role').eq('user_id',session.user.id).maybeSingle();
  return {session,role:r.data&&r.data.role};
}
async function cek(){
  let siap=true;
  for(const [id,c] of [['lama',src],['baru',dst]]){
    const p=await peran(c), ok=p.role==='admin';
    $(id+'-status').textContent=ok?'Sudah masuk sebagai '+p.session.user.email+' (admin)':p.session?'Akun '+p.session.user.email+' bukan admin':'Belum masuk';
    $(id+'-form').hidden=ok; if(!ok) siap=false;
  }
  $('go').disabled=!siap;
}
for(const [id,c] of [['lama',src],['baru',dst]]){
  $(id+'-form').addEventListener('submit',async e=>{
    e.preventDefault();
    const r=await c.auth.signInWithPassword({email:$(id+'-email').value.trim(),password:$(id+'-pass').value});
    $(id+'-pass').value='';
    if(r.error){ $(id+'-status').textContent='Gagal masuk: '+r.error.message; return; }
    cek();
  });
}
$('go').addEventListener('click',salin);
cek();
})();
