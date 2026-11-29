// Monitoring Penjualan YTD, MITRA10 Percetakan Negara (10005). Membaca rekap dari tabel store_ytd_review (bulanan, kategori, brand, tipe_brand).
(function(){
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const STORE='10005';
const dec=(n,d)=>Math.abs(n).toFixed(d).replace('.',',');
const fu=n=>Math.round(n).toLocaleString('id-ID');
const rp=n=>{if(n==null||!isFinite(n))return '—';const s=n<0?'−':'';const a=Math.abs(n);
  return s+(a>=1e9?'Rp '+dec(a/1e9,2)+' M':a>=1e6?'Rp '+dec(a/1e6,1)+' jt':'Rp '+fu(a))};
const bsz=n=>n==null||!isFinite(n)?'—':'Rp '+dec(n/1e6,2)+' jt';
const pct=n=>n==null||!isFinite(n)?'—':dec(n,1).replace(/^/,n<0?'−':'')+'%';
const gr=(a,b)=>a?(b/a-1)*100:null;
const sg=(v,u)=>v==null||!isFinite(v)?'—':(v>0?'+':v<0?'−':'')+dec(v,1)+(u||'%');
const gc=v=>v==null||!isFinite(v)?'':v>=0?'up':'dn';
const ac=v=>v==null?'':v>=100?'up':v>=95?'wr':'dn';
const gpill=(v,u)=>'<span class="pill '+gc(v)+'">'+sg(v,u)+'</span>';
const apill=v=>v==null?'<span class="hint">Belum ada budget</span>':'<span class="pill '+ac(v)+'">'+pct(v)+'</span>';
const title=s=>String(s).toLowerCase().replace(/(^|\s)\S/g,c=>c.toUpperCase());
const sum=(a,k)=>a.reduce((x,r)=>x+(+r[k]||0),0);

let D={bulanan:[],kategori:[],brand:[],tipe_brand:[]}, PERIOD='', SELK=null;
const YC=2026, YL=2025;

function render(){
  const B=D.bulanan;
  if(!B.length){$('lead').textContent='Belum ada data YTD.';return}
  $('period').textContent='1 Jan – '+(PERIOD.split('-').pop()||'').trim()+' · '+YC+' vs '+YL+' · Sales exclude tax';
  $('lg-cur').textContent=YC;$('lg-ly').textContent=YL;
  const S25=sum(B,'sales_2025'),S26=sum(B,'sales_2026'),BU=sum(B,'budget_2026'),T25=sum(B,'traffic_2025'),T26=sum(B,'traffic_2026'),I25=sum(B,'invoice_2025'),I26=sum(B,'invoice_2026');
  const bs25=S25/I25,bs26=S26/I26,e25=I25/T25*100,e26=I26/T26*100,ach=S26/BU*100,g=gr(S25,S26);
  const Z=zona();
  const zs=[...Z].sort((a,b)=>b.g-a.g);
  $('lead').innerHTML='Omset YTD '+YC+' <b class="'+gc(g)+'">'+(g>=0?'naik ':'turun ')+pct(Math.abs(g))+'</b> dibanding '+YL+', dari <b>'+rp(S25)+'</b> menjadi <b>'+rp(S26)+'</b>, dan mencapai <b class="'+ac(ach)+'">'+pct(ach)+'</b> dari budget ('+rp(BU)+'). '+
    'Traffic '+sg(gr(T25,T26))+' dan invoice '+sg(gr(I25,I26))+', sedangkan basket size '+sg(gr(bs25,bs26))+'. '+
    (zs.length?'Zona tumbuh tertinggi: <b>'+esc(zs[0].zona)+'</b> ('+sg(zs[0].g)+'); terendah: <b>'+esc(zs[zs.length-1].zona)+'</b> ('+sg(zs[zs.length-1].g)+').':'');
  const k=(l,v,s,hero)=>'<div class="kpi'+(hero?' hero':'')+'"><span class="l">'+l+'</span><span class="v">'+v+'</span><span class="s">'+s+'</span></div>';
  $('kpis').innerHTML=
    k('Sales YTD '+YC,rp(S26),YL+': '+rp(S25)+' · <b class="'+gc(g)+'">'+sg(g)+'</b>',true)+
    k('Achievement budget','<span class="'+ac(ach)+'">'+pct(ach)+'</span>','Budget: '+rp(BU))+
    k('Traffic',fu(T26),YL+': '+fu(T25)+' · <b class="'+gc(gr(T25,T26))+'">'+sg(gr(T25,T26))+'</b>')+
    k('Invoice',fu(I26),YL+': '+fu(I25)+' · <b class="'+gc(gr(I25,I26))+'">'+sg(gr(I25,I26))+'</b>')+
    k('Basket size',bsz(bs26),YL+': '+bsz(bs25)+' · <b class="'+gc(gr(bs25,bs26))+'">'+sg(gr(bs25,bs26))+'</b>')+
    k('Efektivitas traffic',pct(e26),YL+': '+pct(e25)+' · <b class="'+gc(e26-e25)+'">'+sg(e26-e25,' poin')+'</b>');
  chart();
  // per bulan
  let h='<thead><tr><th>Bulan</th><th>Sales '+YL+'</th><th>Sales '+YC+'</th><th>Growth</th><th>Budget</th><th>Ach.</th><th>Traffic gr.</th><th>Invoice gr.</th><th>Basket '+YC+'</th><th>Basket gr.</th><th>Effect. '+YC+'</th><th>Effect. '+YL+'</th></tr></thead><tbody>';
  B.forEach(r=>{const b5=r.sales_2025/r.invoice_2025,b6=r.sales_2026/r.invoice_2026,f6=r.invoice_2026/r.traffic_2026*100,f5=r.invoice_2025/r.traffic_2025*100;
    h+='<tr><td>'+esc(r.nama)+'</td><td>'+rp(r.sales_2025)+'</td><td>'+rp(r.sales_2026)+'</td><td>'+gpill(gr(r.sales_2025,r.sales_2026))+'</td><td>'+rp(r.budget_2026)+'</td><td>'+apill(r.sales_2026/r.budget_2026*100)+'</td><td class="'+gc(gr(r.traffic_2025,r.traffic_2026))+'">'+sg(gr(r.traffic_2025,r.traffic_2026))+'</td><td class="'+gc(gr(r.invoice_2025,r.invoice_2026))+'">'+sg(gr(r.invoice_2025,r.invoice_2026))+'</td><td>'+bsz(b6)+'</td><td class="'+gc(gr(b5,b6))+'">'+sg(gr(b5,b6))+'</td><td class="'+gc(f6-f5)+'">'+pct(f6)+'</td><td>'+pct(f5)+'</td></tr>'});
  h+='</tbody><tfoot><tr><td>Total YTD</td><td>'+rp(S25)+'</td><td>'+rp(S26)+'</td><td>'+gpill(g)+'</td><td>'+rp(BU)+'</td><td>'+apill(ach)+'</td><td class="'+gc(gr(T25,T26))+'">'+sg(gr(T25,T26))+'</td><td class="'+gc(gr(I25,I26))+'">'+sg(gr(I25,I26))+'</td><td>'+bsz(bs26)+'</td><td class="'+gc(gr(bs25,bs26))+'">'+sg(gr(bs25,bs26))+'</td><td class="'+gc(e26-e25)+'">'+pct(e26)+'</td><td>'+pct(e25)+'</td></tr></tfoot>';
  $('t-bulan').innerHTML=h;
  // zona
  const ZT=S26, zmax=Math.max(...Z.map(z=>z.s26/ZT*100));
  h='<thead><tr><th>Zona</th><th>Sales '+YL+'</th><th>Sales '+YC+'</th><th>Growth</th><th>Selisih</th><th>Budget</th><th>Ach.</th><th>Kontribusi</th></tr></thead><tbody>';
  Z.forEach(z=>{const c=z.s26/ZT*100;h+='<tr><td>'+esc(z.zona)+'<div class="hint zc">'+esc(z.cats.map(title).join(', '))+'</div></td><td>'+rp(z.s25)+'</td><td>'+rp(z.s26)+'</td><td>'+gpill(z.g)+'</td><td class="'+gc(z.s26-z.s25)+'">'+rp(z.s26-z.s25)+'</td><td>'+rp(z.b)+'</td><td>'+apill(z.b?z.s26/z.b*100:null)+'</td><td>'+pct(c)+'<span class="bar" style="width:'+Math.max(2,Math.round(50*c/zmax))+'px"></span></td></tr>'});
  const zb=sum(Z,'b');
  h+='</tbody><tfoot><tr><td>Total</td><td>'+rp(S25)+'</td><td>'+rp(S26)+'</td><td>'+gpill(g)+'</td><td class="'+gc(S26-S25)+'">'+rp(S26-S25)+'</td><td>'+rp(zb)+'</td><td>'+apill(S26/zb*100)+'</td><td>100%</td></tr></tfoot>';
  $('t-zona').innerHTML=h;
  // tipe brand
  const TB=D.tipe_brand, t25=sum(TB,'sales_2025'), t26=sum(TB,'sales_2026');
  h='<thead><tr><th>Tipe brand</th><th>Sales '+YL+'</th><th>Sales '+YC+'</th><th>Growth</th><th>Kontr. '+YL+'</th><th>Kontr. '+YC+'</th></tr></thead><tbody>';
  TB.forEach(r=>{h+='<tr><td>'+esc(r.tipe)+'</td><td>'+rp(r.sales_2025)+'</td><td>'+rp(r.sales_2026)+'</td><td>'+gpill(gr(r.sales_2025,r.sales_2026))+'</td><td>'+pct(r.sales_2025/t25*100)+'</td><td>'+pct(r.sales_2026/t26*100)+'</td></tr>'});
  $('t-tipe').innerHTML=h+'</tbody>';
  renderKat(); renderBrand();
}

function zona(){
  const m=new Map();
  D.kategori.forEach(r=>{const z=m.get(r.zona)||{zona:r.zona,s25:0,s26:0,b:0,cats:[]};z.s25+=+r.sales_2025;z.s26+=+r.sales_2026;z.b+=+r.budget_2026;z.cats.push(r.kategori);m.set(r.zona,z)});
  return [...m.values()].sort((a,b)=>a.zona.localeCompare(b.zona)).map(z=>({...z,g:gr(z.s25,z.s26)}));
}

function renderKat(){
  const K=D.kategori, tot=sum(K,'sales_2026'), mx=Math.max(...K.map(r=>r.sales_2026/tot*100));
  let h='<thead><tr><th>Kategori</th><th>Sales '+YL+'</th><th>Sales '+YC+'</th><th>Growth</th><th>Selisih</th><th>Budget</th><th>Ach.</th><th>Kontribusi</th></tr></thead><tbody>', zn=null;
  K.forEach(r=>{
    if(r.zona!==zn){zn=r.zona;h+='<tr class="zh"><td colspan="8">'+esc(zn)+'</td></tr>'}
    const c=r.sales_2026/tot*100, b=+r.budget_2026;
    h+='<tr class="click'+(r.kategori===SELK?' sel':'')+'" tabindex="0" data-k="'+esc(r.kategori)+'"><td>'+esc(title(r.kategori))+'</td><td>'+rp(r.sales_2025)+'</td><td>'+rp(r.sales_2026)+'</td><td>'+gpill(gr(r.sales_2025,r.sales_2026))+'</td><td class="'+gc(r.sales_2026-r.sales_2025)+'">'+rp(r.sales_2026-r.sales_2025)+'</td><td>'+(b?rp(b):'—')+'</td><td>'+apill(b?r.sales_2026/b*100:null)+'</td><td>'+pct(c)+'<span class="bar" style="width:'+Math.max(2,Math.round(50*c/mx))+'px"></span></td></tr>';
  });
  $('t-kat').innerHTML=h+'</tbody>';
}

function renderBrand(){
  const cats=D.brand.map(c=>c.k);
  if(!SELK||cats.indexOf(SELK)<0) SELK=cats[0]||null;
  const sel=$('pilih-kat');
  sel.innerHTML=cats.map(c=>'<option value="'+esc(c)+'">'+esc(title(c))+'</option>').join('');
  if(SELK) sel.value=SELK;
  const c=D.brand.find(x=>x.k===SELK);
  let h='<thead><tr><th>Master brand</th><th>Sales '+YL+'</th><th>Sales '+YC+'</th><th>Growth</th><th>Selisih</th></tr></thead><tbody>';
  if(!c||!c.b.length) h+='<tr><td colspan="5" class="empty">Tidak ada data brand.</td></tr>';
  else [...c.b].sort((a,b)=>b[2]-a[2]).forEach(([n,a,b])=>{h+='<tr><td>'+esc(String(n).trim())+'</td><td>'+rp(a)+'</td><td>'+rp(b)+'</td><td>'+(a?gpill(gr(a,b)):'<span class="pill up">Baru</span>')+'</td><td class="'+gc(b-a)+'">'+rp(b-a)+'</td></tr>'});
  $('t-brand').innerHTML=h+'</tbody>';
}

function chart(){
  const el=$('chart'), tip=$('tip'), B=D.bulanan;
  const old=el.querySelector('svg'); if(old) old.remove();
  const W=Math.max(560,el.clientWidth||900), H=300, m={t:14,r:12,b:30,l:62};
  const max=Math.max(...B.map(r=>Math.max(r.sales_2025,r.sales_2026,r.budget_2026)))*1.1;
  const step=max>2e10?5e9:max>8e9?2e9:1e9;
  const y=v=>m.t+(H-m.t-m.b)*(1-v/max);
  const bw=(W-m.l-m.r)/B.length, gw=bw*0.72, w1=gw/2-2;
  let s='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Sales bulanan '+YL+' dan '+YC+' dengan garis budget">';
  for(let v=0;v<=max;v+=step){s+='<line x1="'+m.l+'" x2="'+(W-m.r)+'" y1="'+y(v)+'" y2="'+y(v)+'" stroke="#e3e8f0"/><text x="'+(m.l-8)+'" y="'+(y(v)+4)+'" text-anchor="end">'+(v?dec(v/1e9,0)+' M':'0')+'</text>'}
  const cx=i=>m.l+bw*i+bw/2;
  B.forEach((r,i)=>{const x0=cx(i)-gw/2;
    s+='<rect x="'+x0+'" y="'+y(r.sales_2025)+'" width="'+w1+'" height="'+(y(0)-y(r.sales_2025))+'" rx="2" fill="var(--s25)"/>';
    s+='<rect x="'+(x0+w1+4)+'" y="'+y(r.sales_2026)+'" width="'+w1+'" height="'+(y(0)-y(r.sales_2026))+'" rx="2" fill="var(--s26)"/>';
    s+='<text x="'+cx(i)+'" y="'+(H-10)+'" text-anchor="middle">'+esc(String(r.nama).split(' ')[0])+'</text>'});
  s+='<polyline fill="none" stroke="var(--bud)" stroke-width="2" points="'+B.map((r,i)=>cx(i)+','+y(r.budget_2026)).join(' ')+'"/>';
  B.forEach((r,i)=>{s+='<circle cx="'+cx(i)+'" cy="'+y(r.budget_2026)+'" r="3.2" fill="var(--bud)"/>'});
  B.forEach((r,i)=>{s+='<rect class="hit" data-i="'+i+'" x="'+(m.l+bw*i)+'" y="'+m.t+'" width="'+bw+'" height="'+(H-m.t-m.b)+'" fill="transparent"/>'});
  s+='</svg>';
  el.insertAdjacentHTML('beforeend',s);
  const svg=el.querySelector('svg');
  svg.querySelectorAll('.hit').forEach(h=>{
    const show=ev=>{const r=B[+h.dataset.i],g=gr(r.sales_2025,r.sales_2026),a=r.sales_2026/r.budget_2026*100;
      tip.innerHTML='<b>'+esc(r.nama)+'</b><br>'+YC+': '+rp(r.sales_2026)+'<br>'+YL+': '+rp(r.sales_2025)+'<br>Growth: <span class="'+gc(g)+'">'+sg(g)+'</span><br>Budget: '+rp(r.budget_2026)+' · Ach. '+pct(a);
      tip.hidden=false;const bx=el.getBoundingClientRect(),px=(ev.clientX||bx.left)-bx.left,py=(ev.clientY||bx.top)-bx.top;
      tip.style.left=Math.max(0,Math.min(px+12,bx.width-tip.offsetWidth-4))+'px';tip.style.top=Math.max(0,py-70)+'px'};
    h.addEventListener('pointermove',show);h.addEventListener('pointerdown',show);h.addEventListener('pointerleave',()=>{tip.hidden=true});
  });
}

$('t-kat').addEventListener('click',e=>{const tr=e.target.closest('tr[data-k]');if(!tr)return;SELK=tr.dataset.k;renderKat();renderBrand();$('brand').scrollIntoView({behavior:'smooth',block:'start'})});
$('t-kat').addEventListener('keydown',e=>{if(e.key!=='Enter')return;const tr=e.target.closest('tr[data-k]');if(tr)tr.click()});
$('pilih-kat').addEventListener('change',e=>{SELK=e.target.value;renderKat();renderBrand()});
let rt=null;window.addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(()=>{if(D.bulanan.length)chart()},150)});

