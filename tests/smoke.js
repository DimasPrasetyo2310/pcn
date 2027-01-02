// Smoke test: memuat setiap halaman di Chromium dengan Supabase palsu (data kosong, peran admin) dan gagal bila ada error JS.
const http=require('http'),fs=require('fs'),path=require('path');
const req=n=>{try{return require(n)}catch(e){return require('/opt/npm-tools/node_modules/'+n)}};
let pw; try{pw=require('playwright')}catch(e){pw=require('playwright-core')}
const root=path.resolve(__dirname,'../public');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css'};
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]).replace(/^\/+$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');r.end(d)})});
const STUB=`(function(){
 const user={id:'u1',email:'test@example.com'};
 function qb(table){const st={table,count:null};
  const res=()=>({data:(st.single?null:[]),error:null,count:0});
  const p=new Proxy(function(){},{get(_,k){
    if(k==='then')return (ok,ko)=>Promise.resolve(st.single==='one'||st.single==='maybe'?(table==='user_roles'?{data:{role:'admin'},error:null}:{data:null,error:null}):res()).then(ok,ko);
    if(k==='maybeSingle')return ()=>{st.single='maybe';return p};
    if(k==='single')return ()=>{st.single='one';return p};
    return ()=>p;},apply(){return p}});
  return p;}
 window.supabase={createClient:()=>({
  auth:{getSession:async()=>({data:{session:{user,access_token:'x'}},error:null}),getUser:async()=>({data:{user},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:async()=>({}),signInWithPassword:async()=>({data:{},error:{message:'stub'}})},
  from:qb,rpc:async(n)=>({data:({sp_doc_list:{ok:true,rows:[]},is_doc_approver:true,doc_pending_count:2,doc_list:{ok:true,rows:[]},doc_usage:{ok:true,bytes:16384,count:0,last_month:'2611',last_month_docs:0,last_month_archived:true},app_role:'admin',
    doc_hist:{ok:true,rows:[{id:'h1',no:'SP/10005/2612/001',kind:'SP',status:'disetujui',sales_name:'MEISYA',sales_id:'S10005-0000000307',cust_name:'PT Riwayat',cust_hp:'0812999',total:4650000,n:1,created_at:'2026-12-26T03:00:00Z'}],yms:['2612']},
    doc_hist_get:{ok:true,doc:{id:'h1',no:'SP/10005/2612/001',kind:'SP',status:'disetujui',sales_name:'MEISYA',sales_id:'S10005-0000000307',cust:{type:'PT',company:'PT Riwayat',hp:'0812999'},items:[{no:'1',name:'Cat Tembok',qty:4,uom:'PAIL',price:1250000,disc:10}],meta:{delivery:150000},total:4650000,created_at:'2026-12-26T03:00:00Z'}},
    sp_doc_submit:{ok:true,id:'d1',no:'SP/10005/2612/009'},
    sp_doc_get:{ok:true,doc:{id:'d1',no:'SP/10005/2612/009',kind:'SP',status:'menunggu',sales_name:'MEISYA',sales_id:'S10005-0000000307',cust:{type:'PT',company:'PT WA'},items:[{name:'Cat',qty:1,price:1000,disc:0}],meta:{},total:1000}}})[n]??null,error:null}),
  channel:()=>{const c={on:()=>c,subscribe:()=>c,track:async()=>{},unsubscribe(){},presenceState:()=>({})};return c},removeChannel(){}})};
})();`;
(async()=>{
  await new Promise(r=>srv.listen(0,r)); const port=srv.address().port;
  const browser=await pw.chromium.launch(); let bad=0;
  for(const pg of ['index.html','login.html','dashboard.html','monitoring.html','salesperson.html','ytd.html','salesperson-app/index.html','salesperson-app/login.html','salesperson-app/dashboard.html','salesperson-app/salesperson.html','salesperson-app/salin-data.html']){
    const ctx=await browser.newContext({viewport:{width:1280,height:900}}), page=await ctx.newPage(), errs=[];
    page.on('pageerror',e=>errs.push('pageerror: '+e.message));
    page.on('console',m=>{ if(m.type()==='error'&&!/Failed to load resource|ERR_|net::/.test(m.text())) errs.push('console: '+m.text()); });
    await page.route('**/*',rt=>{const u=rt.request().url();
      if(u.startsWith('http://127.0.0.1')) return rt.continue();
      if(/supabase/.test(u)&&/\.js/.test(u)) return rt.fulfill({contentType:'text/javascript',body:STUB});
      if(/xlsx|html2canvas|exceljs/i.test(u)) return rt.fulfill({contentType:'text/javascript',body:'window.XLSX=window.XLSX||{utils:{},read(){throw new Error("stub")}};'});
      return rt.abort();});
    await page.goto('http://127.0.0.1:'+port+'/'+pg,{waitUntil:'load'}).catch(e=>errs.push('goto: '+e.message));
    await page.waitForTimeout(1500);
    if(pg==='monitoring.html'){ // simulasi budget: tombol admin harus tampil dan panelnya terbuka tanpa error
      if(await page.isHidden('#simBtn')) errs.push('tombol Simulasi budget tidak tampil untuk admin');
      else { await page.click('#simBtn'); await page.waitForTimeout(300); if(await page.isHidden('#simOv')) errs.push('panel simulasi tidak terbuka'); else if(!(await page.$('#simRows tr.tot'))) errs.push('baris total simulasi tidak ada'); }
    }
    if(pg==='monitoring.html'){ // tahun budget: dari nama sheet, lalu nama file; tidak boleh menebak tahun berjalan
      const r=await page.evaluate(()=>{XLSX.utils.sheet_to_json=sh=>sh;const rows=[['Category','Jan','Feb'],['TOOLS',100,200]];
        const y=(fn,sn)=>{try{return __parseSheet({name:fn},rows,sn).year}catch(e){return 'ERR:'+e.message}};
        const t=[['Category','TAHUN ','JAN','FEB'],['TOOLS',2027,100,200],['PAINT',2026,5,6],['total',null,105,206],['GRAND TOTAL',2026,105,206]];
        let tr; try{const o=__parseSheet({name:'budget-2025.xlsx'},t,'Budget Cat');tr=[o.year,o.rows.length,o.rows[0].year,o.rows[0].month,o.rows[0].budget,o.rows[2].year,o.rows[2].budget].join('|')}catch(e){tr='ERR:'+e.message}
        return [y('Template Breakdown Budget Year 2027 (1).xlsx','Budget Cat'),y('budget.xlsx','Budget 2026'),y('budget.xlsx','Budget Cat'),tr]});
      const gone=await page.evaluate(()=>{const bm=new Map([['2027|1|PAINT AND SUNDRIES',5],['2027|1|MISCELLANEOUS',5],['2027|2|MISCELLANEOUS',5],['2026|1|KITCHEN',5]]);
        const f=[{year:2027,month:1,category:'PAINT AND SUNDRIES',budget:5}];return JSON.stringify([__budGone(bm,f,2027),__budGone(bm,f.concat({year:2027,month:1,category:'MISCELLANEOUS',budget:1}),2027)])});
      if(gone!=='[["MISCELLANEOUS"],[]]') errs.push('kategori budget lama yang harus dihapus salah: '+gone);
      if(r[3]!=='2026, 2027|4|2027|1|100|2026|5') errs.push('budget dengan kolom TAHUN salah dibaca: '+r[3]);
      const pb=await page.evaluate(()=>{const t=[['BUDGET PRIVATE BRAND '],['Item Category','ZONASI','cont% 2027','JAN','FEB'],['TOOLS','ZONA 5 ',0.05,143111580,134248032],['PAINT AND SUNDRIES','ZONA 5',0.03,66810720,0],[' TOTAL',null,1,1,1]];
        const x=[['Salesperson ID','Nama','Zona','Target PB'],['S10005-0000000546','ABY HEATSAFE','ZONA 2','YA'],['S10005-0000000577','GATOT','ZONA 5','TIDAK']];
        try{const a=__parseSheet({name:'TARGET_PRIVATE_BRAND_27.xlsx'},t,'Sheet1'),b=__parseSheet({name:'TARGET_PRIVATE_BRAND_27.xlsx'},x,'EXCLUSIVE');
          return [a.kind,a.year,a.rows.length,a.rows[0].ym,a.rows[0].zona,a.rows[0].target,b.kind,b.rows.map(r=>r.follow).join(',')].join('|')}catch(e){return 'ERR:'+e.message}});
      if(pb!=='pbtarget|2027|4|2027-01|ZONA 5|143111580|pbexcl|true,false') errs.push('file target private brand salah dibaca: '+pb);
      if(r[0]!==2027) errs.push('tahun budget dari nama file salah: '+r[0]);
      const cf=await page.evaluate(()=>{const ws={'!ref':'A1:F1',A1:{t:'s',v:'02/01/26 12:00 AM'},B1:{t:'s',v:'571736'},C1:{t:'s',v:'515077.48'},D1:{t:'s',v:'515.077,48'},E1:{t:'s',v:'TOOLS'},F1:{t:'s',v:'S10005-0000000192'}};
        __csvFix({Sheets:{S:ws}});return ['A1','B1','C1','D1','E1','F1'].map(k=>ws[k].v)});
      if(JSON.stringify(cf)!==JSON.stringify(['02/01/26 12:00 AM',571736,515077.48,515077.48,'TOOLS','S10005-0000000192'])) errs.push('CSV: angka/tanggal salah dibaca '+JSON.stringify(cf));
      const acc=await page.getAttribute('#file','accept'); if(!/\.ods/.test(acc||'')||!/\.xlsb/.test(acc||'')||!/\.csv/.test(acc||'')) errs.push('upload belum menerima ods/xlsb/csv: '+acc);
      if(r[1]!==2026) errs.push('tahun budget dari nama sheet salah: '+r[1]);
      if(!/^ERR:tahun budget tidak terbaca/.test(String(r[2]))) errs.push('budget tanpa tahun harus ditolak: '+r[2]);
    }
    if(pg==='monitoring.html'||pg==='dashboard.html'){ // menu approval dokumen untuk penyetuju
      await page.waitForTimeout(300); const t=await page.textContent('.dap-btn').catch(()=>null);
      if(!t||!/Approval dokumen\s*2/.test(t)) errs.push('tombol Approval dokumen (2) tidak tampil');
      if(await page.$('#sidenav')){ await page.waitForTimeout(1700);
        const sn=await page.evaluate(()=>{const g=document.querySelector('#sn-adm');if(!g)return null;const bs=[...g.querySelectorAll('[data-btn]')].map(b=>b.dataset.btn);const d=g.querySelector('[data-btn="dap-btn"]');return {bs,txt:d&&d.textContent,fab:getComputedStyle(document.getElementById('dap-btn')).display}});
        if(!sn||!sn.txt||!/Approval dokumen\s*2/.test(sn.txt)) errs.push('menu Approval dokumen tidak ada di sidebar: '+JSON.stringify(sn));
        else { const i=sn.bs.indexOf('dap-btn'),j=Math.max(sn.bs.indexOf('pin-sl'),sn.bs.indexOf('aa-pin')); if(j>=0&&i!==j+1) errs.push('Approval dokumen tidak tepat di bawah PIN link salesperson: '+sn.bs.join(',')); if(sn.fab!=='none') errs.push('tombol mengambang masih tampil padahal ada sidebar'); } }
      else { await page.$eval('.dap-btn',b=>b.click()); await page.waitForTimeout(400); const x=await page.textContent('#dap-ov').catch(()=>''); if(!/Tidak ada dokumen/.test(x||'')) errs.push('daftar approval tidak terbuka');
        const rb=await page.$('[data-t="riwayat"]'); if(!rb) errs.push('tab Riwayat (admin) tidak ada'); else {
          await rb.click(); await page.waitForTimeout(300); const t=await page.textContent('#dap-list').catch(()=>'');
          if(!/PT Riwayat/.test(t)||!/0812999/.test(t)||!/MEISYA/.test(t)||!/4\.650\.000/.test(t)) errs.push('tabel riwayat tidak lengkap: '+t.slice(0,120));
          await page.$eval('#dap-list tr[data-id]',r=>r.click()); await page.waitForTimeout(300); const pp=await page.textContent('#dap-hpop').catch(()=>'');
          if(!/Cat Tembok/.test(pp)||!/Delivery charge/.test(pp)) errs.push('pop up detail riwayat tidak lengkap');
          await page.$eval('#dap-hx',b=>b.click()); if(await page.$('#dap-hpop')) errs.push('pop up riwayat tidak tertutup'); }
        await page.$eval('#dap-x',b=>b.click()); }
    }
    if(pg==='salesperson.html'){ // menu Penawaran & Proforma: kartu muncul setelah sesi, popup terbuka, daftar kosong
      { // kartu Target Private Brand: hanya bila server mengirim pbt; pencapaian = penjualan PB di kategori zona; insentif hanya di atas 100%
        const r=await page.evaluate(()=>{const byD={'2027-01-02':{pbc:{'BATHROOM':60000000,'TOOLS':999}},'2027-01-03':{pbc:{'PLUMBING':45000000}}};
          const R=x=>{__pbtRender({pbt:x},byD,'2027-01-03','2027-01');const c=document.getElementById('pbt-card');return [c.hidden,document.getElementById('pbt-a').textContent,document.getElementById('pbt-i').textContent,document.getElementById('pbt-p').textContent]};
          const t={pm:95675000,pd:3827000,days:25,target:94727725,cats:['BATHROOM','PLUMBING'],rate:0.005};
          return [R(null),R({'2027-01':t}),R({'2027-01':Object.assign({},t,{target:120000000})})]});
        if(!r[0][0]) errs.push('kartu target PB tampil untuk sales non-PB');
        if(r[1][0]||!/105\.000\.000/.test(r[1][1])||!/525\.000/.test(r[1][2])) errs.push('kartu target PB (>100%) salah: '+JSON.stringify(r[1]));
        if(!/^Rp 0$/.test(r[2][2])||!/87,5%/.test(r[2][3])) errs.push('kartu target PB (<100%) salah: '+JSON.stringify(r[2]));
      }
      await page.evaluate(()=>window.dispatchEvent(new CustomEvent('sp:render',{detail:{key:'k',code:'c',id:'S10005-0000000001',name:'Tes'}})));
      if(!(await page.$('#doc-open'))) errs.push('tombol Penawaran & Proforma tidak ada');
      else { await page.$eval('#doc-open',b=>b.click()); await page.waitForTimeout(400);
        const t=await page.textContent('#doc-ovl').catch(()=>''); if(!/Belum ada dokumen/.test(t||'')) errs.push('popup dokumen tidak menampilkan daftar kosong');
        await page.waitForTimeout(400); if(!(await page.$('.spt-tip'))) errs.push('panduan daftar tidak muncul otomatis');
        else await page.$eval('.spt-tip .skip',b=>b.click());
        await page.$eval('#doc-newsp',b=>b.click()); await page.waitForTimeout(500); if(!(await page.$('#doc-items .doc-it'))) errs.push('formulir penawaran tidak tampil');
        let n=0; while(n<30&&await page.$('.spt-tip')){ const h=await page.textContent('.spt-tip h4'); if(n===0&&!/Jenis pelanggan/.test(h)) errs.push('langkah panduan pertama salah: '+h); if(process.env.SHOT&&(n===3||n===4)) await page.waitForTimeout(600), await page.screenshot({path:process.env.SHOT+n+'.png'}); await page.$eval('.spt-tip .go',b=>b.click()); n++; await page.waitForTimeout(40); }
        if(n!==16) errs.push('panduan formulir '+n+' langkah, harusnya 16');
        if(!(await page.evaluate(()=>localStorage.getItem('spdoc_tour_form')==='1'))) errs.push('panduan tidak tersimpan sebagai sudah dilihat');
        await page.$eval('#doc-help2',b=>b.click()); await page.waitForTimeout(100); if(!(await page.$('.spt-tip'))) errs.push('tombol Panduan tidak membuka panduan'); else await page.$eval('.spt-tip .skip',b=>b.click());
        { // draf tertinggal: tidak boleh membuat dokumen baru sebelum draf diselesaikan/dihapus
          await page.evaluate(()=>localStorage.setItem('spdoc_draft_S10005-0000000001',JSON.stringify({kind:'SP',cust:{type:'PT',company:'PT Draf'},meta:{},items:[{name:'Cat',qty:1}]})));
          await page.$eval('#doc-back',b=>b.click()); await page.waitForTimeout(300);
          if(await page.$('#doc-drbox')) errs.push('kotak draf tidak boleh tampil sebelum tombol ditekan');
          const tip=await page.$('.spt-tip'); if(tip) await page.$eval('.spt-tip .skip',b=>b.click());
          await page.$eval('#doc-newsp',b=>b.click()); await page.waitForTimeout(150);
          if(await page.$('#doc-items')) errs.push('dokumen baru bisa dibuat padahal ada draf');
          if(!/PT Draf/.test(await page.textContent('.doc-pop').catch(()=>''))) errs.push('pop up draf tidak muncul');
          { const st=await page.$eval('#doc-drbox',e=>getComputedStyle(e).transform); if(st!=='none') errs.push('pop up draf tampil miring: '+st); }
          await page.$eval('#doc-drx',b=>b.click()); if(await page.$('.doc-pop')) errs.push('Batal tidak menutup pop up');
          await page.$eval('#doc-newsp',b=>b.click()); await page.waitForTimeout(100);
          await page.$eval('#doc-drdel',b=>b.click()); if(!(await page.$('.doc-pop'))) errs.push('draf terhapus tanpa konfirmasi');
          await page.$eval('#doc-drdel',b=>b.click()); await page.waitForTimeout(300);
          if(await page.$('.doc-pop')||!(await page.$('#doc-items'))) errs.push('setelah hapus draf, formulir baru tidak terbuka');
          if(await page.evaluate(()=>localStorage.getItem('spdoc_draft_S10005-0000000001')&&JSON.parse(localStorage.getItem('spdoc_draft_S10005-0000000001')).cust.company==='PT Draf')) errs.push('draf lama tidak terhapus');
          // ajukan: muncul tombol notif WA ke nomor admin
          await page.fill('[data-c="company"],[data-c="name"]','PT WA').catch(()=>{}); await page.fill('.doc-it [data-f="name"]','Cat'); await page.fill('.doc-it [data-f="price"]','1000');
          await page.$eval('#doc-submit',b=>b.click()); await page.waitForTimeout(500);
          const wa=await page.getAttribute('.doc-wa','href').catch(()=>null);
          if(!wa||!/^https:\/\/wa\.me\/6285945301060\?text=/.test(wa)||!/SP%2F10005%2F2612%2F009/.test(wa)) errs.push('tombol notif WA tidak benar: '+wa+' | '+(await page.textContent('#doc-msg').catch(()=>'')));
        }
        { const o=await page.evaluate(()=>{const c=document.getElementById('doc-card'),s=document.querySelector('#view .stats');return !!(c&&s&&(c.compareDocumentPosition(s)&Node.DOCUMENT_POSITION_FOLLOWING))}); if(!o) errs.push('kartu surat penawaran tidak di atas achievement'); }
        // cetak dokumen: hanya dokumen yang terlihat saat mode cetak
        await page.evaluate(()=>{document.body.classList.add('doc-printing');const w=document.createElement('div');w.className='doc-print';w.innerHTML='<div class="docpage">x</div>';document.body.appendChild(w)});
        await page.emulateMedia({media:'print'}); const v=await page.evaluate(()=>getComputedStyle(document.querySelector('.doc-print .docpage')).visibility); await page.emulateMedia({media:'screen'});
        if(v!=='visible') errs.push('dokumen tidak terlihat saat dicetak'); await page.evaluate(()=>{document.body.classList.remove('doc-printing');document.querySelector('.doc-print').remove()}); }
    }
    if(pg==='login.html'){ // tombol Ganti password: login.html?ganti=... harus menampilkan form ganti password
      await page.goto('http://127.0.0.1:'+port+'/login.html?ganti=monitoring.html'); await page.waitForTimeout(800);
      if(await page.isHidden('#pw-form')) errs.push('form Ganti password tidak muncul dari tombol Ganti password');
    }
    const t=await page.evaluate(()=>document.body.innerText.length);
    if(t<20) errs.push('halaman kosong');
    console.log((errs.length?'GAGAL ':'OK    ')+pg); errs.forEach(e=>console.log('   - '+e)); if(errs.length) bad++;
    await ctx.close();
  }
  await browser.close(); srv.close(); process.exit(bad?1:0);
})();
