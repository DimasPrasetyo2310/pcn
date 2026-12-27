// Monitoring Penjualan YTD, MITRA10 Percetakan Negara (10005).
// Data harian dibaca dari tabel store_ytd_pack (kind 'main' dan 'item', JSON dipotong per idx), diunggah admin/editor lewat tombol "Unggah data YTD".
(function(){
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const STORE='10005';
const MON=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const MONL=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const dec=(n,d)=>Math.abs(n).toFixed(d).replace('.',',');
const fu=n=>Math.round(n).toLocaleString('id-ID');
const rp=n=>{if(n==null||!isFinite(n))return '—';const s=n<0?'−':'';const a=Math.abs(n);
  return s+(a>=1e12?'Rp '+dec(a/1e12,2)+' T':a>=1e9?'Rp '+dec(a/1e9,2)+' M':a>=1e6?'Rp '+dec(a/1e6,1)+' jt':'Rp '+fu(a))};
const bsz=n=>n==null||!isFinite(n)?'—':'Rp '+dec(n/1e6,2)+' jt';
const pct=n=>n==null||!isFinite(n)?'—':(n<0?'−':'')+dec(n,1)+'%';
const gr=(a,b)=>a?(b/a-1)*100:null;
const sg=(v,u)=>v==null||!isFinite(v)?'—':(v>0?'+':v<0?'−':'')+dec(v,1)+(u||'%');
const gc=v=>v==null||!isFinite(v)?'':v>=0?'up':'dn';
const ac=v=>v==null||!isFinite(v)?'':v>=100?'up':v>=95?'wr':'dn';
const gpill=(v,u)=>v==null||!isFinite(v)?'<span class="pill up">Baru</span>':'<span class="pill '+gc(v)+'">'+sg(v,u)+'</span>';
const apill=v=>v==null||!isFinite(v)?'<span class="hint" style="margin:0">Belum ada budget</span>':'<span class="pill '+ac(v)+'">'+pct(v)+'</span>';
const title=s=>String(s).toLowerCase().replace(/(^|[\s&(\/-])\S/g,c=>c.toUpperCase());
const fdate=iso=>(+iso.slice(8,10))+' '+MON[+iso.slice(5,7)-1];

/* ---------------- data ---------------- */
let M=null, IT=null, itemsLoading=null;
let YC=2026, YL=2025;
let dayY, dayM, dayMD, rowY, itemRowY;
let ZONES=[], zoneOfCat=[];
const F={from:'01-01',to:'12-31'};

function prep(){
  YL=M.years[0]; YC=M.years[1];
  const n=M.days.length;
  dayY=new Int8Array(n); dayM=new Int8Array(n); dayMD=new Array(n);
  M.days.forEach((d,i)=>{dayY[i]=(+d.slice(0,4)===YC)?1:0; dayM[i]=+d.slice(5,7); dayMD[i]=d.slice(5)});
  zoneOfCat=M.zona.slice(); ZONES=[...new Set(zoneOfCat)].sort();
  ['d','c','b','t','s'].forEach(k=>{M.f[k]=Int32Array.from(M.f[k])});
  M.f.v=Float64Array.from(M.f.v);
  rowY=new Int8Array(M.f.d.length);
}
function inR(md){return md>=F.from&&md<=F.to}
function applyRange(){
  const D=M.f.d;for(let i=0;i<D.length;i++){const d=D[i];rowY[i]=inR(dayMD[d])?dayY[d]:-1}
  if(IT) applyItemRange();
}
function applyItemRange(){const D=IT.d;if(!itemRowY||itemRowY.length!==D.length)itemRowY=new Int8Array(D.length);for(let i=0;i<D.length;i++){const d=D[i];itemRowY[i]=inR(dayMD[d])?dayY[d]:-1}}

// Jumlah sales per kunci: key(f,i) -> [tahun lalu, tahun berjalan]
function sumBy(key,pred){
  const out=new Map(), f=M.f;
  for(let i=0;i<rowY.length;i++){const y=rowY[i];if(y<0)continue;if(pred&&!pred(f,i))continue;const k=key(f,i);let a=out.get(k);if(!a){a=[0,0];out.set(k,a)}a[y]+=f.v[i]}
  return out;
}
function total(pred){const a=[0,0],f=M.f;for(let i=0;i<rowY.length;i++){const y=rowY[i];if(y<0)continue;if(pred&&!pred(f,i))continue;a[y]+=f.v[i]}return a}
// Budget per kategori dan per bulan pada rentang filter (tahun berjalan, sampai tanggal data terakhir)
function budgetBy(catPred){
  const byCat=new Float64Array(M.cats.length), byMon=new Float64Array(13);
  const y=YC; let t=Date.UTC(y,+F.from.slice(0,2)-1,+F.from.slice(3));
  const end=Math.min(Date.UTC(y,+F.to.slice(0,2)-1,+F.to.slice(3)),Date.UTC(y,+M.cut.slice(0,2)-1,+M.cut.slice(3)));
  for(;t<=end;t+=864e5){
    const d=new Date(t),iso=d.toISOString().slice(0,10), m=d.getUTCMonth()+1, dim=new Date(Date.UTC(y,m,0)).getUTCDate();
    const fac=M.phasing&&M.phasing[iso]!=null?+M.phasing[iso]:1/dim;
    for(let ci=0;ci<M.cats.length;ci++){if(catPred&&!catPred(ci))continue;const b=M.budget[M.cats[ci]];if(!b)continue;const v=b[m-1]*fac;byCat[ci]+=v;byMon[m]+=v}
  }
  let tot=0;for(let i=0;i<byCat.length;i++)tot+=byCat[i];
  return {byCat,byMon,total:tot};
}
function kpiSum(){
  const o={inv:[0,0],tr:[0,0],invM:{},trM:{}};const K=M.kpi;
  for(let i=0;i<K.d.length;i++){const d=K.d[i];if(!inR(d.slice(5)))continue;const y=(+d.slice(0,4)===YC)?1:0;const m=+d.slice(5,7);
    o.inv[y]+=K.inv[i];o.tr[y]+=K.tr[i];(o.invM[m]=o.invM[m]||[0,0])[y]+=K.inv[i];(o.trM[m]=o.trM[m]||[0,0])[y]+=K.tr[i]}
  return o;
}
// Detail item dimuat saat pertama dibutuhkan (popup brand -> item, slide item)
async function loadItems(){
  if(IT) return IT;
  if(!itemsLoading) itemsLoading=(async()=>{const t=await readPack('item');if(!t)throw new Error('Detail item belum diunggah.');const o=JSON.parse(t);o.d=Int32Array.from(o.d);o.i=Int32Array.from(o.i);o.s=Float64Array.from(o.s);o.q=Float64Array.from(o.q);IT=o;applyItemRange();return IT})().catch(e=>{itemsLoading=null;throw e});
  return itemsLoading;
}
// item -> [sales LY, sales TY, qty LY, qty TY]; it = [no, nama, kategori, brand, tipe brand]
function itemSum(pred){
  const out=new Map();
  for(let r=0;r<IT.d.length;r++){const y=itemRowY[r];if(y<0)continue;const ii=IT.i[r];const it=IT.items[ii];if(pred&&!pred(it))continue;let a=out.get(ii);if(!a){a=[0,0,0,0];out.set(ii,a)}a[y]+=IT.s[r];a[2+y]+=IT.q[r]}
  return out;
}

/* ---------------- Supabase ---------------- */
const CFG=window.APP_CONFIG||{};
const SB=(window.supabase&&CFG.SUPABASE_URL&&CFG.SUPABASE_PUBLISHABLE_KEY&&!/YOUR-/.test(CFG.SUPABASE_URL))?window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_PUBLISHABLE_KEY):null;
let CAN_WRITE=false, ME='';
// Paket disimpan di browser; diunduh ulang hanya bila ada unggahan baru (lihat js/hemat.js).
async function readPack(kind){
  const q=cols=>SB.from('store_ytd_pack').select(cols).eq('store_code',STORE).eq('kind',kind).order('idx');
  const rows=async cols=>{const {data,error}=await q(cols);if(error) throw error;return data&&data.length?data:null};
  return packRead(STORE+':'+kind,
    async()=>{const r=await rows('idx,made,updated_at');return r?JSON.stringify(r):null},
    async()=>{const r=await rows('idx,data');return r?r.map(x=>x.data).join(''):null},
    idbStore);
}
async function gunzipText(buf){
  const u=new Uint8Array(buf);
  if(u[0]===0x1f&&u[1]===0x8b){
    if(!window.DecompressionStream) throw new Error('Browser ini belum bisa membuka file .gz. Pakai Chrome atau Edge versi terbaru.');
    const ds=new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'));
    return await new Response(ds).text();
  }
  return new TextDecoder().decode(u);
}
function showMsg(t,k){const m=$('msg');if(!m)return;m.hidden=!t;m.className='msg '+(k||'info');m.textContent=t;if(t)m.scrollIntoView({block:'nearest'})}
async function savePack(obj){
  const CH=900000;
  for(const kind of ['main','item'].filter(k=>obj[k])){
    const txt=JSON.stringify(obj[kind]);const parts=[];for(let p=0;p<txt.length;p+=CH)parts.push(txt.slice(p,p+CH));
    const del=await SB.from('store_ytd_pack').delete().eq('store_code',STORE).eq('kind',kind); if(del.error) throw del.error;
    for(let i=0;i<parts.length;i++){
      showMsg('Mengunggah '+(kind==='main'?'data utama':'detail item')+' bagian '+(i+1)+' dari '+parts.length+'…','info');
      const r=await SB.from('store_ytd_pack').insert({store_code:STORE,kind,idx:i,data:parts[i],made:obj.main.made||null}); if(r.error) throw r.error;
    }
  }
}
const loadXlsx=()=>window.XLSX?Promise.resolve():new Promise((ok,ko)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';s.onload=ok;s.onerror=()=>ko(new Error('Pustaka Excel gagal dimuat. Periksa koneksi internet.'));document.head.appendChild(s)});
const isoOf=v=>{
  if(v instanceof Date) return v.getFullYear()+'-'+String(v.getMonth()+1).padStart(2,'0')+'-'+String(v.getDate()).padStart(2,'0');
  if(typeof v==='number') return new Date(Math.round((v-25569)*864e5)).toISOString().slice(0,10);
  const t=String(v||'').trim(), m=t.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/);
  if(m) return (m[3].length===2?'20'+m[3]:m[3])+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
  return /^\d{4}-\d{2}-\d{2}/.test(t)?t.slice(0,10):'';
};
// File .xlsx: "Retail and Distribution Sales" (penjualan) dan/atau "Report Compare FFC and Nav" (traffic & invoice, sama dengan Monitoring).
// Hanya tanggal yang ada di file yang diganti atau ditambah ke paket YTD. Beberapa file boleh dipilih sekaligus.
async function readSheet(file){
  const wb=XLSX.read(await file.arrayBuffer(),{type:'array'});
  return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:true,defval:null});
}
function parseSales(A,hi,name){
  const H=A[hi], c=n=>H.indexOf(n), need=['Transaction Date','Item No','Item Name','Category','Master Brand','Sales Type','Net Qty (Sales Qty + Return Qty)','Amount Exclude Tax','Type Brand'];
  const miss=need.filter(n=>c(n)<0); if(miss.length) throw new Error(name+': kolom tidak ditemukan: '+miss.join(', '));
  const [cd,cn,cm,cc,cb,cs,cq,ca,ct]=need.map(c), sc=c('Site Id'), rows=[];
  for(let i=hi+1;i<A.length;i++){const r=A[i]; if(!r) continue; const d=isoOf(r[cd]); if(!d) continue;
    if(sc>=0&&r[sc]!=null&&String(r[sc]).trim()!==STORE) throw new Error(name+': file ini bukan untuk toko '+STORE+'.');
    rows.push({d,no:String(r[cn]==null?'':r[cn]).trim(),name:String(r[cm]||'').trim(),cat:String(r[cc]||'').trim(),mb:String(r[cb]||'').trim(),tb:String(r[ct]||'').trim(),st:String(r[cs]||'').trim(),amt:+r[ca]||0,qty:+r[cq]||0})}
  return rows;
}
function parseTraffic(A,hi,name){
  const H=A[hi], cd=H.indexOf('Date'), ci=H.indexOf('Total Counter In'), cn=H.indexOf('Total Transaction (NAV)'), sc=H.indexOf('Store No (NAV)'), rows=[];
  for(let i=hi+1;i<A.length;i++){const r=A[i]; if(!r) continue; const d=isoOf(r[cd]); if(!d) continue;
    if(sc>=0&&r[sc]!=null&&String(r[sc]).trim()!==STORE) throw new Error(name+': file ini bukan untuk toko '+STORE+'.');
    rows.push([d,+r[ci]||0,+r[cn]||0])}
  return rows;
}
const rng=ds=>ds.length?fdate(ds[0])+' s.d. '+fdate(ds[ds.length-1])+' '+ds[ds.length-1].slice(0,4):'-';
async function mergeUpload(files){
  await loadXlsx();
  const sales=[], traffic=[];
  for(const file of files){
    showMsg('Membaca file '+file.name+'…','info');
    const A=await readSheet(file);
    const hs=A.findIndex(r=>r&&r.includes('Transaction Date')&&r.includes('Amount Exclude Tax'));
    const ht=A.findIndex(r=>r&&r.includes('Date')&&r.includes('Total Counter In')&&r.includes('Total Transaction (NAV)'));
    if(hs>=0) sales.push({name:file.name,rows:parseSales(A,hs,file.name)});
    else if(ht>=0) traffic.push({name:file.name,rows:parseTraffic(A,ht,file.name)});
    else throw new Error(file.name+': format tidak dikenali. Gunakan laporan Retail and Distribution Sales atau Report Compare FFC and Nav.');
  }
  const [mt,it]=await Promise.all([readPack('main'),sales.length?readPack('item'):null]);
  if(!mt||(sales.length&&!it)) throw new Error('Paket YTD dasar belum ada. Unggah dulu file data YTD (.json.gz).');
  const main=JSON.parse(mt), item=it?JSON.parse(it):null, notes=[];
  for(const f of sales){
    if(!f.rows.length) throw new Error(f.name+': tidak ada baris penjualan.');
    showMsg('Menggabungkan '+f.rows.length.toLocaleString('id-ID')+' baris penjualan…','info');
    const ds=f.rows.map(r=>r.d).sort(), lo=ds[0], hi=ds[ds.length-1];
    const [k,p]=await Promise.all([
      SB.from('store_daily').select('sale_date,counter_in,nav_trx').eq('store_code',STORE).gte('sale_date',lo).lte('sale_date',hi),
      SB.from('store_budget_phasing').select('phase_date,pct').eq('store_code',STORE).gte('phase_date',lo).lte('phase_date',hi)]);
    if(k.error) throw k.error; if(p.error) throw p.error;
    const ph={}; (p.data||[]).forEach(x=>{if(+x.phase_date.slice(0,4)===main.years[1])ph[x.phase_date]=+x.pct});
    const r=ytdMerge(main,item,f.rows,(k.data||[]).map(x=>[x.sale_date,x.counter_in,x.nav_trx]),ph);
    if(!r.dates.length) throw new Error(f.name+': tanggal di luar tahun '+main.years.join(' dan ')+'.');
    notes.push('penjualan '+rng(r.dates)+(r.skipped?' ('+r.skipped+' baris di luar tahun dilewati)':''));
    main.src=String(main.src||'').replace(/; diperbarui .*$/,'')+'; diperbarui '+rng(r.dates)+' dari '+f.name;
  }
  // traffic dari file diproses terakhir supaya menimpa angka traffic dari Monitoring
  for(const f of traffic){
    const r=ytdKpi(main,f.rows);
    if(!r.dates.length) throw new Error(f.name+': tanggal di luar tahun '+main.years.join(' dan ')+'.');
    notes.push('traffic & invoice '+rng(r.dates));
  }
  const now=new Date(); main.made=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0')+' '+String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
  await savePack(item?{main,item}:{main});
  showMsg('Data YTD diperbarui: '+notes.join('; ')+'. Memuat ulang halaman…','ok');
  setTimeout(()=>location.reload(),1500);
}
async function upload(files){
  try{
    const xs=files.filter(f=>/\.(xlsx|xlsm|xlsb|xls|ods)$/i.test(f.name));
    if(xs.length) return await mergeUpload(xs);
    const file=files[0];
    showMsg('Membaca file '+file.name+'…','info');
    const obj=JSON.parse(await gunzipText(await file.arrayBuffer()));
    if(!obj||!obj.main||!obj.item||obj.main.v!==1) throw new Error('Format file tidak dikenali. Gunakan file data YTD yang disiapkan untuk halaman ini.');
    if(String(obj.main.store)!==STORE) throw new Error('File ini bukan untuk toko '+STORE+'.');
    await savePack(obj);
    showMsg('Data YTD tersimpan. Memuat ulang halaman…','ok');
    setTimeout(()=>location.reload(),900);
  }catch(e){showMsg('Gagal mengunggah: '+((e&&e.message)||e),'err')}
}