const CFG=window.APP_CONFIG||{};
const SB=(window.supabase&&CFG.SUPABASE_URL&&CFG.SUPABASE_PUBLISHABLE_KEY&&!/YOUR-/.test(CFG.SUPABASE_URL))?window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_PUBLISHABLE_KEY):null;
const bootMsg=(t,showOut)=>{$('boot-msg').textContent=t;$('boot-out').hidden=!showOut;$('boot').hidden=false;$('app').hidden=true};
const toLogin=()=>{try{sessionStorage.setItem('mitra10_next','ytd.html')}catch(e){}location.replace('login.html?next=ytd.html')};
const signOut=async()=>{try{if(SB)await SB.auth.signOut()}catch(e){}location.replace('index.html')};
$('logout').addEventListener('click',signOut);$('boot-out').addEventListener('click',signOut);
(async function boot(){
  if(!SB){bootMsg('Konfigurasi belum lengkap: isi SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY di public/config.js.',false);return}
  try{
    const {data:{session}}=await SB.auth.getSession();
    if(!session){toLogin();return}
    const {data:roleRow,error}=await SB.from('user_roles').select('role').eq('user_id',session.user.id).maybeSingle();
    if(error||!roleRow){bootMsg('Akun Anda belum punya peran. Hubungi admin.',true);return}
    const ME=session.user.email||'';$('who-name').textContent=ME;$('who-role').textContent=roleRow.role;
    if(window.startPresence) try{startPresence(SB,ME,roleRow.role,'Penjualan YTD')}catch(e){}
    const {data,error:e2}=await SB.from('store_ytd_review').select('dataset,rows,period').eq('store_code',STORE);
    if(e2) throw e2;
    (data||[]).forEach(r=>{if(D[r.dataset]!==undefined)D[r.dataset]=Array.isArray(r.rows)?r.rows:[];if(r.dataset==='bulanan')PERIOD=r.period||''});
    $('boot').hidden=true;$('app').hidden=false;
    render();
  }catch(err){bootMsg('Gagal memuat data: '+((err&&err.message)||err),true)}
})();
})();
