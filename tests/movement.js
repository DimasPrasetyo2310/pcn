// Order Movement di halaman salesperson diambil paling sering tiap 10 menit; tombol muat ulang mengambil saat itu juga.
const http=require('http'),fs=require('fs'),path=require('path');
const req=n=>{try{return require(n)}catch(e){return require('/opt/npm-tools/node_modules/'+n)}};
let pw; try{pw=require('playwright')}catch(e){pw=require('playwright-core')}
const root=path.resolve(__dirname,'../public');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css'};
const srv=http.createServer((q,r)=>{const f=path.join(root,q.url.split('?')[0]);fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');r.end(d)})});
const view={ok:true,found:true,p:{id:'S1',name:'A',c:['P'],tpd:1000},dates:['2026-12-01'],sales:[{d:'2026-12-01',s:5,r:1}],last:'2026-12-01',appr:[],zcats:[]};
const stub='window.APP_CONFIG={SUPABASE_URL:"https://x.test",SUPABASE_PUBLISHABLE_KEY:"k"};localStorage.setItem("sp_tok_abc","t");window.__n={};window.supabase={createClient:()=>({rpc:async f=>{__n[f]=(__n[f]||0)+1;return {data:f==="sp_view_data"?'+JSON.stringify(view)+':f==="sp_mv_view"?{ok:true,days:[]}:null,error:null}}})};';
(async()=>{
  await new Promise(r=>srv.listen(0,r)); const browser=await pw.chromium.launch(), page=await browser.newPage(); let bad=0;
  await page.route('**/*',rt=>{const u=rt.request().url();
    if(/config\.js/.test(u)) return rt.fulfill({contentType:'text/javascript',body:stub});
    return u.startsWith('http://127.0.0.1')?rt.continue():rt.abort();});
  await page.clock.install();
  await page.goto('http://127.0.0.1:'+srv.address().port+'/salesperson.html?k=abc');
  await page.waitForSelector('#view',{state:'visible'});
  const cek=async(nama,harap)=>{const n=await page.evaluate(()=>__n.sp_mv_view||0); const ok=n===harap; if(!ok) bad++; console.log((ok?'OK    ':'GAGAL ')+nama+(ok?'':' -> '+n));};
  const maju=async menit=>{ for(let i=0;i<menit*2;i++) await page.clock.runFor(30000); };
  await cek('saat dibuka: 1 kali',1);
  await maju(9); await cek('setelah 9 menit: tetap 1 kali',1);
  await maju(3); await cek('setelah 12 menit: 2 kali',2);
  await page.click('#reload'); await page.clock.runFor(1000); await cek('tombol muat ulang: langsung diambil',3);
  await browser.close(); srv.close(); process.exit(bad?1:0);
})();