/* ---------------- filter ---------------- */
const pad=n=>String(n).padStart(2,'0');
const lastDay=m=>new Date(Date.UTC(YC,m,0)).getUTCDate();
let PRESET='ytd';
function setRange(a,b,src){
  if(a>b)[a,b]=[b,a];
  F.from=a<'01-01'?'01-01':a>M.cut?M.cut:a; F.to=b>M.cut?M.cut:b;
  $('f-from').value=YC+'-'+F.from; $('f-to').value=YC+'-'+F.to;
  const fm=+F.from.slice(0,2), tm=+F.to.slice(0,2);
  $('f-month').value=(F.from==='01-01'&&F.to===M.cut)?'all':(fm===tm&&F.from.slice(3)==='01'&&(F.to===M.cut||+F.to.slice(3)===lastDay(tm)))?String(fm):'';
  PRESET=src||'';
  document.querySelectorAll('#chips .chip').forEach(c=>c.setAttribute('aria-pressed',String(c.dataset.p===PRESET)));
  applyRange(); render();
}
function initFilter(){
  const cm=+M.cut.slice(0,2);
  $('f-month').innerHTML='<option value="all">Semua bulan (YTD)</option>'+MONL.slice(0,cm).map((n,i)=>'<option value="'+(i+1)+'">'+n+'</option>').join('')+'<option value="" hidden>Rentang khusus</option>';
  ['f-from','f-to'].forEach(id=>{$(id).min=YC+'-01-01';$(id).max=YC+'-'+M.cut});
  $('f-month').addEventListener('change',e=>{const v=e.target.value;if(v==='all')return setRange('01-01',M.cut,'ytd');const m=+v;if(m)setRange(pad(m)+'-01',pad(m)+'-'+pad(lastDay(m)),m===cm?'last':'')});
  const onDate=()=>{const a=$('f-from').value,b=$('f-to').value;if(a&&b)setRange(a.slice(5),b.slice(5),'')};
  $('f-from').addEventListener('change',onDate);$('f-to').addEventListener('change',onDate);
  $('chips').addEventListener('click',e=>{const c=e.target.closest('.chip');if(!c)return;const p=c.dataset.p;
    if(p==='ytd')setRange('01-01',M.cut,p);
    else if(p==='last')setRange(pad(cm)+'-01',M.cut,p);
    else{const q=+p.slice(1);const a=(q-1)*3+1,b=q*3;if(pad(a)+'-01'>M.cut){showMsg('Data '+p.toUpperCase()+' belum tersedia.','info');return}setRange(pad(a)+'-01',pad(b)+'-'+pad(lastDay(b)),p)}});
}
function periodLabel(){return fdate(YC+'-'+F.from)+' – '+fdate(YC+'-'+F.to)}
function months(){const a=+F.from.slice(0,2),b=+F.to.slice(0,2);const o=[];for(let m=a;m<=b;m++)o.push(m);return o}
function monLabel(m){const a=(m===+F.from.slice(0,2))?+F.from.slice(3):1;const e=(m===+F.to.slice(0,2))?+F.to.slice(3):lastDay(m);return MON[m-1]+((a!==1||e!==lastDay(m))?' ('+a+'–'+e+')':'')}

