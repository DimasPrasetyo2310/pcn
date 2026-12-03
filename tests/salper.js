// Halaman Salesperson terpisah: pengaman unggah Sales Detail dan salin data dari project lama (Supabase palsu di memori).
const http=require('http'),fs=require('fs'),path=require('path');
const req=n=>{try{return require(n)}catch(e){return require('/opt/npm-tools/node_modules/'+n)}};
let pw; try{pw=require('playwright')}catch(e){pw=require('playwright-core')}
const root=path.resolve(__dirname,'../public');
let bad=0; const cek=(nama,ok,info)=>{ console.log((ok?'OK    ':'GAGAL ')+nama+(ok?'':' '+JSON.stringify(info))); if(!ok) bad++; };

const src=fs.readFileSync(path.join(root,'js/dashboard.js'),'utf8');
const jaga=new Function('return '+src.slice(src.indexOf('function jagaSales('),src.indexOf('let busy=false;')))();
{ const hari=t=>({meta:{total:t}});
  const found={'2026-10-31':hari(100),'2026-11-01':hari(100),'2026-12-01':hari(69),'2026-12-02':hari(70),'2026-12-03':hari(5)}, notes=[];
  jaga(found,{'2026-12-01':hari(100),'2026-12-02':hari(100)},notes,Date.parse('2026-12-03T10:00:00Z'));
  cek('unggah: hanya bulan ini & lalu, hari di bawah 70% ditolak',Object.keys(found).join()==='2026-11-01,2026-12-02,2026-12-03'&&notes.length===2,{found:Object.keys(found),notes}); }

const mime={'.html':'text/html','.js':'text/javascript'};
const srv=http.createServer((q,r)=>{const f=path.join(root,q.url.split('?')[0]);fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.setHeader('content-type',mime[path.extname(f)]||'text/plain');r.end(d)})});
const STUB=`(function(){
 const hari=(d,t)=>({store_code:'10005',sale_date:d,doc:{meta:{total:t}},uploaded_by:'x'});
 const lama={zone_budget:[{store_code:'10005',month:'2026-12',zona:'ZONA 1',budget:5}],
  dashboard_schedule:[{store_code:'10005',doc:{dates:['a','b'],people:[{id:1}]},source:'s'}],
  dashboard_days:[hari('2026-12-01',1),hari('2026-12-02',2)],
  mv_loc:Array.from({length:1203},(_,i)=>({id:i,store_code:'10005',np_no:'N'+Math.floor(i/3),item_no:'I'+i,qty:1,uploaded_by:'x'})),
  sp_approvals:[{store_code:'10005',sales_id:"S'1",sale_date:'2026-12-01',tl_ok:true,tl_by:'a@x',tl_at:'2026-12-01T00:00:00Z',mod_ok:false,mod_by:null,mod_at:null}],
  user_roles:[{user_id:'u1',email:'adm@x',role:'admin'},{user_id:'u2',email:'tl@x',role:'editor'}]};
 const baru={dashboard_schedule:[{store_code:'10005',doc:{dates:['b'],people:[]}}],dashboard_days:[hari('2026-12-02',99)],user_roles:[{user_id:'u1',email:'adm@x',role:'admin'}]};
 window.__DB={lama,baru}; window.__tulisLama=0;
 function client(db,isOld){
  return {from:t=>{ const T=db[t]||(db[t]=[]); const f=[]; let rg=null,one=false,res=null;
    const q={select:()=>q,eq:(k,v)=>{f.push(r=>r[k]===undefined||r[k]===v);return q},order:()=>q,range:(a,b)=>{rg=[a,b];return q},maybeSingle:()=>{one=true;return q},
     upsert:(v,o)=>{ if(isOld)__tulisLama++; const keys=(o.onConflict||'').split(','); [].concat(v).forEach(n=>{const i=T.findIndex(r=>keys.every(k=>r[k]===n[k])); if(i<0)T.push(n); else if(!o.ignoreDuplicates)T[i]=n;}); res={error:null}; return q},
     insert:v=>{ if(isOld)__tulisLama++; T.push(...[].concat(v)); res={error:null}; return q},
     then:(ok,ko)=>{ let d=T.filter(r=>f.every(x=>x(r))); if(rg)d=d.slice(rg[0],rg[1]+1); return Promise.resolve(res||{data:one?(d[0]||null):d.slice(0,1000),error:null}).then(ok,ko)}};
    return q;},
   auth:{getSession:async()=>({data:{session:{user:{id:'u1',email:'adm@x'}}}}),signInWithPassword:async()=>({})},
   storage:{from:()=>({getPublicUrl:()=>({data:{publicUrl:''}}),upload:async()=>({})})}};
 }
 window.supabase={createClient:u=>u.includes('ykewtccqthrinokdmrei')?client(lama,true):client(baru,false)};
})();`;
(async()=>{
  await new Promise(r=>srv.listen(0,r)); const browser=await pw.chromium.launch(), page=await browser.newPage(), errs=[];
  page.on('pageerror',e=>errs.push(e.message));
  await page.route('**/*',rt=>{const u=rt.request().url(); if(u.startsWith('http://127.0.0.1'))return rt.continue(); if(/supabase-js/.test(u))return rt.fulfill({contentType:'text/javascript',body:STUB}); return rt.abort();});
  await page.goto('http://127.0.0.1:'+srv.address().port+'/salesperson-app/salin-data.html'); await page.waitForTimeout(500);
  const jalan=async()=>{ await page.click('#go'); await page.waitForFunction(()=>/Selesai|gagal/.test(document.getElementById('now').textContent)); };
  await jalan();
  const isi=()=>page.evaluate(async()=>{const b=__DB.baru; return {loc:b.mv_loc.length,noId:b.mv_loc.every(r=>!('id' in r)&&!('uploaded_by' in r)),days:b.dashboard_days.map(r=>r.sale_date+':'+r.doc.meta.total).sort().join(),dates:b.dashboard_schedule[0].doc.dates.length,zb:b.zone_budget.length,tulisLama:__tulisLama,log:document.getElementById('log').innerText,kurang:document.getElementById('kurang').textContent,sql:await (await fetch(document.getElementById('sql').href)).text()}});
  const a=await isi();
  cek('salin: lokasi lengkap (lebih dari 1000 baris) tanpa id lama',a.loc===1203&&a.noId,a.loc);
  cek('salin: penjualan yang sudah ada tidak ditimpa',a.days==='2026-12-01:1,2026-12-02:99',a.days);
  cek('salin: jadwal & budget zona',a.dates===2&&a.zb===1,a);
  cek('salin: project lama tidak ditulis, tidak ada yang gagal',a.tulisLama===0&&!/GAGAL/.test(a.log),a.log);
  cek('salin: daftar akun & file SQL',a.kurang==='tl@x'&&a.sql.includes("'S''1'")&&a.sql.includes('disable trigger sp_appr_stamp')&&a.sql.includes("('tl@x','editor')"),a.sql);
  await jalan(); const b=await isi();
  cek('salin: dijalankan ulang tidak menggandakan',b.loc===1203&&b.zb===1&&b.days===a.days,b);
  if(process.env.SQL_OUT) fs.writeFileSync(process.env.SQL_OUT,b.sql);
  cek('tanpa error halaman',!errs.length,errs);
  await browser.close(); srv.close(); process.exit(bad?1:0);
})();
