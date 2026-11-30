// Mode presentasi MTD (Monitoring Sales Bulanan) dengan animasi.
// Data: RPC mtd_pack (kategori, master brand, item, KPI harian vs tanggal sama tahun lalu), RPC sp_mtd (penjualan per salesperson
// dari dashboard_days), dashboard_schedule (zonasi, target harian, jadwal), store_budget_monthly + store_budget_phasing.
// Plan per bulan per zonasi disimpan di store_ytd_review (dataset 'mtdplan:YYYY-MM:<zona>'), dapat diedit admin/editor (Team Leader).
(function(){

// Layar penuh: coba Fullscreen API; bila ditolak (mis. kebijakan Microsoft Edge kantor) pakai mode fokus satu jendela.
function toggleFull(el,btn){
  const exitFocus=()=>{el.classList.remove('focus');const h=el.querySelector('.focus-hint');if(h)h.remove();if(btn)btn.textContent='Layar penuh';setTimeout(()=>window.dispatchEvent(new Event('resize')),50)};
  if(document.fullscreenElement){document.exitFullscreen().catch(()=>{});return}
  if(el.classList.contains('focus')){exitFocus();return}
  const focus=()=>{el.classList.add('focus');if(btn)btn.textContent='Keluar mode fokus';const h=document.createElement('div');h.className='focus-hint';h.textContent='Mode fokus · arahkan kursor ke atas untuk menu · Esc untuk keluar · F11 untuk layar penuh browser';el.appendChild(h);setTimeout(()=>{h.style.opacity='0'},3500);setTimeout(()=>window.dispatchEvent(new Event('resize')),50)};
  const req=el.requestFullscreen||el.webkitRequestFullscreen;
  if(!req||document.fullscreenEnabled===false){focus();return}
  try{const r=req.call(el);if(r&&r.catch)r.catch(focus)}catch(e){focus()}
  el._exitFocus=exitFocus;
}
const $=id=>document.getElementById(id);
const STORE='10005';
const ZONA={'FLOORING AND WALL':'Zona 1','BATHROOM':'Zona 2','PLUMBING':'Zona 2','APPLIANCES':'Zona 3','ELECTRICAL AND LIGHTING':'Zona 3','HOUSEWARE & HOBBIES':'Zona 3','KITCHEN':'Zona 3','MISCELLANEOUS':'Zona 3','BUILDING MATERIAL':'Zona 4','DOORS AND WINDOWS':'Zona 4','HARDWARE':'Zona 4','PAINT AND SUNDRIES':'Zona 5','TOOLS':'Zona 5'};
const ZONES=['Zona 1','Zona 2','Zona 3','Zona 4','Zona 5'];
const RESIGNED=new Set(['S10005-0000000706','S10005-0000000517','S10005-0000000704']);
const isWork=c=>/^[SPM](?:[\/.].*)?$/.test(String(c||''));
const isBud=c=>String(c==null?'':c).trim()!=='';
const LOWT=0.6;
const MON=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const MONL=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const dec=(n,d)=>Math.abs(n).toFixed(d).replace('.',',');
const fu=n=>Math.round(n||0).toLocaleString('id-ID');
const rp=n=>{if(n==null||!isFinite(n))return '—';const s=n<0?'−':'';const a=Math.abs(n);return s+(a>=1e9?'Rp '+dec(a/1e9,2)+' M':a>=1e6?'Rp '+dec(a/1e6,1)+' jt':'Rp '+fu(a))};
const bsz=n=>n==null||!isFinite(n)?'—':'Rp '+dec(n/1e6,2)+' jt';
const pct=n=>n==null||!isFinite(n)?'—':(n<0?'−':'')+dec(n,1)+'%';
const gr=(a,b)=>a?(b/a-1)*100:null;
const sg=(v,u)=>v==null||!isFinite(v)?'—':(v>0?'+':v<0?'−':'')+dec(v,1)+(u||'%');
const cls=v=>v==null||!isFinite(v)?'':v>=0?'up2':'dn2';
const acls=v=>v==null||!isFinite(v)?'':v>=100?'up2':v>=95?'wr2':'dn2';
const pl=(v,u)=>v==null||!isFinite(v)?'<span class="pl" style="background:#f1f4f9;color:#66728a">—</span>':'<span class="pl '+cls(v)+'">'+sg(v,u)+'</span>';
const apl=v=>v==null||!isFinite(v)?'<span class="note-s">Belum ada budget</span>':'<span class="pl '+acls(v)+'">'+pct(v)+'</span>';
const title=s=>String(s).toLowerCase().replace(/(^|[\s&(\/-])\S/g,c=>c.toUpperCase());
const short=(s,n)=>{s=String(s);return s.length>n?s.slice(0,n-1)+'…':s};
const pad=n=>String(n).padStart(2,'0');
const lastDay=(y,m)=>new Date(Date.UTC(y,m,0)).getUTCDate();
const fdate=iso=>(+iso.slice(8,10))+' '+MON[+iso.slice(5,7)-1]+' '+iso.slice(0,4);
const zn=z=>{const m=/(\d+)/.exec(String(z||''));return m?'Zona '+m[1]:''};
const nm=s=>title(String(s||'').trim());

const CFG=window.APP_CONFIG||{};
let SB=null;const sb=()=>SB||(SB=(window.supabase&&CFG.SUPABASE_URL)?window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_PUBLISHABLE_KEY):null);
let CAN_WRITE=false, ME='', MONTHS=[], MONTH='', TO='', SCOPE='Toko', IDX=0, SLIDES=[], OPEN=false, EDIT=false, ANIM=!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
let D=null, SP=null, PLAN={}, LOADING=false, FS=1, saveT=null;

/* ---------- muat data ---------- */
async function initMeta(){
  const S=sb();const {data:{session}}=await S.auth.getSession();
  if(session){ME=session.user.email||'';const {data:r}=await S.from('user_roles').select('role').eq('user_id',session.user.id).maybeSingle();CAN_WRITE=!!r&&(r.role==='admin'||r.role==='editor')}
  const {data:mx}=await S.from('store_day_category').select('sale_date').eq('store_code',STORE).order('sale_date',{ascending:false}).limit(1);
  const last=mx&&mx[0]?mx[0].sale_date:new Date().toISOString().slice(0,10);
  const y=+last.slice(0,4);MONTHS=[];for(let m=1;m<=+last.slice(5,7);m++)MONTHS.push(y+'-'+pad(m));
  MONTH=last.slice(0,7);TO=last;
}
async function load(){
  LOADING=true;draw();
  const S=sb();const y=+MONTH.slice(0,4),m=+MONTH.slice(5,7);const from=MONTH+'-01';let to=TO&&TO.slice(0,7)===MONTH?TO:MONTH+'-'+pad(lastDay(y,m));
  const [pk,sp,sch,bud,ph,pln]=await Promise.all([
    S.rpc('mtd_pack',{p_store:STORE,p_from:from,p_to:to}),
    S.rpc('sp_mtd',{p_store:STORE,p_from:from,p_to:to}),
    S.from('dashboard_schedule').select('doc').eq('store_code',STORE).maybeSingle(),
    S.from('store_budget_monthly').select('category,budget').eq('store_code',STORE).eq('year',y).eq('month',m),
    S.from('store_budget_phasing').select('phase_date,pct').eq('store_code',STORE).gte('phase_date',from).lte('phase_date',MONTH+'-'+pad(lastDay(y,m))),
    S.from('store_ytd_review').select('dataset,rows').eq('store_code',STORE).like('dataset','mtd%:'+MONTH+':%')]);
  for(const r of [pk,sp]) if(r.error) throw r.error;
  const P=pk.data||{};
  // jika data belum sampai 'to', pakai tanggal terakhir yang ada
  const tyDays=(P.day||[]).map(r=>r[0]).filter(d=>d>=from&&d<=to&&(P.day.find(x=>x[0]===d)[1]>0));
  if(tyDays.length) to=tyDays[tyDays.length-1];
  TO=to;
  const ex=await S.rpc('mtd_extra',{p_store:STORE,p_from:from,p_to:to});if(ex.error)throw ex.error;const E=ex.data||{};
  const dim=lastDay(y,m), phm=new Map((ph.data||[]).map(r=>[r.phase_date,+r.pct]));
  let facR=0,facM=0;for(let d=1;d<=dim;d++){const iso=MONTH+'-'+pad(d);const f=phm.has(iso)?phm.get(iso):1/dim;facM+=f;if(iso<=to)facR+=f}
  const BM=new Map((bud.data||[]).map(r=>[r.category,+r.budget]));
  const cats=(P.cat||[]).filter(r=>ZONA[r[0]]).map(r=>({n:r[0],z:ZONA[r[0]],ly:+r[1],ty:+r[2],bud:(BM.get(r[0])||0)*facR,budM:(BM.get(r[0])||0)*facM}));
  const brands=(P.brand||[]).filter(r=>ZONA[r[0]]).map(r=>({c:r[0],b:r[1]||'(tanpa brand)',ly:+r[2],ty:+r[3]}));
  const items=(P.item||[]).filter(r=>ZONA[r[0]]).map(r=>({c:r[0],b:r[1]||'',no:r[2],n:r[3]||r[2],ly:+r[4],ty:+r[5],qly:+r[6],qty:+r[7]}));
  const days=(P.day||[]).map(r=>({d:r[0],s:+r[1],inv:+r[2],tr:+r[3]}));
  const lyOf=d=>(+d.slice(0,4)-1)+d.slice(4);
  const dayTY=days.filter(x=>x.d>=from&&x.d<=to), dayLY=new Map(days.filter(x=>x.d<from).map(x=>[x.d,x]));
  const catd=(P.catd||[]).map(r=>({d:r[0],c:r[1],s:+r[2]}));
  const det=(E.det||[]).filter(r=>ZONA[r[0]]).map(r=>({c:r[0],st:r[1]||'Lainnya',tb:r[2]||'Non Private Brand',sub:r[3]||'-',mb:r[4]||'',ly:+r[5],ty:+r[6]}));
  const dimx={};(E.dim||[]).forEach(r=>{(dimx[r[0]]=dimx[r[0]]||{})[r[1]]={ly:+r[2],ty:+r[3]}});
  const btype=new Map();det.forEach(r=>{if(r.mb&&r.ty>0){const k=r.mb;const o=btype.get(k)||{};o[r.tb]=(o[r.tb]||0)+r.ty;btype.set(k,o)}});
  const typeOf=b=>{const o=btype.get(b);if(!o)return 'Non Private Brand';return Object.entries(o).sort((a,c)=>c[1]-a[1])[0][0]};
  D={from,to,dim,y,m,cats,brands,items,dayTY,dayLY,lyOf,catd,facR,facM,det,dimT:dimx,typeOf,pbBud:+E.pb_budget||0,pjBud:+E.project_budget||0};
  // salesperson
  const doc=sch.data&&sch.data.doc||{dates:[],people:[]};const dates=doc.dates||[];
  const sales=new Map((sp.data||[]).map(r=>[r[0],{name:r[1],s:+r[2]||0}]));
  const tf=a=>a&&a[0]>0?a[0]:(a&&a[1]>0?a[1]/30:0);
  const ppl=[];
  (doc.people||[]).forEach(e=>{if(RESIGNED.has(e.id))return;const tpe=e.tpd>0?e.tpd:(e.tpm>0?e.tpm/30:0);const thm=doc.th&&doc.th[MONTH]&&doc.th[MONTH][e.id];const tp=thm?tf(thm):tpe;
    let target=0,cov=0,remW=0,remB=0;dates.forEach((d,i)=>{if(d.slice(0,7)!==MONTH)return;const c=(e.c||[])[i];if(d<=to){if(c){cov++;if(isBud(c))target+=tp}}else{if(isWork(c))remW++;if(isBud(c))remB++}});
    if(!(target>0))return;const x=sales.get(e.id);const s=x?x.s:0;
    ppl.push({id:e.id,name:nm(e.name||(x&&x.name)||e.id),zona:zn(e.zona),cat:e.cat||'',brand:e.brand||'',tp,target,sales:s,ach:s/target*100,remW,remB,fullTarget:target+remB*tp})});
  SP={ppl,hasSch:dates.some(d=>d.slice(0,7)===MONTH)};
  PLAN={};TXT={};(pln.data||[]).forEach(r=>{if(r.dataset.startsWith('mtdtxt:')){const x=Array.isArray(r.rows)?r.rows[0]:null;if(x&&x.map)TXT[r.dataset.split(':').slice(2).join(':')]=x.map;return}if(!r.dataset.startsWith('mtdplan:'))return;const k=r.dataset.split(':').slice(2).join(':');const x=Array.isArray(r.rows)?r.rows[0]:null;if(x&&x.text)PLAN[k]={text:x.text,by:x.by,at:x.at,saved:x.text}});
  LOADING=false;
}

/* ---------- agregasi per lingkup ---------- */
function scopeData(sc){
  const inZ=c=>sc==='Toko'||ZONA[c]===sc;
  const cats=D.cats.filter(c=>inZ(c.n)).sort((a,b)=>b.ty-a.ty);
  const T={ly:0,ty:0,bud:0,budM:0};cats.forEach(c=>{T.ly+=c.ly;T.ty+=c.ty;T.bud+=c.bud;T.budM+=c.budM});
  const bmap=new Map();D.brands.filter(b=>inZ(b.c)).forEach(b=>{const a=bmap.get(b.b)||{n:b.b,ly:0,ty:0};a.ly+=b.ly;a.ty+=b.ty;bmap.set(b.b,a)});
  const brands=[...bmap.values()].map(b=>Object.assign(b,{d:b.ty-b.ly}));
  const items=D.items.filter(i=>inZ(i.c)).map(i=>Object.assign({},i,{d:i.ty-i.ly}));
  const daily=D.dayTY.map(x=>{let ty=0,ly=0;if(sc==='Toko'){ty=x.s;const l=D.dayLY.get(D.lyOf(x.d));ly=l?l.s:0}else{const l=D.lyOf(x.d);D.catd.forEach(r=>{if(!inZ(r.c))return;if(r.d===x.d)ty+=r.s;else if(r.d===l)ly+=r.s})}return {d:x.d,n:String(+x.d.slice(8)),a:ly,b:ty}});
  const people=SP.ppl.filter(p=>sc==='Toko'||p.zona===sc);
  let inv=[0,0],tr=[0,0];D.dayTY.forEach(x=>{inv[1]+=x.inv;tr[1]+=x.tr;const l=D.dayLY.get(D.lyOf(x.d));if(l){inv[0]+=l.inv;tr[0]+=l.tr}});
  const total={ly:0,ty:0};D.cats.forEach(c=>{total.ly+=c.ly;total.ty+=c.ty});
  // source & tipe brand (store_day_detail); tahun lalu dari detail bila ada, untuk toko dari store_day_dim, PB/EB per zona lewat master brand
  const det=D.det.filter(r=>inZ(r.c));
  const agg=(key)=>{const m=new Map();det.forEach(r=>{const k=key(r);const o=m.get(k)||{n:k,ly:0,ty:0};o.ly+=r.ly;o.ty+=r.ty;m.set(k,o)});return m};
  const src=agg(r=>r.st),tbm=agg(r=>r.tb),sub=agg(r=>r.c+'|'+r.sub);
  const lyDet=det.reduce((a,r)=>a+r.ly,0)>0;
  if(!lyDet){
    if(sc==='Toko'){src.forEach((o,k)=>{o.ly=(D.dimT.source&&D.dimT.source[k]||{ly:0}).ly});tbm.forEach((o,k)=>{o.ly=(D.dimT.typebrand&&D.dimT.typebrand[k]||{ly:0}).ly})}
    else{src.forEach(o=>{o.ly=null});tbm.forEach(o=>{o.ly=0});D.brands.filter(b=>inZ(b.c)).forEach(b=>{const t=D.typeOf(b.b);const o=tbm.get(t);if(o)o.ly+=b.ly})}
    sub.forEach(o=>{o.ly=null});
  }
  const pbBrands=brands.map(b=>Object.assign({t:D.typeOf(b.n)},b)).filter(b=>b.t!=='Non Private Brand');
  const pbItems=items.filter(x=>D.typeOf(x.b)!=='Non Private Brand').map(x=>Object.assign({t:D.typeOf(x.b)},x));
  const tbCat=new Map();det.forEach(r=>{const o=tbCat.get(r.c)||{c:r.c,pb:0,eb:0,all:0};o.all+=r.ty;if(r.tb==='Private Brand')o.pb+=r.ty;else if(r.tb==='Exclusive Brand')o.eb+=r.ty;tbCat.set(r.c,o)});
  const srcCat=new Map();det.forEach(r=>{const o=srcCat.get(r.c)||{c:r.c,all:0};o[r.st]=(o[r.st]||0)+r.ty;o.all+=r.ty;srcCat.set(r.c,o)});
  return {sc,cats,T,brands,items,daily,people,inv,tr,total,g:T.ly?gr(T.ly,T.ty):null,ach:T.bud?T.ty/T.bud*100:null,
    src:[...src.values()].sort((a,b)=>b.ty-a.ty),tb:tbm,sub:[...sub.values()].sort((a,b)=>b.ty-a.ty),pbBrands,pbItems,tbCat:[...tbCat.values()].sort((a,b)=>b.all-a.all),srcCat:[...srcCat.values()].sort((a,b)=>b.all-a.all),detTot:det.reduce((a,r)=>a+r.ty,0)};
}
function weekOf(d){const x=+d.slice(8);return x<=7?1:x<=14?2:x<=21?3:x<=28?4:5}
function weekGrowth(sc,catName){
  const lyFrom=D.lyOf(D.from),lyTo=D.lyOf(D.to);const ty={},ly={};
  D.catd.forEach(r=>{if(r.c!==catName)return;const w=weekOf(r.d);if(r.d>=D.from&&r.d<=D.to)ty[w]=(ty[w]||0)+r.s;else if(r.d>=lyFrom&&r.d<=lyTo)ly[w]=(ly[w]||0)+r.s});
  return w=>ly[w]?gr(ly[w],ty[w]||0):null;
}
function weeks(){const w=weekOf(D.to);const o=[];for(let i=1;i<=w;i++)o.push(i);return o}

/* ---------- komponen ---------- */
const A=(i,k)=>' class="a'+(k?' '+k:'')+'" style="--i:'+i+'"';
const cnt=(v,f,txt)=>'<span data-cnt="'+(v==null||!isFinite(v)?'':v)+'" data-f="'+f+'">'+txt+'</span>';
function periodTxt(){return fdate(D.from).replace(/ \d{4}$/,'')+' – '+fdate(D.to)}
function frame(t,body,i,n){
  return '<div class="slide"><div class="s-head"><div class="s-eyebrow">'+esc(SCOPE==='Toko'?'Seluruh toko':SCOPE)+' · MTD '+esc(periodTxt())+' vs '+(D.y-1)+'</div><div class="s-title">'+t+'</div></div><div class="s-body">'+body+'</div>'+
    '<div class="s-foot"><span><span class="s-logo">PCN</span><b>MITRA10 Percetakan Negara</b> · Monitoring Sales Bulanan · Sales exclude tax</span><span class="pg">'+(i+1)+' / '+n+'</span></div></div>';
}
function daySvg(rows,W,H){
  const m={t:24,r:10,b:28,l:62};const max=Math.max(1,...rows.map(r=>Math.max(r.a,r.b)))*1.1;
  const raw=max/5,p=Math.pow(10,Math.floor(Math.log10(raw))),step=[1,2,2.5,5,10].map(k=>k*p).find(s=>s>=raw);
  const y=v=>m.t+(H-m.t-m.b)*(1-v/max);const bw=(W-m.l-m.r)/Math.max(1,rows.length),gw=Math.min(bw*.8,60),w1=gw/2-1;
  let s='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Sales harian tahun ini dan tahun lalu">';
  for(let v=0;v<=max;v+=step)s+='<line x1="'+m.l+'" x2="'+(W-m.r)+'" y1="'+y(v)+'" y2="'+y(v)+'" stroke="#e3e8f0"/><text x="'+(m.l-8)+'" y="'+(y(v)+4)+'" text-anchor="end" font-size="12" fill="#66728a">'+(v>=1e9?dec(v/1e9,1)+' M':v?dec(v/1e6,0)+' jt':'0')+'</text>';
  const cx=i=>m.l+bw*i+bw/2;
  rows.forEach((r,i)=>{const x0=cx(i)-gw/2;
    if(r.a>0)s+='<rect class="vb" style="--i:'+i+'" x="'+x0+'" y="'+y(r.a)+'" width="'+w1+'" height="'+(y(0)-y(r.a))+'" rx="2" fill="#a9b6cc"/>';
    s+='<rect class="vb" style="--i:'+i+'" x="'+(x0+w1+2)+'" y="'+y(Math.max(0,r.b))+'" width="'+w1+'" height="'+(y(0)-y(Math.max(0,r.b)))+'" rx="2" fill="'+(r.a&&r.b<r.a?'#e0675b':'#2563c9')+'"/>';
    if(rows.length<=16||i%2===0)s+='<text x="'+cx(i)+'" y="'+(H-9)+'" text-anchor="middle" font-size="12" fill="#66728a">'+esc(r.n)+'</text>'});
  // garis kumulatif growth tidak dipakai; garis rata-rata harian tahun ini
  const avg=rows.reduce((a,r)=>a+r.b,0)/Math.max(1,rows.length);
  s+='<line class="ln" x1="'+m.l+'" x2="'+(W-m.r)+'" y1="'+y(avg)+'" y2="'+y(avg)+'" stroke="#f5a800" stroke-width="2.5" stroke-dasharray="6 5"/><text x="'+(W-m.r)+'" y="'+(y(avg)-6)+'" text-anchor="end" font-size="12" font-weight="700" fill="#8a5a00">Rata-rata/hari '+rp(avg)+'</text>';
  return s+'</svg>';
}
function hbars(arr,col,key){const mx=Math.max(1,...arr.map(b=>Math.abs(b.d)));
  return arr.length?'<div class="hb">'+arr.map((b,i)=>'<div class="r a left" style="--i:'+i+'"><div class="n">'+esc(b.n)+'<small>'+rp(b.ly)+' → '+rp(b.ty)+'</small></div><div class="bw"><i class="grow" style="--i:'+i+';width:'+Math.max(2,Math.round(100*Math.abs(b.d)/mx))+'%;background:'+col+'"></i></div><div class="v '+cls(b.d)+'">'+rp(b.d)+'<small>'+(b.ly?sg(gr(b.ly,b.ty)):'Baru')+'</small></div></div>').join('')+'</div>':'<div class="note-s">Tidak ada.</div>'}

/* ---------- slide ---------- */
function build(){
  if(!D){SLIDES=[];return}
  const X=scopeData(SCOPE), scName=SCOPE==='Toko'?'Toko':SCOPE;
  const S=[];
  // 1 Judul
  S.push({t:'Judul',h:(i,n)=>'<div class="slide s-cover"><div class="blob" style="width:420px;height:420px;right:-90px;top:-120px;background:#5a8ee0"></div><div class="blob b2" style="width:300px;height:300px;right:240px;bottom:-140px;background:#f5a800"></div>'+
    '<div class="c-in"><div'+A(0,'fade')+'><div class="c-badge"><i>PCN</i>MITRA10 Percetakan Negara · Toko '+STORE+'</div></div>'+
    '<div'+A(1,'left')+'><div class="c-title">Pencapaian MTD '+esc(scName)+'<br>'+MONL[D.m-1]+' '+D.y+'</div></div>'+
    '<div'+A(2)+'><div class="c-sub">'+esc(periodTxt())+(SCOPE==='Toko'?' · seluruh zonasi':' · '+esc(X.cats.map(c=>title(c.n)).join(' · ')))+' — dibanding tanggal yang sama '+(D.y-1)+'.</div></div></div>'+
    '<div class="c-stats">'+
    '<div'+A(3,'zoom')+'><div class="c-stat"><div class="l">Sales MTD</div><div class="v">'+cnt(X.T.ty,'rp',rp(X.T.ty))+'</div><div class="s">'+(D.y-1)+': '+rp(X.T.ly)+'</div></div></div>'+
    '<div'+A(4,'zoom')+'><div class="c-stat"><div class="l">Growth</div><div class="v '+cls(X.g)+'">'+cnt(X.g,'sg',sg(X.g))+'</div><div class="s">Selisih '+rp(X.T.ty-X.T.ly)+'</div></div></div>'+
    '<div'+A(5,'zoom')+'><div class="c-stat"><div class="l">Achievement budget</div><div class="v '+acls(X.ach)+'">'+cnt(X.ach,'pct',pct(X.ach))+'</div><div class="s">Budget MTD '+rp(X.T.bud)+'</div></div></div>'+
    '<div'+A(6,'zoom')+'><div class="c-stat"><div class="l">Salesperson ≥ 100%</div><div class="v">'+X.people.filter(p=>p.ach>=100).length+' / '+X.people.length+'</div><div class="s">'+X.people.filter(p=>p.ach<60).length+' orang di bawah 60%</div></div></div>'+
    '</div><div class="s-foot" style="color:#a9b9d3;border:0;bottom:18px"><span></span><span class="pg" style="color:#fff">'+(i+1)+' / '+n+'</span></div></div>'});
  // 2 Detail zonasi
  S.push({t:'Detail zonasi',h:(i,n)=>{
    const bs=[X.T.ly/X.inv[0],X.total.ty/X.inv[1]];
    let tiles=[['Sales '+(D.y-1),rp(X.T.ly),'',X.T.ly,'rp'],['Sales MTD',rp(X.T.ty),'<span class="'+cls(X.g)+'">'+sg(X.g)+'</span>',X.T.ty,'rp',1],['Selisih',rp(X.T.ty-X.T.ly),'',X.T.ty-X.T.ly,'rp'],['Budget MTD',rp(X.T.bud),'Full bulan '+rp(X.T.budM),X.T.bud,'rp'],['Achievement',pct(X.ach),(X.T.ty>=X.T.bud?'Surplus ':'Gap ')+rp(Math.abs(X.T.ty-X.T.bud)),X.ach,'pct'],
      SCOPE==='Toko'?['Invoice',fu(X.inv[1]),'Basket '+bsz(X.total.ty/X.inv[1]),X.inv[1],'fu']:['Kontribusi',pct(X.T.ty/X.total.ty*100),'dari sales toko',X.T.ty/X.total.ty*100,'pct']];
    let body='<div class="tiles">'+tiles.map((t,k)=>'<div'+A(k,'zoom')+'><div class="tile'+(t[5]?' hl':'')+'"><div class="l">'+t[0]+'</div><div class="v '+(k===2?cls(t[3]):k===4?acls(t[3]):'')+'">'+cnt(t[3],t[4],t[1])+'</div><div class="s">'+t[2]+'</div></div></div>').join('')+'</div>';
    if(SCOPE==='Toko'){
      const Z=ZONES.map(z=>{const cs=D.cats.filter(c=>c.z===z);const o={z,ly:0,ty:0,bud:0};cs.forEach(c=>{o.ly+=c.ly;o.ty+=c.ty;o.bud+=c.bud});return o});
      body+='<div class="cols" style="height:auto;margin-top:16px;grid-template-columns:1.15fr 1fr"><div'+A(7,'fade')+'><div class="s-h3"><i></i>Sales harian (abu '+(D.y-1)+', biru '+D.y+', merah = di bawah tahun lalu)</div><div class="chart-s">'+daySvg(X.daily,660,330)+'</div></div>'+
        '<div'+A(8,'right')+'><div class="s-h3"><i></i>Pencapaian per zonasi</div><table class="st"><thead><tr><th>Zona</th><th>Sales MTD</th><th>Growth</th><th>Ach.</th></tr></thead><tbody>'+
        Z.map(z=>'<tr class="'+(z.ty<z.ly?'neg':'')+'"><td><b>'+z.z+'</b></td><td>'+rp(z.ty)+'</td><td>'+pl(z.ly?gr(z.ly,z.ty):null)+'</td><td>'+apl(z.bud?z.ty/z.bud*100:null)+'</td></tr>').join('')+
        '<tr class="tot"><td>Total</td><td>'+rp(X.T.ty)+'</td><td>'+pl(X.g)+'</td><td>'+apl(X.ach)+'</td></tr></tbody></table>'+
        '<div class="note-s" style="margin-top:10px">Traffic '+fu(X.tr[1])+' ('+sg(gr(X.tr[0],X.tr[1]))+') · Invoice '+fu(X.inv[1])+' ('+sg(gr(X.inv[0],X.inv[1]))+') · Efektivitas '+pct(X.inv[1]/X.tr[1]*100)+'</div></div></div>';
    }else body+='<div'+A(7,'fade')+' style="margin-top:16px"><div class="s-h3"><i></i>Sales harian '+esc(SCOPE)+' (abu '+(D.y-1)+', biru '+D.y+', merah = di bawah tahun lalu)</div><div class="chart-s">'+daySvg(X.daily,1184,350)+'</div></div>';
    return frame((SCOPE==='Toko'?'Pencapaian toko secara menyeluruh':'Pencapaian '+esc(SCOPE)+' secara menyeluruh'),body,i,n)}});
  // 2b KPI toko (hanya seluruh toko)
  if(SCOPE==='Toko')S.push({t:'KPI toko',h:(i,n)=>{
    const W={};let tot={s:[0,0],inv:[0,0],tr:[0,0]};
    D.dayTY.forEach(x=>{const w=weekOf(x.d);const o=W[w]||(W[w]={s:[0,0],inv:[0,0],tr:[0,0]});const l=D.dayLY.get(D.lyOf(x.d));
      o.s[1]+=x.s;o.inv[1]+=x.inv;o.tr[1]+=x.tr;tot.s[1]+=x.s;tot.inv[1]+=x.inv;tot.tr[1]+=x.tr;if(l){o.s[0]+=l.s;o.inv[0]+=l.inv;o.tr[0]+=l.tr;tot.s[0]+=l.s;tot.inv[0]+=l.inv;tot.tr[0]+=l.tr}});
    const ef=o=>[o.inv[0]/o.tr[0]*100,o.inv[1]/o.tr[1]*100],bs=o=>[o.s[0]/o.inv[0],o.s[1]/o.inv[1]];const E=ef(tot),B=bs(tot);
    const q=[['Traffic',fu(tot.tr[1]),tot.tr[1],'fu',fu(tot.tr[0]),gr(tot.tr[0],tot.tr[1]),'%','Total counter in'],['Invoice',fu(tot.inv[1]),tot.inv[1],'fu',fu(tot.inv[0]),gr(tot.inv[0],tot.inv[1]),'%','Total transaksi NAV'],
      ['Efektivitas traffic',pct(E[1]),E[1],'pct',pct(E[0]),E[1]-E[0],' poin','Invoice ÷ traffic'],['Basket size',bsz(B[1]),B[1],'bsz',bsz(B[0]),gr(B[0],B[1]),'%','Sales ÷ invoice']];
    const tb='<table class="st" style="font-size:13.5px"><thead><tr><th>Minggu</th><th>Traffic</th><th>Gr.</th><th>Invoice</th><th>Gr.</th><th>Effect.</th><th>vs LY</th><th>Basket</th><th>Gr.</th></tr></thead><tbody>'+
      weeks().map((w,k)=>{const o=W[w];if(!o)return '';const e=ef(o),b=bs(o);const a=(w-1)*7+1,z=w===5?D.dim:w*7;return '<tr class="a fade" style="--i:'+(5+k)+'"><td><b>W'+w+'</b> <span class="note-s">'+a+'–'+Math.min(z,+D.to.slice(8))+'</span></td><td>'+fu(o.tr[1])+'</td><td>'+pl(gr(o.tr[0],o.tr[1]))+'</td><td>'+fu(o.inv[1])+'</td><td>'+pl(gr(o.inv[0],o.inv[1]))+'</td><td>'+pct(e[1])+'</td><td>'+pl(e[1]-e[0],' p')+'</td><td>'+bsz(b[1])+'</td><td>'+pl(gr(b[0],b[1]))+'</td></tr>'}).join('')+'</tbody></table>';
    return frame('Pengunjung, transaksi, dan belanja per struk','<div class="cols" style="grid-template-columns:1fr 1.45fr"><div class="tiles" style="grid-template-columns:1fr 1fr;align-content:start">'+
      q.map((x,k)=>'<div'+A(k,'zoom')+'><div class="tile'+(k===0?' hl':'')+'" style="padding:16px"><div class="l">'+x[0]+'</div><div class="v" style="font-size:30px">'+cnt(x[2],x[3],x[1])+'</div><div class="s">'+(D.y-1)+': '+x[4]+' · <b class="'+cls(x[5])+'">'+sg(x[5],x[6])+'</b></div><div class="s" style="margin-top:4px;opacity:.8">'+x[7]+'</div></div></div>').join('')+
      '</div><div><div class="s-h3 a fade" style="--i:4"><i></i>KPI per minggu (W1 = tgl 1–7, dst.)</div>'+tb+'<div class="note-s">KPI traffic & invoice adalah angka level toko (tidak dipisah per zonasi).</div></div></div>',i,n)}});
  // 3 Detail kategori
  S.push({t:'Detail kategori',h:(i,n)=>{
    const neg=X.cats.filter(c=>c.ty<c.ly).sort((a,b)=>(a.ty-a.ly)-(b.ty-b.ly));const big=X.cats.length>8;
    let tb='<table class="st" style="font-size:'+(big?13:14.5)+'px"><thead><tr><th>Kategori</th>'+(SCOPE==='Toko'?'<th>Zona</th>':'')+'<th>Sales '+(D.y-1)+'</th><th>Sales MTD</th><th>Growth</th><th>Selisih</th><th>Ach.</th></tr></thead><tbody>'+
      X.cats.map((c,k)=>'<tr class="a fade '+(c.ty<c.ly?'neg':'')+'" style="--i:'+k+'"><td><b>'+esc(title(c.n))+'</b></td>'+(SCOPE==='Toko'?'<td>'+c.z.replace('Zona ','Z')+'</td>':'')+'<td>'+rp(c.ly)+'</td><td>'+rp(c.ty)+'</td><td>'+pl(c.ly?gr(c.ly,c.ty):null)+'</td><td class="'+cls(c.ty-c.ly)+'">'+rp(c.ty-c.ly)+'</td><td>'+apl(c.bud?c.ty/c.bud*100:null)+'</td></tr>').join('')+'</tbody></table>';
    if(!big&&weeks().length>1){const ws=weeks();tb+='<div class="s-h3 a fade" style="--i:'+(X.cats.length+1)+';margin-top:16px"><i></i>Growth per minggu (W1 = tgl 1–7, W2 = 8–14, dst.)</div><table class="st hm a fade" style="--i:'+(X.cats.length+2)+'"><thead><tr><th>Kategori</th>'+ws.map(w=>'<th>W'+w+'</th>').join('')+'</tr></thead><tbody>'+
      X.cats.map(c=>{const g=weekGrowth(SCOPE,c.n);return '<tr><td><b>'+esc(short(title(c.n),24))+'</b></td>'+ws.map(w=>{const v=g(w);const a=v==null?0:Math.min(1,Math.abs(v)/40);return '<td style="background:'+(v==null?'#f1f4f9':v>=0?'rgba(14,107,73,'+(0.12+a*.55)+')':'rgba(180,39,28,'+(0.12+a*.55)+')')+';color:'+(a>.55?'#fff':'#0e1a2b')+'">'+(v==null?'—':sg(v))+'</td>'}).join('')+'</tr>'}).join('')+'</tbody></table>'}
    let sp='';
    if(!neg.length) sp='<div class="spot ok a zoom" style="--i:1"><div class="h"><b>Semua kategori tumbuh</b><span>✓</span></div><div class="d">Semua kategori lebih baik dari tahun lalu. Mantap!</div></div>';
    else{sp='<div class="spot-tag a fade">Kategori yang masih turun</div>';neg.slice(0,4).forEach((c,k)=>{const bd=D.brands.filter(b=>b.c===c.n&&b.ty<b.ly).sort((a,b)=>(a.ty-a.ly)-(b.ty-b.ly)).slice(0,3);
      sp+='<div class="spot pulse a right" style="--i:'+(k+1)+'"><div class="h"><b>'+esc(title(c.n))+'</b><span>'+sg(gr(c.ly,c.ty))+'</span></div><div class="d">Turun <b>'+rp(c.ty-c.ly)+'</b>'+(c.bud?' · Ach. <b>'+pct(c.ty/c.bud*100)+'</b>':'')+'<br>Brand penyebab: '+(bd.length?bd.map(b=>'<b>'+esc(short(b.b,18))+'</b> ('+rp(b.ty-b.ly)+')').join(', '):'-')+'</div></div>'});
      if(neg.length>4)sp+='<div class="note-s">+'+(neg.length-4)+' kategori minus lainnya (lihat tabel).</div>'}
    const nsub=Math.max(3,(SCOPE==='Toko'?6:10)-2*Math.min(4,Math.max(1,neg.length)));const subs=X.sub.filter(x=>x.ty>0).slice(0,nsub);
    if(subs.length){const mx=Math.max(...subs.map(x=>x.ty));sp+='<div class="s-h3 a fade" style="--i:6;margin-top:14px"><i></i>Sub kategori teratas</div><div class="hb">'+subs.map((x,k)=>{const nm2=x.n.split('|');return '<div class="r a left" style="--i:'+(7+k)+';grid-template-columns:170px 1fr 112px"><div class="n">'+esc(title(nm2[1]))+'<small>'+esc(title(nm2[0]))+'</small></div><div class="bw"><i class="grow" style="--i:'+k+';width:'+Math.max(2,Math.round(100*x.ty/mx))+'%;background:#2563c9"></i></div><div class="v">'+rp(x.ty)+'<small style="color:#4a576b">'+pct(x.ty/X.detTot*100)+(x.ly?' · '+sg(gr(x.ly,x.ty)):'')+'</small></div></div>'}).join('')+'</div>'}
    return frame('Bagaimana tiap kategori bergerak · '+esc(scName),'<div class="cols c64"><div>'+tb+'</div><div>'+sp+'</div></div>',i,n)}});
  // 3b Kontribusi sales by source
  const SC={'Stationary':'#2563c9','WhatsApp':'#1f9d55','Sales Project':'#f5a800'};const scol=n=>SC[n]||'#a9b6cc';
  const donut=(parts,sz,center,sub)=>{const R=sz/2-22,C=2*Math.PI*R,tot=parts.reduce((a,p)=>a+Math.max(0,p.v),0)||1;let off=0;
    let g='<svg viewBox="0 0 '+sz+' '+sz+'" width="'+sz+'" height="'+sz+'" role="img" aria-label="Kontribusi"><circle cx="'+sz/2+'" cy="'+sz/2+'" r="'+R+'" fill="none" stroke="#f1f4f9" stroke-width="34"/>';
    parts.forEach((p,k)=>{const L=Math.max(0,p.v)/tot*C;g+='<circle class="dn-seg" style="--i:'+k+'" cx="'+sz/2+'" cy="'+sz/2+'" r="'+R+'" fill="none" stroke="'+p.c+'" stroke-width="34" stroke-dasharray="'+L+' '+(C-L)+'" stroke-dashoffset="'+(-off)+'" transform="rotate(-90 '+sz/2+' '+sz/2+')"/>';off+=L});
    return g+'<text x="50%" y="47%" text-anchor="middle" font-size="22" font-weight="800" fill="#0f2547" font-family="Schibsted Grotesk,sans-serif">'+center+'</text><text x="50%" y="58%" text-anchor="middle" font-size="12.5" fill="#66728a">'+sub+'</text></svg>'};
  S.push({t:'Sales by source',h:(i,n)=>{
    const tot=X.detTot||1;const srcs=X.src.filter(x=>x.ty||x.ly);
    const card=(x,k)=>{const g2=x.ly?gr(x.ly,x.ty):null;const pj=x.n==='Sales Project'&&SCOPE==='Toko'&&D.pjBud?x.ty/D.pjBud*100:null;
      return '<div class="srcrow a left" style="--i:'+(2+k)+';--c:'+scol(x.n)+'"><b data-ic="'+(x.n==='WhatsApp'?'chat':x.n==='Sales Project'?'briefcase':'store')+'">'+esc(x.n)+'</b><span class="p">'+pct(x.ty/tot*100)+'</span><small>'+rp(x.ty)+(x.ly!=null&&x.ly?' · <b class="'+cls(g2)+'">'+sg(g2)+'</b> vs '+(D.y-1):'')+'</small><small>'+(pj!=null?'Ach. project <b class="'+acls(pj)+'">'+pct(pj)+'</b>':'')+'</small></div>'};
    const rows=X.srcCat.slice(0,SCOPE==='Toko'?13:8).map((r,k)=>'<div class="stkr a fade" style="--i:'+(6+k)+'"><div class="nm"><b data-ic="">'+esc(title(r.c))+'</b></div><div class="stk">'+srcs.map(x=>{const v=(r[x.n]||0)/r.all*100;return v>0?'<span class="grow" style="--i:'+k+';flex:'+v+';background:'+scol(x.n)+'">'+(v>=9?dec(v,0)+'%':'')+'</span>':''}).join('')+'</div><div class="vv">'+rp(r.all)+'</div></div>').join('');
    return frame('Dari mana penjualan kita datang · '+esc(scName),
      '<div class="cols" style="grid-template-columns:330px 1fr;gap:26px"><div><div class="a zoom" style="--i:0;text-align:center">'+donut(srcs.map(x=>({v:x.ty,c:scol(x.n)})),210,rp(tot),'sales MTD')+'</div><div style="margin-top:8px">'+srcs.map(card).join('')+'</div></div>'+
      '<div><div class="s-h3 a fade" style="--i:5"><i></i>Source per kategori (porsi sales MTD)</div><div class="lg">'+srcs.map(x=>'<span><i style="background:'+scol(x.n)+'"></i>'+esc(x.n)+'</span>').join('')+'</div>'+rows+
      (X.srcCat.length<=8?(()=>{const det=D.det.filter(r=>SCOPE==='Toko'||ZONA[r.c]===SCOPE);const per=srcs.filter(x=>x.n!=='Stationary').map(x=>{const m=new Map();det.filter(r=>r.st===x.n).forEach(r=>m.set(r.mb,(m.get(r.mb)||0)+r.ty));return {x,top:[...m.entries()].sort((a,b)=>b[1]-a[1]).slice(0,SCOPE==='Toko'?3:5)}});
        return '<div class="s-h3 a fade" style="--i:16;margin-top:14px"><i></i>Brand teratas per source non-toko</div><div class="cols" style="height:auto;grid-template-columns:repeat('+Math.max(1,per.length)+',1fr);gap:14px">'+per.map((p,k)=>'<div class="box a zoom" style="--i:'+(17+k)+';padding:10px 12px;border-left:6px solid '+scol(p.x.n)+'"><b data-ic="'+(p.x.n==='WhatsApp'?'chat':'briefcase')+'">'+esc(p.x.n)+'</b><ul style="margin-top:6px">'+p.top.map(t=>'<li style="font-size:13.5px;margin:0 0 4px">'+esc(short(t[0]||'-',22))+' · <b>'+rp(t[1])+'</b></li>').join('')+'</ul></div>').join('')+'</div>'})():'')+
      '<div class="note-s" style="margin-top:8px">Sumber: detail penjualan (Source Type Name). '+(SCOPE==='Toko'?'Pembanding tahun lalu dari ringkasan source harian toko.':'Pembanding tahun lalu per zona belum tersedia untuk bulan ini.')+'</div></div></div>',i,n)}});
  // 3c Private & Exclusive brand vs pencapaian
  const TBC={'Private Brand':'#7c3aed','Exclusive Brand':'#f5a800','Non Private Brand':'#a9b6cc'};
  S.push({t:'Private & Exclusive brand',h:(i,n)=>{
    const get=k=>X.tb.get(k)||{ly:0,ty:0};const pb=get('Private Brand'),eb=get('Exclusive Brand'),np=get('Non Private Brand');const tot=(pb.ty+eb.ty+np.ty)||1;
    const bud=X.T.bud||0;const pts=v=>bud?v/bud*100:null;const pbAch=SCOPE==='Toko'&&D.pbBud?pb.ty/D.pbBud*100:null;
    const tiles=[['Private Brand',rp(pb.ty),pb.ty,'rp',(pb.ly?sg(gr(pb.ly,pb.ty))+' vs '+(D.y-1):'')+'',1],['Kontribusi PB',pct(pb.ty/tot*100),pb.ty/tot*100,'pct','dari sales '+esc(scName)],['Exclusive Brand',rp(eb.ty),eb.ty,'rp',(eb.ly?sg(gr(eb.ly,eb.ty))+' vs '+(D.y-1):'')],['Kontribusi EB',pct(eb.ty/tot*100),eb.ty/tot*100,'pct','dari sales '+esc(scName)],
      pbAch!=null?['Achievement PB',pct(pbAch),pbAch,'pct','Budget PB '+rp(D.pbBud)]:['PB+EB ke achievement',pct(pts(pb.ty+eb.ty)),pts(pb.ty+eb.ty),'pct','poin dari total '+pct(X.ach)]];
    const seg=[['Private Brand',pts(pb.ty)],['Exclusive Brand',pts(eb.ty)],['Non Private Brand',pts(np.ty)]];const totPts=seg.reduce((a,x)=>a+(x[1]||0),0);const scale=Math.max(110,totPts*1.05);
    const bar='<div style="position:relative;margin-top:6px"><div class="stk" style="height:46px;border-radius:10px">'+seg.map((x,k)=>x[1]>0?'<span class="grow" style="--i:'+k+';flex:0 0 '+(x[1]/scale*100)+'%;background:'+TBC[x[0]]+';font-size:13px">'+(x[1]>=4?dec(x[1],1)+' poin':'')+'</span>':'').join('')+'</div><div style="position:absolute;top:-6px;bottom:-6px;left:'+(100/scale*100)+'%;width:3px;background:#0f2547"></div><div class="note-s" style="position:absolute;left:calc('+(100/scale*100)+'% - 30px);top:52px;font-weight:700;color:#0f2547">100%</div></div>';
    const cats=X.tbCat;const big=cats.length>6;const tb='<table class="st'+(big?' sm':'')+'" style="font-size:'+(big?12:13)+'px"><thead><tr><th>Kategori</th><th>Sales</th><th>PB</th><th>PB %</th><th>EB</th><th>EB %</th><th>PB+EB poin ach.</th></tr></thead><tbody>'+
      cats.map((c,k)=>{const cb=X.cats.find(x=>x.n===c.c);const b=cb?cb.bud:0;return '<tr class="a fade" style="--i:'+(8+k)+'"><td><b>'+esc(title(c.c))+'</b></td><td>'+rp(c.all)+'</td><td>'+rp(c.pb)+'</td><td><b style="color:#7c3aed">'+pct(c.pb/c.all*100)+'</b></td><td>'+rp(c.eb)+'</td><td><b style="color:#8a5a00">'+pct(c.eb/c.all*100)+'</b></td><td>'+(b?dec((c.pb+c.eb)/b*100,1):'—')+'</td></tr>'}).join('')+'</tbody></table>';
    return frame('Peran Private & Exclusive brand · '+esc(scName),'<div class="tiles" style="grid-template-columns:repeat(5,1fr)">'+tiles.map((t,k)=>'<div'+A(k,'zoom')+'><div class="tile'+(t[5]?' hl':'')+'"><div class="l">'+t[0]+'</div><div class="v">'+cnt(t[2],t[3],t[1])+'</div><div class="s">'+t[4]+'</div></div></div>').join('')+'</div>'+
      '<div class="cols" style="height:auto;margin-top:16px;grid-template-columns:1fr 1.25fr"><div class="a fade" style="--i:5"><div class="s-h3"><i></i>Kontribusi ke achievement '+pct(X.ach)+'</div>'+bar+'<div class="lg" style="margin-top:30px">'+seg.map(x=>'<span><i style="background:'+TBC[x[0]]+'"></i>'+x[0]+': '+(x[1]!=null?dec(x[1],1)+' poin':'—')+'</span>').join('')+'</div>'+
      '<div class="note-s">Cara baca: poin adalah sales tipe brand dibagi budget '+esc(scName)+'; kalau dijumlah hasilnya sama dengan achievement.'+(pbAch!=null?' Achievement PB dihitung terhadap budget PB toko.':'')+'</div></div><div>'+tb+
      (!big?(()=>{const m=new Map();D.det.filter(r=>(SCOPE==='Toko'||ZONA[r.c]===SCOPE)&&r.tb!=='Non Private Brand').forEach(r=>{const k=r.sub+'|'+r.tb;m.set(k,(m.get(k)||0)+r.ty)});const top=[...m.entries()].sort((a,b)=>b[1]-a[1]).slice(0,6);const mx=Math.max(1,...top.map(t=>t[1]));
        return top.length?'<div class="s-h3 a fade" style="--i:14;margin-top:14px"><i></i>Sub kategori Private & Exclusive terbesar</div><div class="hb">'+top.map((t,k)=>{const [sb,tp]=t[0].split('|');return '<div class="r a left" style="--i:'+(15+k)+';grid-template-columns:200px 1fr 100px"><div class="n">'+esc(title(sb))+'<span class="tbadge" style="background:'+TBC[tp]+'">'+(tp==='Private Brand'?'PB':'EB')+'</span></div><div class="bw"><i class="grow" style="--i:'+k+';width:'+Math.max(2,Math.round(100*t[1]/mx))+'%;background:'+TBC[tp]+'"></i></div><div class="v">'+rp(t[1])+'</div></div>'}).join('')+'</div>':''})():'')+'</div></div>',i,n)}});
  // 10 item per master brand (kartu brand + tabel item)
  const ibox=(b,its,mode,k,badge)=>'<div class="ib a zoom" style="--i:'+k+'"><div class="ib-h"><b data-ic="'+(badge?'shield':'tag')+'">'+esc(b.n)+(badge?'<span class="tbadge" style="background:'+badge[1]+'">'+badge[0]+'</span>':'')+'</b><span>Sales <b>'+rp(b.ty)+'</b> · <b class="'+cls(b.ly?gr(b.ly,b.ty):0)+'">'+(b.ly?sg(gr(b.ly,b.ty)):'Baru')+'</b><br>'+(D.y-1)+': '+rp(b.ly)+' · selisih '+rp(b.ty-b.ly)+'</span></div>'+
    '<table class="st"><colgroup><col style="width:50%"><col style="width:13%"><col style="width:19%"><col style="width:18%"></colgroup><thead><tr><th>Item</th><th>Qty '+D.y+'<small class="lyh">'+(D.y-1)+'</small></th><th>Sales '+D.y+'<small class="lyh">'+(D.y-1)+'</small></th><th>'+(mode==='s'?'Growth':'Selisih')+'</th></tr></thead><tbody>'+
    (its.length?its.map(x=>'<tr><td><b>'+esc(x.n)+'</b><div class="k">'+esc(x.no)+' · '+esc(title(x.c))+'</div></td><td>'+fu(x.qty)+'<div class="lyv">'+fu(x.qly)+'</div></td><td>'+rp(x.ty)+'<div class="lyv">'+rp(x.ly)+'</div></td><td>'+(mode==='s'?(x.ly?pl(gr(x.ly,x.ty)):'<span class="pl up2">Baru</span>'):'<b class="'+cls(x.d)+'">'+rp(x.d)+'</b>')+'</td></tr>').join(''):'<tr><td colspan="4">Tidak ada item.</td></tr>')+'</tbody></table></div>';
  const itemsOf=(bn,mode)=>{const a=X.items.filter(x=>x.b===bn);return (mode==='up'?a.sort((p,q)=>q.d-p.d):mode==='dn'?a.sort((p,q)=>p.d-q.d):a.sort((p,q)=>q.ty-p.ty)).slice(0,10)};
  // 3d Detail Private & Exclusive brand
  S.push({t:'Detail PB & EB',h:(i,n)=>{
    const br=X.pbBrands.slice().sort((a,b)=>b.ty-a.ty).slice(0,10);const mx=Math.max(1,...br.map(b=>b.ty));
    const dn=X.pbItems.filter(x=>x.d<0).sort((a,b)=>a.d-b.d).slice(0,2);const it=X.pbItems.slice().sort((a,b)=>b.ty-a.ty).slice(0,dn.length?6:7);
    const left='<div class="s-h3 a fade"><i></i>Master brand Private & Exclusive terbesar</div><div class="hb">'+(br.length?br.map((b,k)=>'<div class="r a left" style="--i:'+(1+k)+';grid-template-columns:210px 1fr 118px"><div class="n">'+esc(b.n)+'<span class="tbadge" style="background:'+TBC[b.t]+'">'+(b.t==='Private Brand'?'PB':'EB')+'</span><small>'+rp(b.ly)+' → '+rp(b.ty)+'</small></div><div class="bw"><i class="grow" style="--i:'+k+';width:'+Math.max(2,Math.round(100*b.ty/mx))+'%;background:'+TBC[b.t]+'"></i></div><div class="v">'+rp(b.ty)+'<small class="'+cls(b.ly?gr(b.ly,b.ty):0)+'">'+(b.ly?sg(gr(b.ly,b.ty)):'Baru')+'</small></div></div>').join(''):'<div class="note-s">Tidak ada.</div>')+'</div>';
    const right='<div class="s-h3 a fade"><i></i>Item Private & Exclusive terlaris</div><table class="st it"><colgroup><col style="width:50%"><col style="width:13%"><col style="width:19%"><col style="width:18%"></colgroup><thead><tr><th>Item</th><th>Qty '+D.y+'<small class="lyh">'+(D.y-1)+'</small></th><th>Sales '+D.y+'<small class="lyh">'+(D.y-1)+'</small></th><th>Growth</th></tr></thead><tbody>'+
      it.map((x,k)=>'<tr class="a fade" style="--i:'+(3+k)+'"><td><div class="ell"><b>'+esc(x.n)+'</b></div><div class="note-s ell" style="margin:0">'+esc(x.b)+' · '+esc(title(x.c))+'</div></td><td>'+fu(x.qty)+'<div class="lyv">'+fu(x.qly)+'</div></td><td>'+rp(x.ty)+'<div class="lyv">'+rp(x.ly)+'</div></td><td>'+(x.ly?pl(gr(x.ly,x.ty)):'<span class="pl up2">Baru</span>')+'</td></tr>').join('')+'</tbody></table>'+
      (dn.length?'<div class="spot pulse a right" style="--i:12;margin-top:10px;padding:8px 12px"><div class="h"><b>PB/EB turun terbesar</b><span></span></div><div class="d">'+dn.map(x=>'<b>'+esc(x.n)+'</b> ('+rp(x.d)+')').join(' · ')+'</div></div>':'');
    return frame('Brand dan item Private & Exclusive · '+esc(scName),'<div class="cols" style="grid-template-columns:1fr 1.15fr">'+'<div>'+left+'</div><div>'+right+'</div></div>',i,n)}});
  // 3e 10 item per brand PB/EB (2 brand per slide)
  {const tops=X.pbBrands.slice().sort((a,b)=>b.ty-a.ty).slice(0,4);for(let g=0;g<tops.length;g+=2){const pair=tops.slice(g,g+2);
    S.push({t:'Item per brand PB/EB '+(g/2+1),h:(i,n)=>frame('Item andalan brand Private & Exclusive · '+esc(scName),'<div class="cols" style="grid-template-columns:'+(pair.length>1?'1fr 1fr':'1fr')+';gap:18px">'+pair.map((b,k)=>ibox(b,itemsOf(b.n,'s'),'s',k,[b.t==='Private Brand'?'PB':'EB',TBC[b.t]])).join('')+'</div>',i,n)})}}
  // 4 Master brand
  S.push({t:'Master brand',h:(i,n)=>{const up=X.brands.filter(b=>b.d>0).sort((a,b)=>b.d-a.d).slice(0,10),dn=X.brands.filter(b=>b.d<0).sort((a,b)=>a.d-b.d).slice(0,10);
    return frame('Brand yang naik dan yang turun · '+esc(scName),'<div class="cols"><div><div class="s-h3 a fade"><i></i>Brand yang paling banyak menambah penjualan</div>'+hbars(up,'#0e6b49')+'</div><div><div class="s-h3 a fade"><i></i>Brand yang paling menahan penjualan</div>'+hbars(dn,'#b4271c')+'</div></div>',i,n)}});
  // 4b 10 item per master brand: 2 brand naik & 2 brand turun terbesar
  {const up=X.brands.filter(b=>b.d>0).sort((a,b)=>b.d-a.d).slice(0,2),dn=X.brands.filter(b=>b.d<0).sort((a,b)=>a.d-b.d).slice(0,2);
    if(up.length)S.push({t:'Item brand naik',h:(i,n)=>frame('Item andalan dari brand yang paling naik · '+esc(scName),'<div class="cols" style="grid-template-columns:'+(up.length>1?'1fr 1fr':'1fr')+';gap:18px">'+up.map((b,k)=>ibox(b,itemsOf(b.n,'up'),'d',k)).join('')+'</div>',i,n)});
    if(dn.length)S.push({t:'Item brand turun',h:(i,n)=>frame('Item di balik brand yang paling turun · '+esc(scName),'<div class="cols" style="grid-template-columns:'+(dn.length>1?'1fr 1fr':'1fr')+';gap:18px">'+dn.map((b,k)=>ibox(b,itemsOf(b.n,'dn'),'d',k)).join('')+'</div>',i,n)})}
  // 5 Detail item
  S.push({t:'Detail item',h:(i,n)=>{const up=X.items.filter(x=>x.d>0).sort((a,b)=>b.d-a.d).slice(0,7),dn=X.items.filter(x=>x.d<0).sort((a,b)=>a.d-b.d).slice(0,7);
    const tbl=(a,k0)=>'<table class="st it"><colgroup><col style="width:50%"><col style="width:13%"><col style="width:19%"><col style="width:18%"></colgroup><thead><tr><th>Item</th><th>Qty '+D.y+'<small class="lyh">'+(D.y-1)+'</small></th><th>Sales '+D.y+'<small class="lyh">'+(D.y-1)+'</small></th><th>Selisih</th></tr></thead><tbody>'+
      (a.length?a.map((x,k)=>'<tr class="a fade" style="--i:'+(k0+k)+'"><td><div class="ell"><b>'+esc(x.n)+'</b></div><div class="note-s ell" style="margin:0">'+esc(x.no)+' · '+esc(x.b)+' · '+esc(title(x.c))+'</div></td><td>'+fu(x.qty)+'<div class="lyv">'+fu(x.qly)+'</div></td><td>'+rp(x.ty)+'<div class="lyv">'+rp(x.ly)+'</div></td><td class="'+cls(x.d)+'"><b>'+rp(x.d)+'</b></td></tr>').join(''):'<tr><td colspan="4">Tidak ada.</td></tr>')+'</tbody></table>';
    return frame('Item yang paling berpengaruh · '+esc(scName),'<div class="cols"><div><div class="s-h3 a fade"><i></i>Item yang paling melonjak</div>'+tbl(up,0)+'</div><div><div class="s-h3 a fade"><i></i>Item yang paling turun</div>'+tbl(dn,3)+'</div></div>',i,n)}});
  // 6 Spotlight item minus
  S.push({t:'Spotlight item minus',h:(i,n)=>{const dn=X.items.filter(x=>x.d<0).sort((a,b)=>a.d-b.d).slice(0,8);const totDn=X.items.filter(x=>x.d<0).reduce((a,x)=>a+x.d,0),nDn=X.items.filter(x=>x.d<0).length;
    const card=(x,k)=>'<div class="spot pulse a zoom" style="--i:'+k+';margin:0"><div class="h"><b class="wrap2">'+esc(x.n)+'</b><span>'+rp(x.d)+'</span></div><div class="d">'+esc(x.b)+' · '+esc(title(x.c))+' · '+esc(x.no)+'<br>Sales <b>'+rp(x.ly)+'</b> → <b>'+rp(x.ty)+'</b> ('+(x.ly?sg(gr(x.ly,x.ty)):'—')+') · Qty <b>'+fu(x.qly)+'</b> → <b>'+fu(x.qty)+'</b>'+(x.ty<=0?' · <span class="badge-min">TIDAK TERJUAL</span>':'')+'</div></div>';
    return frame('Item yang perlu segera kita cek · '+esc(scName),'<div class="a fade" style="display:flex;gap:14px;align-items:center;margin-bottom:14px"><span class="spot-tag" style="margin:0">'+nDn+' item turun</span><span class="note-s" style="margin:0;font-size:14px">Totalnya turun <b style="color:#b4271c">'+rp(totDn)+'</b>. Mari cek stok, display, harga, dan promonya.</span></div>'+
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px 18px">'+(dn.length?dn.map(card).join(''):'<div class="spot ok"><div class="h"><b>Tidak ada item minus</b></div></div>')+'</div>',i,n)}});
  // 7 Salesperson summary
  S.push({t:'Salesperson per zonasi',h:(i,n)=>{
    if(!SP.hasSch||!X.people.length) return frame('Kekuatan tim salesperson · '+esc(scName),'<div class="loading-s">Belum ada jadwal/target salesperson untuk bulan ini.</div>',i,n);
    const sum=ps=>{const o={n:ps.length,t:0,s:0,hit:0,low:0};ps.forEach(p=>{o.t+=p.target;o.s+=p.sales;if(p.ach>=100)o.hit++;if(p.ach<60)o.low++});o.a=o.t?o.s/o.t*100:null;return o};
    const all=sum(X.people);
    const bk=[[100,1e9,'≥ 100%','#0e6b49'],[80,100,'80–99%','#5fae8b'],[60,80,'60–79%','#e0a33a'],[-1,60,'< 60%','#b4271c']].map(b=>({l:b[2],c:b[3],v:X.people.filter(p=>p.ach>=b[0]&&p.ach<b[1]).length}));
    let body='<div class="tiles" style="grid-template-columns:repeat(5,1fr)">'+[['MPP bertarget',fu(all.n),'',all.n,'fu'],['Target MTD',rp(all.t),'',all.t,'rp'],['Sales salesperson',rp(all.s),'',all.s,'rp',1],['Achievement',pct(all.a),'',all.a,'pct'],['Capai ≥ 100%',all.hit+' / '+all.n,all.low+' orang < 60%']].map((t,k)=>'<div'+A(k,'zoom')+'><div class="tile'+(t[5]?' hl':'')+'"><div class="l">'+t[0]+'</div><div class="v '+(k===3?acls(t[3]):'')+'">'+(t[4]?cnt(t[3],t[4],t[1]):t[1])+'</div><div class="s">'+t[2]+'</div></div></div>').join('')+'</div>'+
      '<div class="a fade" style="--i:6;margin-top:16px"><div class="s-h3"><i></i>Sebaran achievement</div><div class="bucket">'+bk.filter(b=>b.v).map(b=>'<div class="grow" style="flex:'+b.v+';background:'+b.c+'">'+b.v+'</div>').join('')+'</div><div class="bleg">'+bk.map(b=>'<span><i style="background:'+b.c+'"></i>'+b.l+': '+b.v+' orang</span>').join('')+'</div></div>';
    if(SCOPE==='Toko'){
      body+='<table class="st a fade" style="--i:7;margin-top:14px"><thead><tr><th>Zona</th><th>MPP</th><th>Target</th><th>Sales</th><th>Ach.</th><th>≥ 100%</th><th>< 60%</th></tr></thead><tbody>'+
        ZONES.map(z=>{const o=sum(X.people.filter(p=>p.zona===z));return o.n?'<tr class="'+(o.a<60?'neg':'')+'"><td><b>'+z+'</b></td><td>'+o.n+'</td><td>'+rp(o.t)+'</td><td>'+rp(o.s)+'</td><td>'+apl(o.a)+'</td><td>'+o.hit+'</td><td class="'+(o.low?'dn2':'')+'"><b>'+o.low+'</b></td></tr>':''}).join('')+'</tbody></table>';
    }else{
      const all2=X.people.slice().sort((a,b)=>b.ach-a.ach);const show=all2.slice(0,30);const mx2=Math.max(100,...show.map(p=>p.ach));const colr=a=>a>=100?'#0e6b49':a>=80?'#5fae8b':a>=60?'#e0a33a':'#b4271c';
      body+='<div class="s-h3 a fade" style="--i:7;margin-top:12px"><i></i>Semua salesperson '+esc(SCOPE)+' (urut achievement)</div><div class="spl">'+show.map((p,k)=>'<div class="r2 a fade" style="--i:'+(8+k)+'"><span class="k">'+(k+1)+'</span><div style="min-width:0"><div class="n">'+esc(p.name)+' <small>· '+esc(title(p.cat))+'</small></div><div class="bw2"><i class="grow" style="--i:'+k+';width:'+Math.min(100,Math.round(100*p.ach/mx2))+'%;background:'+colr(p.ach)+'"></i></div></div><span class="v" style="color:'+colr(p.ach)+'">'+pct(p.ach)+'</span></div>').join('')+'</div>'+(all2.length>show.length?'<div class="note-s">+'+(all2.length-show.length)+' salesperson lainnya.</div>':'');
      
          }
    return frame('Kekuatan tim salesperson · '+esc(scName),body,i,n)}});
  // 8 Under perform < 60%
  S.push({t:'Salesperson < 60%',h:(i,n)=>{
    const low=X.people.filter(p=>p.ach<LOWT*100).sort((a,b)=>a.ach-b.ach);
    if(!SP.hasSch) return frame('Rekan yang perlu dukungan (di bawah 60%) · '+esc(scName),'<div class="loading-s">Belum ada jadwal/target salesperson untuk bulan ini.</div>',i,n);
    if(!low.length) return frame('Rekan yang perlu dukungan (di bawah 60%) · '+esc(scName),'<div class="spot ok a zoom"><div class="h"><b>Tidak ada rekan di bawah 60%</b><span>✓</span></div><div class="d">Semua rekan salesperson sudah di atas 60% target. Terima kasih, tim!</div></div>',i,n);
    const show=low.slice(0,12);
    return frame('Rekan yang perlu dukungan (di bawah 60%) · '+esc(scName),'<div class="a fade" style="display:flex;gap:14px;align-items:center;margin-bottom:12px"><span class="spot-tag" style="margin:0">'+low.length+' rekan perlu dukungan</span><span class="note-s" style="margin:0;font-size:13.5px">Garis tegak = batas 60%. "Perlu/hari" = kekurangan target sampai akhir bulan dibagi sisa hari kerja terjadwal.</span></div>'+
      '<div class="spg">'+show.map((p,k)=>{const need=p.remW?Math.max(0,p.fullTarget-p.sales)/p.remW:null;return '<div class="spc a '+(k%2?'right':'left')+'" style="--i:'+k+'"><div class="rk">'+(k+1)+'</div><div style="min-width:0"><div class="nm">'+esc(p.name)+'</div><div class="sb">'+esc((SCOPE==='Toko'?p.zona+' · ':'')+title(p.cat))+' · '+rp(p.sales)+' / '+rp(p.target)+(need!=null?' · perlu '+rp(need)+'/hari ('+p.remW+' hari)':'')+'</div><div class="pb"><i class="grow" style="--i:'+k+';width:'+Math.min(100,Math.max(1,p.ach))+'%"></i><u></u></div></div><div class="vv"><b>'+pct(p.ach)+'</b><small>kurang '+rp(p.target-p.sales)+'</small></div></div>'}).join('')+'</div>'+
      (low.length>show.length?'<div class="note-s" style="margin-top:8px">+'+(low.length-show.length)+' salesperson lainnya di bawah 60% (lihat dashboard salesperson).</div>':''),i,n)}});
  // 9 Plan
  S.push({t:'Plan',h:(i,n)=>{const p=PLAN[SCOPE];const lines=(p&&p.text?p.text:'').split('\n').map(s=>s.replace(/^[-•*]\s*/,'').trim()).filter(Boolean);
    const facts=keyFacts(X);
    return frame('Langkah kita berikutnya · '+esc(scName),'<div class="cols" style="grid-template-columns:1fr 1.35fr"><div class="box a left"><div class="s-h3"><i></i>Yang kita lihat dari data</div><ul>'+facts.map((x,k)=>'<li class="a fade" style="--i:'+(k+1)+'">'+x+'</li>').join('')+'</ul></div>'+
      '<div class="box navy a right plan-col" style="--i:1"><div class="s-h3"><i></i>Rencana kita · '+esc(SCOPE==='Toko'?'Seluruh toko':SCOPE)+(p&&p.text&&!p.preview?'':'<span class="draft">'+(p&&p.preview?'Pratinjau':'Belum diisi')+'</span>')+'</div>'+(lines.length?'<ul>'+lines.map((x,k)=>'<li class="a fade" style="--i:'+(k+2)+'">'+esc(x)+'</li>').join('')+'</ul>':'<div class="note-s a fade" style="--i:2;color:#c9d6ea;margin:4px 0 12px">Rencana untuk '+esc(SCOPE==='Toko'?'seluruh toko':SCOPE)+' bulan ini belum ditulis. '+(CAN_WRITE?'<b>Klik kotak ini</b> atau tombol <b>Edit plan</b> untuk menulisnya; isinya tersimpan otomatis.':'Team Leader akan mengisinya lewat tombol <b>Edit plan</b>.')+'</div><ol class="plan-blank">'+[1,2,3,4,5].map(k=>'<li class="a fade" style="--i:'+(k+2)+'"></li>').join('')+'</ol>')+
      (p&&p.by&&!p.preview?'<div class="note-s" style="color:#a9b9d3;margin-top:10px">Disimpan oleh '+esc(p.by)+(p.at?' · '+esc(String(p.at).slice(0,16).replace('T',' ')):'')+'</div>':'')+'</div></div>',i,n)}});
  // 10 Penutup
  S.push({t:'Penutup',h:(i,n)=>{const low=X.people.filter(p=>p.ach<60).length;const neg=X.cats.filter(c=>c.ty<c.ly);
    const remDays=Math.max(0,D.dim-+D.to.slice(8));const need=remDays?(X.T.budM-X.T.ty)/remDays:null;
    return '<div class="slide s-cover closing"><div class="blob" style="width:460px;height:460px;left:-120px;top:-160px;background:#5a8ee0"></div><div class="blob b2" style="width:340px;height:340px;right:-80px;bottom:-120px;background:#f5a800"></div><canvas class="confetti" width="1280" height="720" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"></canvas>'+
      '<div class="c-in" style="top:80px"><div'+A(0,'fade')+'><div class="c-badge"><i>PCN</i>Penutup · '+esc(scName)+'</div></div>'+
      '<div'+A(1,'zoom')+'><div class="close-big" style="margin:22px 0 12px">Terima kasih,<br>tim '+esc(scName)+'!</div></div>'+
      '<div'+A(2)+'><div class="c-sub">'+(X.ach>=100?'Target bulan ini sudah tercapai. Terima kasih atas kerja kerasnya, ayo jaga ritme sampai akhir bulan!':'Masih ada '+remDays+' hari lagi. Dengan rata-rata '+rp(need)+' per hari, budget bulan ini ('+rp(X.T.budM)+') bisa kita kejar bersama.')+'</div></div></div>'+
      '<div class="c-stats" style="grid-template-columns:1fr;bottom:80px"><div class="take">'+
      '<div'+A(3,'zoom')+'><b class="'+cls(X.g)+'">'+cnt(X.g,'sg',sg(X.g))+'</b>Growth MTD vs '+(D.y-1)+'</div>'+
      '<div'+A(4,'zoom')+'><b class="'+(X.ach>=100?'up2':'dn2')+'">'+cnt(X.ach,'pct',pct(X.ach))+'</b>Achievement budget MTD</div>'+
      '<div'+A(5,'zoom')+'><b>'+(neg.length?neg.length+' kategori':'0 kategori')+' · '+low+' SP</b>Fokus: kategori minus & salesperson < 60%</div>'+
      '</div></div><div class="s-foot" style="color:#a9b9d3;border:0;bottom:18px"><span></span><span class="pg" style="color:#fff">'+(i+1)+' / '+n+'</span></div></div>'},fx:'confetti'});
  // Agenda & ringkasan eksekutif
  S.push({t:'Agenda',h:(i,n)=>frame('Yang akan kita bahas · '+esc(scName),window.DECK?DECK.agendaBody(SLIDES):'',i,n)});
  S.push({t:'Ringkasan eksekutif',h:(i,n)=>{
    const good=[],bad=[];const cs=X.cats.filter(c=>c.ly);
    if(X.g!=null)(X.g>=0?good:bad).push('Penjualan bulan ini '+(X.g>=0?'naik':'turun')+' <b>'+sg(X.g)+'</b> dibanding tahun lalu, sekarang <b>'+rp(X.T.ty)+'</b>.');
    if(X.ach!=null)(X.ach>=100?good:bad).push(X.T.ty>=X.T.bud?'Budget sampai hari ini tercapai <b>'+pct(X.ach)+'</b>, lebih '+rp(X.T.ty-X.T.bud)+'.':'Budget sampai hari ini baru <b>'+pct(X.ach)+'</b>, masih kurang '+rp(X.T.bud-X.T.ty)+'.');
    const cu=cs.filter(c=>c.ty>=c.ly).sort((a,b)=>(b.ty-b.ly)-(a.ty-a.ly)).slice(0,2);if(cu.length)good.push('Paling mendorong: '+cu.map(c=>'<b>'+esc(title(c.n))+'</b> (+'+rp(c.ty-c.ly)+')').join(', ')+'.');
    const cd=cs.filter(c=>c.ty<c.ly).sort((a,b)=>(a.ty-a.ly)-(b.ty-b.ly));if(cd.length)bad.push('Masih di bawah tahun lalu: '+cd.slice(0,3).map(c=>'<b>'+esc(title(c.n))+'</b> ('+sg(gr(c.ly,c.ty))+')').join(', ')+'.');
    const bu=X.brands.filter(b=>b.d>0).sort((a,b)=>b.d-a.d)[0],bd=X.brands.filter(b=>b.d<0).sort((a,b)=>a.d-b.d)[0];
    if(bu)good.push('<b>'+esc(bu.n)+'</b> jadi brand dengan kenaikan terbesar (+'+rp(bu.d)+').');if(bd)bad.push('<b>'+esc(bd.n)+'</b> paling banyak turun ('+rp(bd.d)+').');
    const pb=X.tb.get('Private Brand');if(pb&&pb.ty){const sh=X.detTot?pb.ty/X.detTot*100:null;(pb.ly&&pb.ty<pb.ly?bad:good).push('Private Brand <b>'+rp(pb.ty)+'</b> (kontribusi '+pct(sh)+(pb.ly?', '+sg(gr(pb.ly,pb.ty)):'')+').')}
    const nDn=X.items.filter(x=>x.d<0).length;if(nDn)bad.push('Ada <b>'+nDn+'</b> item yang penjualannya turun dari tahun lalu; yang paling mendesak ada di slide item.');
    if(SP.hasSch&&X.people.length){const hi=X.people.filter(p=>p.ach>=100).length,lo=X.people.filter(p=>p.ach<60).length;if(hi)good.push('<b>'+hi+'</b> dari '+X.people.length+' rekan salesperson sudah mencapai target. Keren!');if(lo)bad.push('<b>'+lo+'</b> rekan salesperson masih di bawah 60% target dan butuh pendampingan.')}
    const remDays=Math.max(0,D.dim-+D.to.slice(8));if(X.T.budM>X.T.ty&&remDays)bad.push('Masih ada <b>'+rp(X.T.budM-X.T.ty)+'</b> yang perlu dikejar dalam '+remDays+' hari, kira-kira '+rp((X.T.budM-X.T.ty)/remDays)+' per hari.');
    const li=(a,icn)=>a.map(x=>'<li>'+(window.DECK?DECK.ic(icn):'')+'<span>'+x+'</span></li>').join('');
    return frame('Gambaran singkat · '+esc(scName),'<div class="tiles" style="grid-template-columns:repeat(4,1fr)">'+
      '<div'+A(0,'zoom')+'><div class="tile hl"><div class="l">Sales MTD</div><div class="v">'+cnt(X.T.ty,'rp',rp(X.T.ty))+'</div><div class="s">'+(D.y-1)+': '+rp(X.T.ly)+'</div></div></div>'+
      '<div'+A(1,'zoom')+'><div class="tile"><div class="l">Growth</div><div class="v '+cls(X.g)+'">'+cnt(X.g,'sg',sg(X.g))+'</div><div class="s">Selisih '+rp(X.T.ty-X.T.ly)+'</div></div></div>'+
      '<div'+A(2,'zoom')+'><div class="tile"><div class="l">Achievement budget</div><div class="v">'+cnt(X.ach,'pct',pct(X.ach))+'</div><div class="s">Budget MTD '+rp(X.T.bud)+'</div></div></div>'+
      '<div'+A(3,'zoom')+'><div class="tile"><div class="l">Kategori tumbuh</div><div class="v">'+cs.filter(c=>c.ty>=c.ly).length+' / '+cs.length+'</div><div class="s">'+cd.length+' kategori minus</div></div></div></div>'+
      '<div class="exs"><div class="bx good a left" style="--i:4"><h4>'+(window.DECK?DECK.ic('up'):'')+'Kabar baik</h4><ul>'+li(good,'check')+'</ul></div><div class="bx bad a right" style="--i:5"><h4>'+(window.DECK?DECK.ic('alert'):'')+'Yang perlu kita perbaiki</h4><ul>'+(bad.length?li(bad,'alert'):'<li><span>Tidak ada yang mengkhawatirkan di periode ini.</span></li>')+'</ul></div></div>',i,n)}});
  SLIDES=window.DECK?DECK.organize(S):S;
}
function keyFacts(X){
  const o=['Penjualan bulan ini sudah <b>'+rp(X.T.ty)+'</b>, '+(X.g>=0?'naik':'turun')+' <b class="'+cls(X.g)+'">'+sg(X.g)+'</b> dari tahun lalu.'];
  if(X.ach!=null)o.push('Budget sampai hari ini tercapai <b>'+pct(X.ach)+'</b>, '+(X.T.ty>=X.T.bud?'lebih ':'masih kurang ')+'<b>'+rp(Math.abs(X.T.ty-X.T.bud))+'</b>.');
  const neg=X.cats.filter(c=>c.ty<c.ly);o.push(neg.length?'Kategori yang masih turun: '+neg.map(c=>'<b>'+esc(title(c.n))+'</b> ('+sg(gr(c.ly,c.ty))+')').join(', ')+'.':'Semua kategori lebih baik dari tahun lalu.');
  const dn=X.items.filter(x=>x.d<0).sort((a,b)=>a.d-b.d)[0];if(dn)o.push('Item yang paling turun: <b>'+esc(dn.n)+'</b> ('+rp(dn.d)+').');
  const low=X.people.filter(p=>p.ach<60);if(SP.hasSch)o.push('<b>'+low.length+'</b> dari '+X.people.length+' rekan salesperson masih di bawah 60% target.');
  return o;
}
function autoPlan(X){
  const L=[];const remDays=Math.max(0,D.dim-+D.to.slice(8));
  if(X.T.budM>X.T.ty&&remDays)L.push('Kita kejar sisa budget '+rp(X.T.budM-X.T.ty)+' dalam '+remDays+' hari ke depan, kira-kira '+rp((X.T.budM-X.T.ty)/remDays)+' per hari.');
  X.cats.filter(c=>c.ty<c.ly).sort((a,b)=>(a.ty-a.ly)-(b.ty-b.ly)).slice(0,2).forEach(c=>{const bd=D.brands.filter(b=>b.c===c.n&&b.ty<b.ly).sort((a,b)=>(a.ty-a.ly)-(b.ty-b.ly)).slice(0,2).map(b=>b.b);
    L.push('Bangkitkan lagi '+title(c.n)+' ('+sg(gr(c.ly,c.ty))+'): cek stok, tampilan display, dan harga '+(bd.join(' & ')||'brand utama')+'.')});
  const it=X.items.filter(x=>x.d<0).sort((a,b)=>a.d-b.d).slice(0,3).map(x=>x.n);if(it.length)L.push('Cek item yang turun ('+it.join('; ')+'): pastikan stoknya ada, harganya bersaing, dan pertimbangkan promo.');
  const low=X.people.filter(p=>p.ach<60).sort((a,b)=>a.ach-b.ach);if(low.length)L.push('Dampingi '+low.length+' rekan salesperson yang masih di bawah 60% (terutama '+low.slice(0,3).map(p=>p.name).join(', ')+'); Team Leader cek target hariannya bersama.');
  const up=X.brands.filter(b=>b.d>0).sort((a,b)=>b.d-a.d).slice(0,2).map(b=>b.n);if(up.length)L.push('Jaga momentum '+up.join(' dan ')+': pastikan item terlarisnya selalu tersedia.');
  L.push('Kita evaluasi bersama setiap Sabtu (cut off KPI Commercial) dan perbarui rencana ini.');
  return L.join('\n');
}

/* ---------- animasi ---------- */
const FMT={rp,pct,sg:v=>sg(v),fu,bsz};
function animate(root){
  if(!ANIM)return;
  root.querySelectorAll('[data-cnt]').forEach(el=>{const v=parseFloat(el.dataset.cnt);if(!isFinite(v))return;const f=FMT[el.dataset.f]||fu;const t0=performance.now(),dur=1300,delay=350;
    const step=t=>{const k=Math.min(1,Math.max(0,(t-t0-delay)/dur));const e=1-Math.pow(1-k,3);el.textContent=f(v*e);if(k<1&&el.isConnected)requestAnimationFrame(step)};requestAnimationFrame(step)});
}
// Konfeti buatan sendiri (canvas), tanpa skrip dari CDN agar tidak diblokir browser/jaringan kantor.
function confetti(root){
  if(!ANIM)return;const cv=root.querySelector('canvas.confetti');if(!cv||!cv.getContext)return;const ctx=cv.getContext('2d');const W=cv.width,H=cv.height;
  const colors=['#f5a800','#ffffff','#7ee0ab','#5a8ee0','#ffd77a'];const P=[];
  for(let k=0;k<160;k++){const left=k%2===0;P.push({x:left?0:W,y:H*0.72,vx:(left?1:-1)*(4+Math.random()*9),vy:-(9+Math.random()*10),g:.32+Math.random()*.12,w:6+Math.random()*7,h:8+Math.random()*10,r:Math.random()*6.28,vr:(Math.random()-.5)*.35,c:colors[k%colors.length],d:Math.random()*600})}
  const t0=performance.now();
  (function frame(t){if(!cv.isConnected)return;const el=t-t0;ctx.clearRect(0,0,W,H);let alive=0;
    P.forEach(p=>{if(el<p.d){alive++;return}p.vy+=p.g;p.vx*=.992;p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;if(p.y<H+40){alive++;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.r);ctx.fillStyle=p.c;ctx.fillRect(-p.w/2,-p.h/2,p.w,p.h*Math.abs(Math.cos(p.r*2)));ctx.restore()}});
    if(alive&&el<6000)requestAnimationFrame(frame);else ctx.clearRect(0,0,W,H)})(t0);
}

/* ---------- tampilan ---------- */
function shell(){
  const el=$('mtd-ppt');
  el.innerHTML='<div class="ppt-bar"><span class="t">Presentasi MTD</span>'+
    '<select id="mp-zona" aria-label="Pilih zonasi"><option value="Toko">Seluruh toko</option>'+ZONES.map(z=>'<option>'+z+'</option>').join('')+'</select>'+
    '<select id="mp-month" aria-label="Pilih bulan">'+MONTHS.map(m=>'<option value="'+m+'">'+MONL[+m.slice(5)-1]+' '+m.slice(0,4)+'</option>').join('')+'</select>'+
    '<label class="per">s/d <input type="date" id="mp-to" style="font:inherit;font-size:12.5px;padding:4px 6px;border-radius:8px;border:1px solid rgba(255,255,255,.3);background:#13284a;color:#fff;color-scheme:dark"></label>'+
    '<span class="sp"></span><span class="fsz"><button type="button" class="pbtn" id="mp-fs-" title="Perkecil teks">A−</button><button type="button" class="pbtn" id="mp-fs+" title="Perbesar teks">A+</button></span><button type="button" class="pbtn" id="mp-anim"></button>'+
    '<button type="button" class="pbtn" id="mp-prev" aria-label="Slide sebelumnya">‹</button><span class="ppt-count" id="mp-count"></span><button type="button" class="pbtn" id="mp-next" aria-label="Slide berikutnya">›</button>'+
    '<button type="button" class="pbtn" id="mp-tedit" hidden title="Ubah judul dan teks langsung di slide">Edit teks</button><button type="button" class="pbtn" id="mp-edit" hidden>Edit plan</button><button type="button" class="pbtn" id="mp-full">Layar penuh</button><button type="button" class="pbtn amber" id="mp-print">Cetak / PDF</button><button type="button" class="pbtn" id="mp-close">Tutup</button></div>'+
    '<div class="ppt-tedit" id="mp-tbar" hidden><b>Mode edit teks</b><span>Klik judul atau teks di slide untuk mengubahnya, tekan Enter kalau sudah. Tersimpan otomatis untuk <span id="mp-tz"></span>.</span><button type="button" class="pbtn" id="mp-treset">Kembalikan teks asli slide ini</button><span id="mp-tmsg"></span></div>'+
    '<div class="ppt-main"><nav class="ppt-thumbs" id="mp-thumbs" aria-label="Daftar slide"></nav><div class="ppt-stage" id="mp-stage"></div></div>'+
    '<div class="ppt-edit" id="mp-editbox" hidden><div class="row"><b style="color:#fff">Plan berikutnya · <span id="mp-ez"></span> · <span id="mp-em"></span></b><span>Tulis satu poin per baris. Isian tersimpan otomatis per zonasi.</span></div><textarea id="mp-text" placeholder="Contoh:&#10;Cek stok dan display item yang turun di zona ini&#10;Dampingi rekan yang masih di bawah 60% target"></textarea><div class="row"><button type="button" class="pbtn amber" id="mp-save">Simpan plan</button><button type="button" class="pbtn" id="mp-auto">Pakai contoh dari data</button><button type="button" class="pbtn" id="mp-cancel">Tutup editor</button><span id="mp-emsg"></span></div></div>'+
    '<div class="pprint" id="mp-print-area"></div>';
  $('mp-zona').value=SCOPE;$('mp-month').value=MONTH;$('mp-to').value=TO;
  $('mp-zona').addEventListener('change',async e=>{if(saveT)await savePlan(SCOPE);if(txtT)await saveTxt(SCOPE,MONTH);SCOPE=e.target.value;tzLbl();IDX=0;EDIT=false;openEditor();refresh()});
  $('mp-month').addEventListener('change',async e=>{if(txtT)await saveTxt(SCOPE,MONTH);MONTH=e.target.value;const y=+MONTH.slice(0,4),m=+MONTH.slice(5);TO=MONTH+'-'+pad(lastDay(y,m));await reload()});
  $('mp-to').addEventListener('change',async e=>{const v=e.target.value;if(!v)return;if(txtT)await saveTxt(SCOPE,MONTH);MONTH=v.slice(0,7);TO=v;await reload()});
  $('mp-prev').addEventListener('click',()=>go(IDX-1));$('mp-next').addEventListener('click',()=>go(IDX+1));
  $('mp-close').addEventListener('click',close);
  $('mp-full').addEventListener('click',()=>toggleFull($('mtd-ppt'),$('mp-full')));
  $('mp-print').addEventListener('click',printDeck);
  $('mp-anim').addEventListener('click',()=>{ANIM=!ANIM;animBtn();draw()});animBtn();
  $('mp-fs-').addEventListener('click',()=>{FS=Math.max(.8,+(FS-.1).toFixed(2));draw(true)});$('mp-fs+').addEventListener('click',()=>{FS=Math.min(1.4,+(FS+.1).toFixed(2));draw(true)});
  $('mp-thumbs').addEventListener('click',e=>{const b=e.target.closest('button[data-i]');if(b)go(+b.dataset.i)});
  $('mp-edit').hidden=!CAN_WRITE;$('mp-tedit').hidden=!CAN_WRITE;
  $('mp-tedit').addEventListener('click',async()=>{if(TEDIT&&txtT)await saveTxt(SCOPE,MONTH);TEDIT=!TEDIT;$('mp-tedit').classList.toggle('on',TEDIT);$('mp-tedit').textContent=TEDIT?'Selesai edit teks':'Edit teks';$('mp-tbar').hidden=!TEDIT;tzLbl();$('mp-tmsg').textContent='';draw(true)});
  $('mp-treset').addEventListener('click',()=>{const m=TXT[SCOPE];if(m&&m[skey(IDX)]){delete m[skey(IDX)];queueTxt(true)}draw(true)});
  $('mp-edit').addEventListener('click',()=>{EDIT=!EDIT;openEditor()});
  $('mp-cancel').addEventListener('click',async()=>{if(saveT)await savePlan(SCOPE);EDIT=false;openEditor()});
  $('mp-auto').addEventListener('click',()=>{$('mp-text').value=autoPlan(scopeData(SCOPE));$('mp-text').dispatchEvent(new Event('input'))});
  $('mp-save').addEventListener('click',savePlan);
  $('mp-text').addEventListener('input',()=>{PLAN[SCOPE]=Object.assign({},PLAN[SCOPE]||{},{text:$('mp-text').value,preview:true});clearTimeout(saveT);$('mp-emsg').textContent='Menyimpan otomatis…';const sc0=SCOPE;saveT=setTimeout(()=>savePlan(sc0),1200);if(SLIDES[IDX]&&SLIDES[IDX].t==='Plan')draw(true)});
  new ResizeObserver(()=>fit()).observe($('mp-stage'));
}
/* ---------- edit teks langsung di slide (per bulan per zonasi: dataset 'mtdtxt:YYYY-MM:<zona>') ---------- */
let TXT={},TEDIT=false,txtT=null;
function tzLbl(){const e=$('mp-tz');if(e)e.textContent=(SCOPE==='Toko'?'seluruh toko':SCOPE)+(D?' · '+MONL[D.m-1]+' '+D.y:'')}
function planClick(sl){const pc=sl.querySelector('.plan-col');if(!pc||!CAN_WRITE)return;pc.classList.add('plan-click');pc.title='Klik untuk menulis atau mengubah plan';pc.addEventListener('click',()=>{if(!EDIT){EDIT=true;openEditor()}setTimeout(()=>{const t=$('mp-text');if(t)t.focus()},50)})}
function skey(i){const t=SLIDES[i].t==='Plan'?'Plan v2':SLIDES[i].t; /* v2: kotak plan tidak lagi ikut edit teks */let k=0;for(let j=0;j<i;j++)if(SLIDES[j].t===t)k++;return t+(k?'#'+k:'')}
function txtChange(key,ek,v,commit,sl){
  const m=TXT[SCOPE]||(TXT[SCOPE]={});const x=m[key]||(m[key]={});
  if(v)x[ek]=v;else delete x[ek];if(!Object.keys(x).length)delete m[key];
  queueTxt(commit);if(commit&&sl&&sl.isConnected)DECK.fit(sl,FS);
}
function queueTxt(now){clearTimeout(txtT);const sc0=SCOPE,mo=MONTH;$('mp-tmsg').textContent='Menyimpan otomatis…';txtT=setTimeout(()=>saveTxt(sc0,mo),now?150:1200)}
async function saveTxt(sc,mo){
  clearTimeout(txtT);txtT=null;const m=TXT[sc]||{},ds='mtdtxt:'+mo+':'+sc;
  try{const r=Object.keys(m).length?await sb().from('store_ytd_review').upsert({store_code:STORE,dataset:ds,rows:[{map:m,by:ME,at:new Date().toISOString()}],period:mo},{onConflict:'store_code,dataset'}):await sb().from('store_ytd_review').delete().eq('store_code',STORE).eq('dataset',ds);
    if(r.error)throw r.error;if($('mp-tmsg'))$('mp-tmsg').textContent='Tersimpan '+new Date().toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'})+'.'}
  catch(e){if($('mp-tmsg'))$('mp-tmsg').textContent='Gagal menyimpan: '+((e&&e.message)||e)}
}
function animBtn(){$('mp-anim').textContent='Animasi: '+(ANIM?'aktif':'mati')}
function openEditor(){
  const box=$('mp-editbox');if(!box)return;box.hidden=!EDIT;$('mp-edit').textContent=EDIT?'Tutup editor':'Edit plan';
  if(EDIT&&D){$('mp-ez').textContent=SCOPE==='Toko'?'Seluruh toko':SCOPE;$('mp-em').textContent=MONL[D.m-1]+' '+D.y;const p=PLAN[SCOPE];$('mp-text').value=p&&p.text?p.text:'';$('mp-emsg').textContent='';const pi=SLIDES.findIndex(s=>s.t==='Plan');if(pi>=0)go(pi)}
  else{const p=PLAN[SCOPE];if(p&&p.preview){if(p.saved!=null)PLAN[SCOPE]={text:p.saved,by:p.by,at:p.at,saved:p.saved};else delete PLAN[SCOPE]}if(D)draw(true)}
  fit();
}
async function savePlan(scArg){
  clearTimeout(saveT);saveT=null;const SC0=typeof scArg==='string'?scArg:SCOPE;if(SC0!==SCOPE)return;
  const t=$('mp-text').value.trim();$('mp-emsg').textContent='Menyimpan…';const ds='mtdplan:'+MONTH+':'+SCOPE;
  try{const row={store_code:STORE,dataset:ds,rows:[{text:t,by:ME,at:new Date().toISOString()}],period:MONTH};
    const r=t?await sb().from('store_ytd_review').upsert(row,{onConflict:'store_code,dataset'}):await sb().from('store_ytd_review').delete().eq('store_code',STORE).eq('dataset',ds);
    if(r.error)throw r.error;if(t)PLAN[SCOPE]={text:t,by:ME,at:row.rows[0].at,saved:t};else delete PLAN[SCOPE];$('mp-emsg').textContent='Tersimpan otomatis '+new Date().toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'})+'.';draw(true)}
  catch(e){$('mp-emsg').textContent='Gagal menyimpan: '+((e&&e.message)||e)}
}
function draw(quiet){
  const st=$('mp-stage');if(!st)return;
  if(LOADING||!D){st.innerHTML='<div class="slide"><div class="loading-s">Memuat data MTD…</div></div>';fit();return}
  if(!SLIDES.length)return;IDX=Math.max(0,Math.min(IDX,SLIDES.length-1));
  st.innerHTML=SLIDES[IDX].h(IDX,SLIDES.length);const sl=st.querySelector('.slide');if(window.DECK){DECK.decorate(sl);DECK.meta(sl,SLIDES[IDX].sec,IDX,SLIDES.length);DECK.ed.apply(sl,(TXT[SCOPE]||{})[skey(IDX)]);planClick(sl);if(TEDIT){const k=skey(IDX);DECK.ed.on(sl,(ek,v,c)=>txtChange(k,ek,v,c,sl))}DECK.fit(sl,FS);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{if(sl.isConnected)DECK.fit(sl,FS)})}
  if(ANIM&&!quiet&&!TEDIT){sl.classList.add('anim','enter');animate(sl);if(SLIDES[IDX].fx==='confetti')setTimeout(()=>confetti(sl),900)}
  $('mp-count').textContent=(IDX+1)+' / '+SLIDES.length;$('mp-prev').disabled=IDX===0;$('mp-next').disabled=IDX===SLIDES.length-1;
  $('mp-thumbs').innerHTML=SLIDES.map((s,i)=>'<button type="button" data-i="'+i+'" aria-current="'+(i===IDX)+'"><b>'+(i+1)+'. '+s.t+'</b>'+esc(s.sec||'')+'</button>').join('');
  fit();
}
function fit(){const st=$('mp-stage');if(!st)return;const sl=st.querySelector('.slide');if(!sl)return;const k=Math.min((st.clientWidth-32)/1280,(st.clientHeight-32)/720);sl.style.transform='translate(-50%,-50%) scale('+Math.max(.1,k)+')'}
function go(i){IDX=i;draw()}
function refresh(){build();draw()}
async function reload(){try{await load();$('mp-to').value=TO;refresh()}catch(e){LOADING=false;$('mp-stage').innerHTML='<div class="slide"><div class="loading-s">Gagal memuat data: '+esc((e&&e.message)||e)+'</div></div>';fit()}}
async function open(){
  OPEN=true;document.body.style.overflow='hidden';const el=$('mtd-ppt');el.hidden=false;
  el.innerHTML='<div class="ppt-bar"><span class="t">Presentasi MTD</span><span class="per">Memuat…</span><span class="sp"></span><button type="button" class="pbtn" id="mp-close0">Tutup</button></div>';$('mp-close0').addEventListener('click',close);
  try{if(!MONTHS.length)await initMeta();shell();await reload()}catch(e){el.querySelector('.per')&&(el.querySelector('.per').textContent='Gagal memuat: '+((e&&e.message)||e))}
}
function close(){if(txtT)saveTxt(SCOPE,MONTH);OPEN=false;EDIT=false;TEDIT=false;if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});{const el=$('mtd-ppt');el.classList.remove('focus');const h=el.querySelector('.focus-hint');if(h)h.remove()}$('mtd-ppt').hidden=true;document.body.style.overflow=''}
async function printDeck(){
  const btn=$('mp-print');btn.disabled=true;
  $('mp-print-area').innerHTML=SLIDES.map((s,i)=>s.h(i,SLIDES.length)).join('');
  if(window.DECK){const pa=$('mp-print-area');pa.style.cssText='display:block;position:fixed;left:-30000px;top:0';pa.querySelectorAll('.slide').forEach((x,j)=>{DECK.decorate(x);DECK.meta(x,SLIDES[j]&&SLIDES[j].sec,j,SLIDES.length);if(SLIDES[j])DECK.ed.apply(x,(TXT[SCOPE]||{})[skey(j)]);DECK.fit(x,FS)});pa.style.cssText=''}
  document.body.classList.add('printing-ppt');let ps=document.getElementById('mp-page');if(!ps){ps=document.createElement('style');ps.id='mp-page';document.head.appendChild(ps)}ps.textContent='@page{size:1280px 720px;margin:0}';
  const done=()=>{document.body.classList.remove('printing-ppt');ps.textContent='';btn.disabled=false;window.removeEventListener('afterprint',done)};
  window.addEventListener('afterprint',done);setTimeout(()=>{window.print();setTimeout(done,1500)},300);
}
document.addEventListener('keydown',e=>{if(!OPEN||(e.target.closest&&e.target.closest('textarea,input,select,[contenteditable]')))return;
  if(e.key==='ArrowRight'||e.key==='PageDown'||e.key===' '){e.preventDefault();if(IDX<SLIDES.length-1)go(IDX+1)}
  else if(e.key==='ArrowLeft'||e.key==='PageUp'){e.preventDefault();if(IDX>0)go(IDX-1)}
  else if(e.key==='Escape'&&!document.fullscreenElement){const el=$('mtd-ppt');if(el.classList.contains('focus')){el._exitFocus?el._exitFocus():el.classList.remove('focus')}else close()}});
const btn=$('open-mtd-ppt');if(btn)btn.addEventListener('click',open);
window.MTD_PPT={open,close};
})();