/* ---------------- render ---------------- */
let KSEL=null, CTX=null;
function compute(){
  const T=total(), B=budgetBy(), K=kpiSum();
  const mon=sumBy((f,i)=>dayM[f.d[i]]);
  const cat=sumBy((f,i)=>f.c[i]);
  const zon=new Map();cat.forEach((v,c)=>{const z=zoneOfCat[c];const a=zon.get(z)||[0,0];a[0]+=v[0];a[1]+=v[1];zon.set(z,a)});
  const tb=sumBy((f,i)=>f.t[i]), st=sumBy((f,i)=>f.s[i]);
  CTX={T,B,K,mon,cat,zon,tb,st};
  return CTX;
}
function render(){
  const C=compute(),{T,B,K}=C;
  document.querySelectorAll('.lg-cur').forEach(e=>e.textContent=YC);document.querySelectorAll('.lg-ly').forEach(e=>e.textContent=YL);
  $('period').textContent=periodLabel()+' · '+YC+' vs '+YL+' · Sales exclude tax';
  $('fnote').textContent='Periode '+periodLabel()+' '+YC+' dibanding tanggal yang sama '+YL+'. Kartu, grafik, tabel, popup, dan presentasi mengikuti filter ini.';
  const g=gr(T[0],T[1]), ach=B.total?T[1]/B.total*100:null;
  const bs=[T[0]/K.inv[0],T[1]/K.inv[1]], ef=[K.inv[0]/K.tr[0]*100,K.inv[1]/K.tr[1]*100];
  const zs=[...C.zon.entries()].map(([z,v])=>({z,g:gr(v[0],v[1])})).sort((a,b)=>b.g-a.g);
  $('lead').innerHTML='Periode <b>'+periodLabel()+'</b>: omset '+YC+' <b class="'+gc(g)+'">'+(g>=0?'naik ':'turun ')+pct(Math.abs(g))+'</b> dibanding '+YL+', dari <b>'+rp(T[0])+'</b> menjadi <b>'+rp(T[1])+'</b>, dengan achievement <b class="'+ac(ach)+'">'+pct(ach)+'</b> dari budget ('+rp(B.total)+'). '+
    'Traffic '+sg(gr(K.tr[0],K.tr[1]))+', invoice '+sg(gr(K.inv[0],K.inv[1]))+', basket size '+sg(gr(bs[0],bs[1]))+'. '+
    (zs.length?'Zona tumbuh tertinggi <b>'+esc(zs[0].z)+'</b> ('+sg(zs[0].g)+'), terendah <b>'+esc(zs[zs.length-1].z)+'</b> ('+sg(zs[zs.length-1].g)+').':'');
  const kd=[
    ['sales','Sales',rp(T[1]),YL+': '+rp(T[0])+' · <b class="'+gc(g)+'">'+sg(g)+'</b>'],
    ['ach','Achievement budget','<span class="'+ac(ach)+'">'+pct(ach)+'</span>','Budget: '+rp(B.total)],
    ['traffic','Traffic',fu(K.tr[1]),YL+': '+fu(K.tr[0])+' · <b class="'+gc(gr(K.tr[0],K.tr[1]))+'">'+sg(gr(K.tr[0],K.tr[1]))+'</b>'],
    ['invoice','Invoice',fu(K.inv[1]),YL+': '+fu(K.inv[0])+' · <b class="'+gc(gr(K.inv[0],K.inv[1]))+'">'+sg(gr(K.inv[0],K.inv[1]))+'</b>'],
    ['basket','Basket size',bsz(bs[1]),YL+': '+bsz(bs[0])+' · <b class="'+gc(gr(bs[0],bs[1]))+'">'+sg(gr(bs[0],bs[1]))+'</b>'],
    ['effect','Efektivitas traffic',pct(ef[1]),YL+': '+pct(ef[0])+' · <b class="'+gc(ef[1]-ef[0])+'">'+sg(ef[1]-ef[0],' poin')+'</b>']];
  $('kpis').innerHTML=kd.map(([id,l,v,s])=>'<button type="button" class="kpi" data-k="'+id+'" aria-pressed="'+(KSEL===id)+'"><span class="l">'+l+'</span><span class="v">'+v+'</span><span class="s">'+s+'</span><span class="more">'+(KSEL===id?'Detail terbuka ▾':'Klik untuk detail per bulan')+'</span></button>').join('');
  renderKPanel();
  chart(); tBulan(); tZona(); tTipe(); tSrc(); tKat();
  if(!$('modal').hidden) drawPop();
  if(window.YTD_PPT&&window.YTD_PPT.isOpen()) window.YTD_PPT.refresh();
}

