// Pergantian bulan: histori yang sudah dihapus tidak tampil, dan MTD hanya menghitung bulan berjalan.
// Diuji di halaman salesperson dan di link tim (dashboard.html?t=...).
const http=require('http'),fs=require('fs'),path=require('path');
const req=n=>{try{return require(n)}catch(e){return require('/opt/npm-tools/node_modules/'+n)}};
let pw; try{pw=require('playwright')}catch(e){pw=require('playwright-core')}
const root=path.resolve(__dirname,'../public');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css'};
const srv=http.createServer((q,r)=>{const f=path.join(root,q.url.split('?')[0]);fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');r.end(d)})});
const dates=['2026-11-30','2026-12-01','2026-12-02'];
// Supabase palsu: sp_view_data mengembalikan jadwal Nov+Des dan hari penjualan sesuai kasus
const stub=(sales,c=['P','P','P'],dts=dates)=>{const view={ok:true,found:true,p:{id:'S1',name:'A',c,tpd:1000,tpm:30000},dates:dts,sales:sales.map(d=>({d,s:5,r:1})),last:sales[sales.length-1]||null,appr:[],zcats:[]};
  return 'window.APP_CONFIG={SUPABASE_URL:"https://x.test",SUPABASE_PUBLISHABLE_KEY:"k"};localStorage.setItem("sp_tok_abc","t");window.supabase={createClient:()=>({rpc:async n=>({data:n==="sp_view_data"?'+JSON.stringify(view)+':null,error:null})})};';};
(async()=>{
  await new Promise(r=>srv.listen(0,r)); const browser=await pw.chromium.launch(); let bad=0;
  for(const [nama,sales,harap] of [
    ['November sudah dihapus',['2026-12-01'],[]],
    ['data November masih ada',['2026-11-30','2026-12-01'],['2026-11','2026-12']],
    ['belum ada data sama sekali',[],['2026-11','2026-12']]]){
    const ctx=await browser.newContext(), page=await ctx.newPage(), errs=[];
    page.on('pageerror',e=>errs.push(e.message));
    await page.route('**/*',rt=>{const u=rt.request().url();
      if(/config\.js/.test(u)) return rt.fulfill({contentType:'text/javascript',body:stub(sales)});
      return u.startsWith('http://127.0.0.1')?rt.continue():rt.abort();});
    await page.goto('http://127.0.0.1:'+srv.address().port+'/salesperson.html?k=abc');
    await page.waitForSelector('#view',{state:'visible',timeout:5000}).catch(()=>errs.push('halaman data tidak tampil'));
    const got=await page.$eval('#t-mon',t=>t.hidden?[]:[...t.querySelectorAll('button')].map(b=>b.dataset.m));
    const ok=!errs.length&&JSON.stringify(got)===JSON.stringify(harap); if(!ok) bad++;
    console.log((ok?'OK    ':'GAGAL ')+nama+' '+JSON.stringify(got)); errs.forEach(e=>console.log('   - '+e));
    await ctx.close();
  }
  { // 1 Januari toko tutup: kode OFF tidak diberi budget, MTD 2 Januari = 1 hari
    const ctx=await browser.newContext(), page=await ctx.newPage(), errs=[]; page.on('pageerror',e=>errs.push(e.message));
    await page.route('**/*',rt=>{const u=rt.request().url();
      if(/config\.js/.test(u)) return rt.fulfill({contentType:'text/javascript',body:stub(['2027-01-02'],['OFF','P','OFF'],['2027-01-01','2027-01-02','2027-01-03'])});
      return u.startsWith('http://127.0.0.1')?rt.continue():rt.abort();});
    await page.goto('http://127.0.0.1:'+srv.address().port+'/salesperson.html?k=abc');
    await page.waitForSelector('#view',{state:'visible',timeout:5000}).catch(()=>errs.push('halaman data tidak tampil'));
    const got=await page.evaluate(()=>[document.querySelector('#t-body tr.tot').children[2].textContent,(document.getElementById('t-sub').textContent.match(/penuh: Rp ([\d.]+)/)||[])[1]]);
    const ok=!errs.length&&JSON.stringify(got)==='["1.000","2.000"]'; if(!ok) bad++;
    console.log((ok?'OK    ':'GAGAL ')+'1 Januari tidak dihitung '+JSON.stringify(got)); errs.forEach(e=>console.log('   - '+e)); await ctx.close();
  }
  // Link tim: jadwal Nov+Des, target 1.000 per hari, penjualan 1 Des = 1.000 (MTD Desember harus 100%)
  const sched={basis:'sched1',dates:['2026-11-29','2026-11-30','2026-12-01','2026-12-02'],people:[{id:'S1',name:'A',zona:'Z',cat:'X',brand:'Y',c:['P','P','P','P'],tpd:1000}]};
  const day=(d,s)=>({sale_date:d,doc:{basis:'excl2',meta:{total:s,receipts:1,lines:1,unSales:0,unLines:0,unReceipts:0},hours:[],people:[{id:'S1',name:'A',sales:s,receipts:1,cats:{X:s},it:[['X','Y','ITEM-'+d,'barang',1,s]]}]}});
  const schedJan={...sched,dates:['2027-01-01','2027-01-02','2027-01-03'],people:[{...sched.people[0],c:['OFF','P','P']}]};
  for(const [nama,days,harap,sc] of [
    ['link tim, November sudah dihapus',[day('2026-12-01',1000)],{mtd:['100%','Actual Rp 1.000 dari budget Rp 1.000'],penuh:'Target satu bulan penuh: Rp 2.000',baris:2,item:['ITEM-2026-12-01']}],
    ['link tim, data November masih ada',[day('2026-11-30',500),day('2026-12-01',1000)],{mtd:['100%','Actual Rp 1.000 dari budget Rp 1.000'],penuh:'Target satu bulan penuh: Rp 2.000',baris:4,item:['ITEM-2026-12-01']}],
    ['link tim, 1 Januari tidak dihitung',[day('2027-01-02',1000)],{mtd:['100%','Actual Rp 1.000 dari budget Rp 1.000'],penuh:'Target satu bulan penuh: Rp 2.000',baris:3,item:['ITEM-2027-01-02']},schedJan]]){
    const ctx=await browser.newContext(), page=await ctx.newPage(), errs=[];
    page.on('pageerror',e=>errs.push(e.message));
    const stubT='window.APP_CONFIG={SUPABASE_URL:"https://x.test",SUPABASE_PUBLISHABLE_KEY:"k"};const q=new Proxy(function(){},{get:(_,k)=>k==="then"?ok=>ok({data:[],error:null}):()=>q,apply:()=>q});window.supabase={createClient:()=>({from:()=>q,channel:()=>q,auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>({})},rpc:async n=>({data:n==="tim_view_data"?'+JSON.stringify({days,sched:sc||sched})+':null,error:null})})};';
    await page.route('**/*',rt=>{const u=rt.request().url();
      if(/config\.js/.test(u)) return rt.fulfill({contentType:'text/javascript',body:stubT});
      if(/xlsx/.test(u)) return rt.fulfill({contentType:'text/javascript',body:'window.XLSX={};'});
      return u.startsWith('http://127.0.0.1')?rt.continue():rt.abort();});
    await page.goto('http://127.0.0.1:'+srv.address().port+'/dashboard.html?t=abc');
    await page.waitForSelector('#sp-card .spv',{timeout:5000}).catch(()=>errs.push('kartu salesperson tidak tampil'));
    const got=errs.length?{}:await page.evaluate(()=>{const q=s=>document.querySelector('#sp-card '+s), m=document.querySelectorAll('#sp-card .sps>div')[1];
      return {mtd:[m.querySelector('.bg').textContent,m.querySelectorAll('.note')[1].textContent],penuh:[...document.querySelectorAll('#sp-card .spv>.note')].map(x=>x.textContent).find(t=>/Target satu bulan/.test(t)),
        baris:q('.spw tbody').querySelectorAll('tr:not(.tt)').length,item:(m.querySelector('.bg').click(),(document.getElementById('kpop-body').textContent.match(/ITEM-\d{4}-\d\d-\d\d/g)||[]))};});
    const ok=!errs.length&&JSON.stringify(got)===JSON.stringify(harap); if(!ok) bad++;
    console.log((ok?'OK    ':'GAGAL ')+nama+' '+JSON.stringify(got)); errs.forEach(e=>console.log('   - '+e));
    await ctx.close();
  }
  await browser.close(); srv.close(); process.exit(bad?1:0);
})();
