// Tes: YTD menambahkan hari setelah paket dari RPC ytd_delta (data Monitoring) tanpa unggah ulang.
const assert=require('assert');const http=require('http'),fs=require('fs'),path=require('path');let pw;try{pw=require('playwright')}catch(e){pw=require('/opt/npm-tools/node_modules/playwright')}
const root=path.resolve(__dirname,'../public');
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.setHeader('content-type',f.endsWith('.js')?'text/javascript':'text/html');r.end(d)})});
const days=['2025-11-29','2025-11-30','2026-11-29','2026-11-30'];
const main={v:1,store:'10005',years:[2025,2026],cut:'11-30',src:'Paket uji',made:'x',days,cats:['PLUMBING'],zona:['Z2'],brands:['A'],tb:['Non Private Brand'],st:['Retail Sales'],
 f:{d:[0,1,2,3],c:[0,0,0,0],b:[0,0,0,0],t:[0,0,0,0],s:[0,0,0,0],v:[100e6,100e6,120e6,120e6]},kpi:{d:days,tr:[10,10,10,10],inv:[5,5,5,5]},budget:{PLUMBING:Array(12).fill(3000e6)},phasing:{}};
const item={items:[['1','Item A','PLUMBING','A','Non Private Brand']],d:[0,2],i:[0,0],s:[1e6,2e6],q:[1,2]};
const delta={f:[['2025-12-01','PLUMBING','A','Non Private Brand','Stationary',50e6],['2026-12-01','PLUMBING','B','Private Brand','WhatsApp',70e6],['2026-12-02','PLUMBING','A','Non Private Brand','Stationary',80e6]],kpi:[['2026-12-01',20,9]],ph:{'2026-12-01':0.03}};
const ditem={it:[['2','Item B','PLUMBING','B']],r:[['2026-12-01','2',5e6,3],['2026-12-02','1',1e6,1]]};
const STUB=`(function(){const P=${JSON.stringify({main:JSON.stringify(main),item:JSON.stringify(item)})},R=${JSON.stringify({ytd_delta:delta,ytd_delta_item:ditem,ytd_delta_stamp:'s1'})};
 const user={id:'u1',email:'a@b.c'};
 function qb(table){const st={};const p=new Proxy(function(){},{get(_,k){
  if(k==='then')return(ok,ko)=>{let r;if(table==='user_roles')r={data:{role:'admin'},error:null};else if(table==='store_ytd_pack'){const kind=st.kind,t=P[kind];r=t?{data:st.cols.includes('data')?[{idx:0,data:t}]:[{idx:0,made:'x',updated_at:'t'}],error:null}:{data:[],error:null}}else r={data:st.single?null:[],error:null};return Promise.resolve(r).then(ok,ko)};
  if(k==='select')return c=>{st.cols=c||'';return p};
  if(k==='eq')return (a,b)=>{if(a==='kind')st.kind=b;return p};
  if(k==='maybeSingle'||k==='single')return()=>{st.single=1;return p};
  return()=>p;},apply(){return p}});return p}
 window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:{user,access_token:'x'}}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:async()=>({})},from:qb,rpc:async n=>({data:R[n]===undefined?null:R[n],error:null}),channel:()=>{const c={on:()=>c,subscribe:()=>c,track:async()=>{},unsubscribe(){},presenceState:()=>({})};return c},removeChannel(){}})};})();`;
(async()=>{await new Promise(r=>srv.listen(0,r));const b=await pw.chromium.launch(),pg=await b.newPage({viewport:{width:1300,height:2400}});const errs=[];
 pg.on('pageerror',e=>errs.push(e.message));
 await pg.route('**/*',rt=>{const u=rt.request().url();if(u.startsWith('http://127.0.0.1'))return rt.continue();if(/supabase/.test(u))return rt.fulfill({contentType:'text/javascript',body:STUB});if(/xlsx/.test(u))return rt.fulfill({contentType:'text/javascript',body:''});return rt.abort()});
 await pg.goto('http://127.0.0.1:'+srv.address().port+'/ytd.html');await pg.waitForTimeout(2500);
 const src=await pg.innerText('#t-src'),note=await pg.textContent('#src-note');await b.close();srv.close();
 assert.deepStrictEqual(errs,[]);assert(/Stationary\s+Rp 50,0 jt\s+Rp 80,0 jt/.test(src),src);assert(/WhatsApp\s+Rp 0\s+Rp 70,0 jt/.test(src),src);assert(/Total\s+Rp 250,0 jt\s+Rp 390,0 jt/.test(src),src);assert(/data setelah 30 Nov/.test(note),note);
 console.log('ytd delta ok')})().catch(e=>{console.error(e.message);process.exit(1)});