function renderKPanel(){
  const p=$('kpanel');if(!KSEL){p.hidden=true;return}p.hidden=false;
  const C=CTX,{K}=C,ms=months();
  const def={sales:['Sales per bulan','Sales exclude tax tiap bulan.'],ach:['Achievement budget per bulan','Sales tahun berjalan dibanding budget tiap bulan.'],traffic:['Traffic per bulan','Total counter in.'],invoice:['Invoice per bulan','Total transaksi NAV.'],basket:['Basket size per bulan','Sales ÷ invoice.'],effect:['Efektivitas traffic per bulan','Invoice ÷ traffic.']}[KSEL];
  $('kp-title').textContent=def[0];$('kp-hint').textContent=def[1]+' Periode '+periodLabel()+'.';
  const S=m=>C.mon.get(m)||[0,0], I=m=>K.invM[m]||[0,0], R=m=>K.trM[m]||[0,0];
  let h;
  if(KSEL==='ach'){
    const mx=Math.max(1,...ms.map(m=>S(m)[1]/(C.B.byMon[m]||1)*100));
    h='<thead><tr><th>Bulan</th><th>Budget</th><th>Sales '+YC+'</th><th>Selisih</th><th>Achievement</th></tr></thead><tbody>';
    ms.forEach(m=>{const b=C.B.byMon[m],s=S(m)[1],a=b?s/b*100:null;h+='<tr><td>'+monLabel(m)+'</td><td>'+rp(b)+'</td><td>'+rp(s)+'</td><td class="'+gc(s-b)+'">'+rp(s-b)+'</td><td>'+apill(a)+'<span class="bar" style="width:'+Math.max(2,Math.round(70*(a||0)/mx))+'px"></span></td></tr>'});
    h+='</tbody><tfoot><tr><td>Total</td><td>'+rp(C.B.total)+'</td><td>'+rp(C.T[1])+'</td><td class="'+gc(C.T[1]-C.B.total)+'">'+rp(C.T[1]-C.B.total)+'</td><td>'+apill(C.T[1]/C.B.total*100)+'</td></tr></tfoot>';
    $('kp-table').innerHTML=h;return;
  }
  const get={sales:m=>S(m),traffic:m=>R(m),invoice:m=>I(m),basket:m=>[S(m)[0]/I(m)[0],S(m)[1]/I(m)[1]],effect:m=>[I(m)[0]/R(m)[0]*100,I(m)[1]/R(m)[1]*100]}[KSEL];
  const fmt={sales:rp,traffic:fu,invoice:fu,basket:bsz,effect:pct}[KSEL];
  const tot={sales:C.T,traffic:K.tr,invoice:K.inv,basket:[C.T[0]/K.inv[0],C.T[1]/K.inv[1]],effect:[K.inv[0]/K.tr[0]*100,K.inv[1]/K.tr[1]*100]}[KSEL];
  const diffU=KSEL==='effect'?' poin':'%';const d=(a,b)=>KSEL==='effect'?b-a:gr(a,b);
  const mx=Math.max(1,...ms.map(m=>get(m)[1]||0));
  h='<thead><tr><th>Bulan</th><th>'+YL+'</th><th>'+YC+'</th><th>'+(KSEL==='effect'?'Selisih':'Growth')+'</th><th style="text-align:left">Tren '+YC+'</th></tr></thead><tbody>';
  ms.forEach(m=>{const v=get(m);h+='<tr><td>'+monLabel(m)+'</td><td>'+fmt(v[0])+'</td><td>'+fmt(v[1])+'</td><td>'+gpill(d(v[0],v[1]),diffU)+'</td><td style="text-align:left"><span class="bar" style="margin:0;width:'+Math.max(2,Math.round(160*(v[1]||0)/mx))+'px"></span></td></tr>'});
  h+='</tbody><tfoot><tr><td>Total periode</td><td>'+fmt(tot[0])+'</td><td>'+fmt(tot[1])+'</td><td>'+gpill(d(tot[0],tot[1]),diffU)+'</td><td></td></tr></tfoot>';
  $('kp-table').innerHTML=h;
}

