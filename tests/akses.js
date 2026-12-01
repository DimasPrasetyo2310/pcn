// Akses halaman YTD: hanya admin, Store Manager, dan Asst Manager (daftar sp_appr_managers).
// Akun lain tidak melihat menu YTD dan tidak mengunduh datanya.
const http=require('http'),fs=require('fs'),path=require('path');
const req=n=>{try{return require(n)}catch(e){return require('/opt/npm-tools/node_modules/'+n)}};
let pw; try{pw=require('playwright')}catch(e){pw=require('playwright-core')}
const root=path.resolve(__dirname,'../public');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css'};
const srv=http.createServer((q,r)=>{const f=path.join(root,q.url.split('?')[0]);fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');r.end(d)})});
// Supabase palsu: mencatat tabel yang dibaca di window.__baca
const stub=(role,email)=>`window.__baca=[];(function(){
 const user={id:'u1',email:${JSON.stringify(email)}}, session=${role?'{user,access_token:"x"}':'null'};
 const isi={user_roles:{role:${JSON.stringify(role)}},sp_appr_managers:[{email:'Manager@toko.test',jabatan:'Asst Manager'}]};
 function qb(t){window.__baca.push(t);let one=false;const p=new Proxy(function(){},{get(_,k){
   if(k==='then')return ok=>ok({data:t in isi?isi[t]:(one?null:[]),error:null});
   if(k==='maybeSingle'||k==='single')return ()=>{one=true;return p};
   return ()=>p}});return p}
 const c={on:()=>c,subscribe:()=>c,track:async()=>{},unsubscribe(){},presenceState:()=>({})};
 window.supabase={createClient:()=>({from:qb,rpc:async()=>({data:null,error:null}),channel:()=>c,removeChannel(){},
  auth:{getSession:async()=>({data:{session},error:null}),getUser:async()=>({data:{user},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:async()=>({})}})};
})();`;
(async()=>{
  await new Promise(r=>srv.listen(0,r)); const browser=await pw.chromium.launch(); let bad=0;
  const buka=async(pg,role,email)=>{ const ctx=await browser.newContext({viewport:{width:1280,height:900}}), page=await ctx.newPage(), errs=[];
    page.on('pageerror',e=>errs.push(e.message));
    await page.route('**/*',rt=>{const u=rt.request().url();
      if(/config\.js/.test(u)) return rt.fulfill({contentType:'text/javascript',body:'window.APP_CONFIG={SUPABASE_URL:"https://x.test",SUPABASE_PUBLISHABLE_KEY:"k"};'});
      if(u.startsWith('http://127.0.0.1')) return rt.continue();
      if(/supabase.*\.js/.test(u)) return rt.fulfill({contentType:'text/javascript',body:stub(role,email)});
      if(/xlsx/.test(u)) return rt.fulfill({contentType:'text/javascript',body:'window.XLSX={};'});
      return rt.abort();});
    await page.goto('http://127.0.0.1:'+srv.address().port+'/'+pg); await page.waitForTimeout(1500); return {ctx,page,errs}; };
  const cek=(nama,got,harap)=>{const ok=JSON.stringify(got)===JSON.stringify(harap); if(!ok) bad++; console.log((ok?'OK    ':'GAGAL ')+nama+(ok?'':' '+JSON.stringify(got)));};
  for(const [siapa,role,email,boleh] of [['admin','admin','a@toko.test',true],['manager','editor','manager@toko.test',true],['team leader','editor','tl@toko.test',false],['belum masuk',null,'',false]]){
    if(role){
      let t=await buka('ytd.html',role,email);
      cek(siapa+': data YTD diunduh = '+boleh, await t.page.evaluate(()=>window.__baca.includes('store_ytd_pack')), boleh);
      if(!boleh) cek(siapa+': pesan penolakan tampil', /hanya untuk Store Manager/.test(await t.page.textContent('#boot-msg')), true);
      await t.ctx.close();
      for(const pg of ['dashboard.html','monitoring.html']){ t=await buka(pg,role,email);
        cek(siapa+': menu YTD di '+pg+' tampil = '+boleh, await t.page.$eval('.sidenav a[href="ytd.html"]',a=>getComputedStyle(a).display!=='none'), boleh); await t.ctx.close(); }
    }
    const t=await buka('index.html',role,email);
    cek(siapa+': kartu YTD di Beranda tampil = '+boleh, await t.page.$eval('a.item[href="ytd.html"]',a=>getComputedStyle(a).display!=='none'), boleh);
    cek(siapa+': Beranda tanpa error', t.errs, []); await t.ctx.close();
  }
  await browser.close(); srv.close(); process.exit(bad?1:0);
})();