// Grafik batang tahun lalu vs tahun berjalan + garis budget (dipakai juga oleh mode presentasi)
function barSvg(rows,W,H,opt){
  opt=opt||{};const m={t:opt.labels?26:16,r:12,b:30,l:64};
  const max=Math.max(1,...rows.map(r=>Math.max(r.a,r.b,r.bud||0)))*1.1;
  const raw=max/5,p=Math.pow(10,Math.floor(Math.log10(raw))),step=[1,2,2.5,5,10].map(k=>k*p).find(s=>s>=raw);
  const y=v=>m.t+(H-m.t-m.b)*(1-v/max);
  const bw=(W-m.l-m.r)/Math.max(1,rows.length), gw=Math.min(bw*0.72,90), w1=gw/2-2;
  const fs=opt.fs||11;
  let s='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Sales per bulan '+YL+' dan '+YC+' dengan garis budget">';
  for(let v=0;v<=max;v+=step){s+='<line x1="'+m.l+'" x2="'+(W-m.r)+'" y1="'+y(v)+'" y2="'+y(v)+'" stroke="#e3e8f0"/><text x="'+(m.l-8)+'" y="'+(y(v)+4)+'" text-anchor="end" font-size="'+fs+'" fill="#66728a">'+(v>=1e9?dec(v/1e9,(v%1e9)?1:0)+' M':v?dec(v/1e6,0)+' jt':'0')+'</text>'}
  const cx=i=>m.l+bw*i+bw/2;
  rows.forEach((r,i)=>{const x0=cx(i)-gw/2,a=Math.max(0,r.a),b=Math.max(0,r.b);
    s+='<rect class="vb" style="--i:'+i+'" x="'+x0+'" y="'+y(a)+'" width="'+w1+'" height="'+(y(0)-y(a))+'" rx="2" fill="#a9b6cc"/>';
    s+='<rect class="vb" style="--i:'+i+'" x="'+(x0+w1+4)+'" y="'+y(b)+'" width="'+w1+'" height="'+(y(0)-y(b))+'" rx="2" fill="#2563c9"/>';
    if(opt.labels){const g=gr(r.a,r.b);s+='<text x="'+cx(i)+'" y="'+(y(Math.max(a,b,r.bud||0))-8)+'" text-anchor="middle" font-size="'+fs+'" font-weight="700" fill="'+(g==null||g>=0?'#0e6b49':'#b4271c')+'">'+sg(g)+'</text>'}
    s+='<text x="'+cx(i)+'" y="'+(H-10)+'" text-anchor="middle" font-size="'+fs+'" fill="#66728a">'+esc(String(r.n).split(' ')[0])+'</text>'});
  if(rows.some(r=>r.bud)){s+='<polyline class="ln" fill="none" stroke="#eb6834" stroke-width="2" points="'+rows.map((r,i)=>cx(i)+','+y(r.bud)).join(' ')+'"/>';
    rows.forEach((r,i)=>{s+='<circle cx="'+cx(i)+'" cy="'+y(r.bud)+'" r="3.2" fill="#eb6834"/>'})}
  if(!opt.noHit) rows.forEach((r,i)=>{s+='<rect class="hit" data-i="'+i+'" x="'+(m.l+bw*i)+'" y="'+m.t+'" width="'+bw+'" height="'+(H-m.t-m.b)+'" fill="transparent"/>'});
  return s+'</svg>';
}
function chart(){
  const el=$('chart');el.innerHTML='<div class="tip" hidden></div>';const tip=el.firstChild;
  const C=CTX;
  const rows=months().map(m=>({m,n:monLabel(m),a:(C.mon.get(m)||[0,0])[0],b:(C.mon.get(m)||[0,0])[1],bud:C.B.byMon[m]||0}));
  el.insertAdjacentHTML('beforeend',barSvg(rows,Math.max(560,el.clientWidth||900),300));
  el.querySelectorAll('.hit').forEach(h=>{
    const show=ev=>{const r=rows[+h.dataset.i],g=gr(r.a,r.b),a=r.bud?r.b/r.bud*100:null;
      tip.innerHTML='<b>'+esc(r.n)+'</b><br>'+YC+': '+rp(r.b)+'<br>'+YL+': '+rp(r.a)+'<br>Growth: <span class="'+gc(g)+'">'+sg(g)+'</span><br>Budget: '+rp(r.bud)+' · Ach. '+pct(a);
      tip.hidden=false;const bx=el.getBoundingClientRect(),px=(ev.clientX||bx.left)-bx.left+el.scrollLeft,py=(ev.clientY||bx.top)-bx.top;
      tip.style.left=Math.max(0,Math.min(px+12,el.scrollWidth-tip.offsetWidth-4))+'px';tip.style.top=Math.max(0,py-80)+'px'};
    h.addEventListener('pointermove',show);h.addEventListener('pointerdown',show);h.addEventListener('pointerleave',()=>{tip.hidden=true});
  });
}

function tBulan(){
  const C=CTX,K=C.K;let h='<thead><tr><th>Bulan</th><th>Sales '+YL+'</th><th>Sales '+YC+'</th><th>Growth</th><th>Budget</th><th>Ach.</th><th>Traffic gr.</th><th>Invoice gr.</th><th>Basket '+YC+'</th><th>Basket gr.</th><th>Effect. '+YC+'</th><th>Effect. '+YL+'</th></tr></thead><tbody>';
  months().forEach(m=>{const s=C.mon.get(m)||[0,0],iv=K.invM[m]||[0,0],tr=K.trM[m]||[0,0],b5=s[0]/iv[0],b6=s[1]/iv[1],f5=iv[0]/tr[0]*100,f6=iv[1]/tr[1]*100,bud=C.B.byMon[m];
    h+='<tr><td>'+monLabel(m)+'</td><td>'+rp(s[0])+'</td><td>'+rp(s[1])+'</td><td>'+gpill(gr(s[0],s[1]))+'</td><td>'+rp(bud)+'</td><td>'+apill(bud?s[1]/bud*100:null)+'</td><td class="'+gc(gr(tr[0],tr[1]))+'">'+sg(gr(tr[0],tr[1]))+'</td><td class="'+gc(gr(iv[0],iv[1]))+'">'+sg(gr(iv[0],iv[1]))+'</td><td>'+bsz(b6)+'</td><td class="'+gc(gr(b5,b6))+'">'+sg(gr(b5,b6))+'</td><td class="'+gc(f6-f5)+'">'+pct(f6)+'</td><td>'+pct(f5)+'</td></tr>'});
  const T=C.T,b5=T[0]/K.inv[0],b6=T[1]/K.inv[1],f5=K.inv[0]/K.tr[0]*100,f6=K.inv[1]/K.tr[1]*100;
  h+='</tbody><tfoot><tr><td>Total periode</td><td>'+rp(T[0])+'</td><td>'+rp(T[1])+'</td><td>'+gpill(gr(T[0],T[1]))+'</td><td>'+rp(C.B.total)+'</td><td>'+apill(T[1]/C.B.total*100)+'</td><td class="'+gc(gr(K.tr[0],K.tr[1]))+'">'+sg(gr(K.tr[0],K.tr[1]))+'</td><td class="'+gc(gr(K.inv[0],K.inv[1]))+'">'+sg(gr(K.inv[0],K.inv[1]))+'</td><td>'+bsz(b6)+'</td><td class="'+gc(gr(b5,b6))+'">'+sg(gr(b5,b6))+'</td><td class="'+gc(f6-f5)+'">'+pct(f6)+'</td><td>'+pct(f5)+'</td></tr></tfoot>';
  $('t-bulan').innerHTML=h;
}
const contrib=(v,tot,mx)=>pct(v/tot*100)+'<span class="bar" style="width:'+Math.max(2,Math.round(50*(v/tot*100)/(mx||1)))+'px"></span>';
function zoneRows(){const C=CTX;return ZONES.map(z=>{const v=C.zon.get(z)||[0,0];let b=0;M.cats.forEach((c,ci)=>{if(zoneOfCat[ci]===z)b+=C.B.byCat[ci]});return {z,v,b,cats:M.cats.filter((c,ci)=>zoneOfCat[ci]===z)}})}
function tZona(){
  const C=CTX,T=C.T,Z=zoneRows();
  const mx=Math.max(...Z.map(z=>z.v[1]/T[1]*100));
  let h='<thead><tr><th>Zona</th><th>Sales '+YL+'</th><th>Sales '+YC+'</th><th>Growth</th><th>Selisih</th><th>Budget</th><th>Ach.</th><th>Kontribusi</th></tr></thead><tbody>';
  Z.forEach(z=>{h+='<tr class="click" tabindex="0" data-pop="zona" data-key="'+esc(z.z)+'"><td><span class="nm">'+esc(z.z)+'</span><div class="hint zc">'+esc(z.cats.map(title).join(', '))+'</div></td><td>'+rp(z.v[0])+'</td><td>'+rp(z.v[1])+'</td><td>'+gpill(gr(z.v[0],z.v[1]))+'</td><td class="'+gc(z.v[1]-z.v[0])+'">'+rp(z.v[1]-z.v[0])+'</td><td>'+rp(z.b)+'</td><td>'+apill(z.b?z.v[1]/z.b*100:null)+'</td><td>'+contrib(z.v[1],T[1],mx)+'</td></tr>'});
  h+='</tbody><tfoot><tr><td>Total</td><td>'+rp(T[0])+'</td><td>'+rp(T[1])+'</td><td>'+gpill(gr(T[0],T[1]))+'</td><td class="'+gc(T[1]-T[0])+'">'+rp(T[1]-T[0])+'</td><td>'+rp(C.B.total)+'</td><td>'+apill(T[1]/C.B.total*100)+'</td><td>100%</td></tr></tfoot>';
  $('t-zona').innerHTML=h;
}
function dimTable(id,map,names,kind){
  const T=CTX.T;const rows=[...map.entries()].map(([k,v])=>({k,n:names[k],v})).sort((a,b)=>b.v[1]-a.v[1]);
  let h='<thead><tr><th>'+(kind==='tb'?'Tipe brand':'Source')+'</th><th>Sales '+YL+'</th><th>Sales '+YC+'</th><th>Growth</th><th>Kontr. '+YL+'</th><th>Kontr. '+YC+'</th></tr></thead><tbody>';
  rows.forEach(r=>{h+='<tr class="click" tabindex="0" data-pop="'+kind+'" data-key="'+r.k+'"><td><span class="nm">'+esc(r.n)+'</span></td><td>'+rp(r.v[0])+'</td><td>'+rp(r.v[1])+'</td><td>'+gpill(r.v[0]?gr(r.v[0],r.v[1]):null)+'</td><td>'+pct(r.v[0]/T[0]*100)+'</td><td>'+pct(r.v[1]/T[1]*100)+'</td></tr>'});
  h+='</tbody><tfoot><tr><td>Total</td><td>'+rp(T[0])+'</td><td>'+rp(T[1])+'</td><td>'+gpill(gr(T[0],T[1]))+'</td><td>100%</td><td>100%</td></tr></tfoot>';
  $(id).innerHTML=h;
}
function tTipe(){dimTable('t-tipe',CTX.tb,M.tb,'tb')}
function tSrc(){dimTable('t-src',CTX.st,M.st,'st')}
function tKat(){
  const C=CTX,T=C.T;const mx=Math.max(...[...C.cat.values()].map(v=>v[1]/T[1]*100));
  let h='<thead><tr><th>Kategori</th><th>Sales '+YL+'</th><th>Sales '+YC+'</th><th>Growth</th><th>Selisih</th><th>Budget</th><th>Ach.</th><th>Kontribusi</th></tr></thead><tbody>';
  ZONES.forEach(z=>{h+='<tr class="zh"><td colspan="8">'+esc(z)+'</td></tr>';
    M.cats.map((c,ci)=>({c,ci,v:C.cat.get(ci)||[0,0]})).filter(r=>zoneOfCat[r.ci]===z).sort((a,b)=>b.v[1]-a.v[1]).forEach(r=>{const b=C.B.byCat[r.ci];
      h+='<tr class="click" tabindex="0" data-pop="cat" data-key="'+r.ci+'"><td><span class="nm">'+esc(title(r.c))+'</span></td><td>'+rp(r.v[0])+'</td><td>'+rp(r.v[1])+'</td><td>'+gpill(r.v[0]?gr(r.v[0],r.v[1]):null)+'</td><td class="'+gc(r.v[1]-r.v[0])+'">'+rp(r.v[1]-r.v[0])+'</td><td>'+(b?rp(b):'—')+'</td><td>'+apill(b?r.v[1]/b*100:null)+'</td><td>'+contrib(r.v[1],T[1],mx)+'</td></tr>'})});
  $('t-kat').innerHTML=h+'</tbody>';
}

/* ---------------- popup master brand -> item ---------------- */
function scopeOf(kind,key){
  if(kind==='zona') return {label:key,sub:'Zonasi',rowPred:(f,i)=>zoneOfCat[f.c[i]]===key,itemPred:it=>zoneOfCat[it[2]]===key,catPred:ci=>zoneOfCat[ci]===key};
  if(kind==='cat'){const c=+key;return {label:title(M.cats[c]),sub:'Kategori · '+zoneOfCat[c],rowPred:(f,i)=>f.c[i]===c,itemPred:it=>it[2]===c,catPred:ci=>ci===c}}
  if(kind==='tb'){const t=+key;return {label:M.tb[t],sub:'Tipe brand',rowPred:(f,i)=>f.t[i]===t,itemPred:it=>it[4]===t}}
  if(kind==='st'){const s=+key;return {label:M.st[s],sub:'Source',rowPred:(f,i)=>f.s[i]===s,itemPred:null,note:'Detail item menampilkan semua penjualan item brand ini (data item tidak dipisah per source).'}}
  return {label:'Seluruh toko',sub:'Toko '+STORE,rowPred:null,itemPred:null};
}
const POP={stack:[],sort:'s26',q:''}, r1=x=>Math.round(x*10)/10;
function openPop(kind,key){POP.stack=[{type:'brand',scope:scopeOf(kind,key)}];POP.q='';$('m-search').value='';POP.sort='s26';$('modal').hidden=false;document.body.classList.add('noscroll');drawPop();setTimeout(()=>$('m-close').focus(),30)}
function closePop(){$('modal').hidden=true;document.body.classList.remove('noscroll')}
async function drawPop(){
  const top=POP.stack[POP.stack.length-1], sc=POP.stack[0].scope;
  const crumb=['<span>'+esc(sc.sub)+'</span>'];
  POP.stack.forEach((s,i)=>{const lbl=s.type==='brand'?sc.label:s.brandName;crumb.push(i<POP.stack.length-1?'<button type="button" data-lv="'+i+'">'+esc(lbl)+'</button>':'<span>'+esc(lbl)+'</span>')});
  $('m-crumb').innerHTML=crumb.join(' › ');
  const sortOpts=[['s26','Sales '+YC+' terbesar'],['up','Kenaikan terbesar (Rp)'],['dn','Penurunan terbesar (Rp)'],['g','Growth % tertinggi']];
  $('m-sort').innerHTML=sortOpts.map(o=>'<option value="'+o[0]+'"'+(o[0]===POP.sort?' selected':'')+'>'+o[1]+'</option>').join('');
  const gv=r=>{const g=gr(r.v[0],r.v[1]);return g==null?1e9:g};
  const sorter=(a,b)=>POP.sort==='up'?(b.v[1]-b.v[0])-(a.v[1]-a.v[0]):POP.sort==='dn'?(a.v[1]-a.v[0])-(b.v[1]-b.v[0]):POP.sort==='g'?gv(b)-gv(a):b.v[1]-a.v[1];
  const q=POP.q.trim().toLowerCase(); POP.exp=null;
  if(top.type==='brand'){
    const map=sumBy((f,i)=>f.b[i],sc.rowPred);
    const tot=[0,0];map.forEach(v=>{tot[0]+=v[0];tot[1]+=v[1]});
    const bud=sc.catPred?budgetBy(sc.catPred).total:0;
    $('m-title').textContent='Master brand · '+sc.label;
    $('m-stats').innerHTML='<span>'+periodLabel()+'</span><span>'+YL+': <b>'+rp(tot[0])+'</b></span><span>'+YC+': <b>'+rp(tot[1])+'</b></span><span>Growth: <b class="'+gc(gr(tot[0],tot[1]))+'">'+sg(gr(tot[0],tot[1]))+'</b></span>'+(bud?'<span>Achievement: <b>'+pct(tot[1]/bud*100)+'</b></span>':'')+'<span><b>'+map.size+'</b> brand</span>';
    const rows=[...map.entries()].map(([k,v])=>({k,n:M.brands[k],v})).filter(r=>!q||String(r.n).toLowerCase().includes(q)).sort(sorter);
    POP.exp={file:'Master brand '+sc.label,head:['No','Master brand','Sales '+YL,'Sales '+YC,'Growth %','Selisih','Kontribusi %'],data:rows.map((r,i)=>[i+1,r.n||'(tanpa brand)',r.v[0],r.v[1],r.v[0]?r1(gr(r.v[0],r.v[1])):null,r.v[1]-r.v[0],tot[1]?r1(r.v[1]/tot[1]*100):null])};
    let h='<thead><tr><th>#</th><th style="text-align:left">Master brand</th><th>Sales '+YL+'</th><th>Sales '+YC+'</th><th>Growth</th><th>Selisih</th><th>Kontribusi</th></tr></thead><tbody>';
    rows.slice(0,300).forEach((r,i)=>{h+='<tr class="click" tabindex="0" data-b="'+r.k+'"><td>'+(i+1)+'</td><td style="text-align:left"><span class="nm" style="color:var(--accent-ink);font-weight:600">'+esc(r.n||'(tanpa brand)')+'</span></td><td>'+rp(r.v[0])+'</td><td>'+rp(r.v[1])+'</td><td>'+gpill(r.v[0]?gr(r.v[0],r.v[1]):null)+'</td><td class="'+gc(r.v[1]-r.v[0])+'">'+rp(r.v[1]-r.v[0])+'</td><td>'+pct(r.v[1]/tot[1]*100)+'</td></tr>'});
    if(!rows.length) h+='<tr><td colspan="7" class="empty">Tidak ada brand.</td></tr>';
    $('m-table').innerHTML=h+'</tbody>';
    $('m-note').textContent='Klik brand untuk melihat detail item.'+(sc.note?' '+sc.note:'');
  }else{
    $('m-title').textContent='Detail item · '+top.brandName;
    if(!IT){$('m-stats').innerHTML='<span>Memuat detail item…</span>';$('m-table').innerHTML='<tbody><tr><td class="empty">Memuat detail item, mohon tunggu…</td></tr></tbody>';$('m-note').textContent=''}
    try{await loadItems()}catch(e){$('m-table').innerHTML='<tbody><tr><td class="empty">Gagal memuat detail item: '+esc(e.message||e)+'</td></tr></tbody>';return}
    if(POP.stack[POP.stack.length-1]!==top||$('modal').hidden) return;
    const b=top.brand;const map=itemSum(it=>it[3]===b&&(!sc.itemPred||sc.itemPred(it)));
    const tot=[0,0,0,0];map.forEach(v=>{for(let k=0;k<4;k++)tot[k]+=v[k]});
    $('m-stats').innerHTML='<span>'+periodLabel()+'</span><span>'+YL+': <b>'+rp(tot[0])+'</b></span><span>'+YC+': <b>'+rp(tot[1])+'</b></span><span>Growth: <b class="'+gc(gr(tot[0],tot[1]))+'">'+sg(gr(tot[0],tot[1]))+'</b></span><span>Qty '+YC+': <b>'+fu(tot[3])+'</b></span><span><b>'+map.size+'</b> item</span>';
    const rows=[...map.entries()].map(([k,v])=>({it:IT.items[k],v})).filter(r=>!q||(r.it[0]+' '+r.it[1]).toLowerCase().includes(q)).sort(sorter);
    POP.exp={file:'Detail item '+top.brandName+' '+sc.label,head:['No','Item No','Item','Kategori','Qty '+YL,'Qty '+YC,'Sales '+YL,'Sales '+YC,'Growth %','Selisih'],data:rows.map((r,i)=>[i+1,r.it[0],r.it[1],M.cats[r.it[2]]||'',r.v[2],r.v[3],r.v[0],r.v[1],r.v[0]?r1(gr(r.v[0],r.v[1])):null,r.v[1]-r.v[0]])};
    let h='<thead><tr><th>#</th><th style="text-align:left">Item</th><th>Qty '+YL+'</th><th>Qty '+YC+'</th><th>Sales '+YL+'</th><th>Sales '+YC+'</th><th>Growth</th><th>Selisih</th></tr></thead><tbody>';
    rows.slice(0,300).forEach((r,i)=>{h+='<tr><td>'+(i+1)+'</td><td class="nm" style="text-align:left"><b>'+esc(r.it[1])+'</b><div class="hint" style="margin:0">'+esc(r.it[0])+' · '+esc(title(M.cats[r.it[2]]))+'</div></td><td>'+fu(r.v[2])+'</td><td>'+fu(r.v[3])+'</td><td>'+rp(r.v[0])+'</td><td>'+rp(r.v[1])+'</td><td>'+gpill(r.v[0]?gr(r.v[0],r.v[1]):null)+'</td><td class="'+gc(r.v[1]-r.v[0])+'">'+rp(r.v[1]-r.v[0])+'</td></tr>'});
    if(!rows.length) h+='<tr><td colspan="8" class="empty">Tidak ada item pada periode ini.</td></tr>';
    $('m-table').innerHTML=h+'</tbody>';
    $('m-note').textContent=(rows.length>300?'Menampilkan 300 dari '+rows.length+' item; gunakan pencarian untuk item lain. ':'')+(sc.note||'');
  }
}
// Unduh tabel popup (semua baris sesuai pencarian dan urutan, tanpa batas 300) sebagai Excel
$('m-xls').addEventListener('click',async()=>{
  const x=POP.exp; if(!x) return;
  try{await loadXlsx()}catch(e){alert(e.message);return}
  const ws=XLSX.utils.aoa_to_sheet([[x.file],['Periode: '+periodLabel()+' (pembanding '+YL+')'],[],x.head].concat(x.data));
  ws['!cols']=x.head.map((h,i)=>({wch:i===0?5:/Item$|Master brand/.test(h)?40:16}));
  const wb=XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb,ws,'Data');
  XLSX.writeFile(wb,(x.file+' '+YC+'-'+F.from+' sd '+F.to).replace(/[\\/:*?"<>|]+/g,' ').slice(0,120)+'.xlsx');
});
$('m-close').addEventListener('click',closePop);
$('modal').addEventListener('click',e=>{if(e.target===$('modal'))closePop()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('modal').hidden)closePop()});
$('m-crumb').addEventListener('click',e=>{const b=e.target.closest('button[data-lv]');if(!b)return;POP.stack=POP.stack.slice(0,+b.dataset.lv+1);drawPop()});
$('m-table').addEventListener('click',e=>{const tr=e.target.closest('tr[data-b]');if(!tr)return;const b=+tr.dataset.b;POP.stack.push({type:'item',brand:b,brandName:M.brands[b]||'(tanpa brand)'});POP.q='';$('m-search').value='';POP.sort='s26';drawPop()});
$('m-table').addEventListener('keydown',e=>{if(e.key==='Enter'){const tr=e.target.closest('tr[data-b]');if(tr)tr.click()}});
let qt=null;$('m-search').addEventListener('input',e=>{clearTimeout(qt);qt=setTimeout(()=>{POP.q=e.target.value;drawPop()},150)});
$('m-sort').addEventListener('change',e=>{POP.sort=e.target.value;drawPop()});
$('app').addEventListener('click',e=>{const tr=e.target.closest('tr[data-pop]');if(tr)openPop(tr.dataset.pop,tr.dataset.key)});
$('app').addEventListener('keydown',e=>{if(e.key!=='Enter')return;const tr=e.target.closest('tr[data-pop]');if(tr)openPop(tr.dataset.pop,tr.dataset.key)});
$('kpis').addEventListener('click',e=>{const k=e.target.closest('.kpi');if(!k)return;KSEL=KSEL===k.dataset.k?null:k.dataset.k;render();if(KSEL)$('kpanel').scrollIntoView({behavior:'smooth',block:'nearest'})});
$('kp-close').addEventListener('click',()=>{KSEL=null;render()});
let rt=null;window.addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(()=>{if(CTX)chart()},150)});

/* ---------------- API untuk mode presentasi ---------------- */
window.YTD={
  get M(){return M},get YC(){return YC},get YL(){return YL},get ZONES(){return ZONES},get zoneOfCat(){return zoneOfCat},get CTX(){return CTX},get CAN_WRITE(){return CAN_WRITE},get ME(){return ME},get IT(){return IT},get dayM(){return dayM},get F(){return F},
  sumBy,total,budgetBy,itemSum,loadItems,months,monLabel,periodLabel,barSvg,zoneRows,SB,STORE,
  fmt:{rp,bsz,pct,sg,gr,gc,ac,fu,title,esc,dec}
};

/* ---------------- boot ---------------- */
const bootMsg=(t,showOut)=>{$('boot-msg').textContent=t;$('boot-out').hidden=!showOut;$('boot').hidden=false;$('app').hidden=true};
const toLogin=()=>{try{sessionStorage.setItem('mitra10_next','ytd.html')}catch(e){}location.replace('login.html?next=ytd.html')};
const signOut=async()=>{try{if(SB)await SB.auth.signOut()}catch(e){}try{sessionStorage.clear()}catch(e){} try{indexedDB.deleteDatabase('pcn-ytd')}catch(e){} location.replace('index.html')};
$('logout').addEventListener('click',signOut);$('boot-out').addEventListener('click',signOut);
$('btn-up').addEventListener('click',()=>$('upfile').click());$('boot-up').addEventListener('click',()=>$('upfile').click());
$('upfile').addEventListener('change',e=>{const f=[...e.target.files];e.target.value='';if(!f.length)return;$('boot').hidden=true;$('app').hidden=false;upload(f)});
(async function boot(){
  if(!SB){bootMsg('Konfigurasi belum lengkap: isi SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY di public/config.js.',false);return}
  try{
    const {data:{session}}=await SB.auth.getSession();
    if(!session){toLogin();return}
    SB.auth.onAuthStateChange(ev=>{if(ev==='SIGNED_OUT')toLogin()});
    const {data:roleRow,error}=await SB.from('user_roles').select('role').eq('user_id',session.user.id).maybeSingle();
    if(error||!roleRow){bootMsg('Akun Anda belum punya peran. Hubungi admin.',true);return}
    CAN_WRITE=roleRow.role==='admin'||roleRow.role==='editor';
    ME=session.user.email||'';$('who-name').textContent=ME;$('who-role').textContent=roleRow.role;$('btn-up').hidden=!CAN_WRITE;
    if(window.startPresence) try{startPresence(SB,ME,roleRow.role,'Penjualan YTD')}catch(e){}
    if(!(await ytdAkses(SB))){ try{indexedDB.deleteDatabase('pcn-ytd')}catch(e){} bootMsg('Halaman YTD hanya untuk Store Manager, Asst Manager, dan admin.',true); return; }
    $('boot-msg').textContent='Memuat data YTD…';
    const txt=await readPack('main');
    if(!txt){bootMsg(CAN_WRITE?'Data YTD belum diunggah. Klik "Unggah data YTD" lalu pilih file data YTD (.json.gz).':'Data YTD belum diunggah. Minta admin atau editor mengunggahnya.',true);$('boot-up').hidden=!CAN_WRITE;return}
    M=JSON.parse(txt);prep();initFilter();
    $('src-note').textContent='Sumber: '+(M.src||'-')+'. Paket data dibuat '+(M.made||'-')+'.';
    $('boot').hidden=true;$('app').hidden=false;
    setRange('01-01',M.cut,'ytd');
  }catch(err){bootMsg('Gagal memuat data: '+((err&&err.message)||err),true)}
})();
})();
