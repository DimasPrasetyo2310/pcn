// Interaksi tambahan untuk Monitoring Sales Bulanan (monitoring.html) dan Pencapaian Salesperson (dashboard.html):
// 1) kartu berubah warna saat diarahkan kursor / diklik, 2) filter Bulan di setiap pasangan filter tanggal,
// 3) popup master brand -> item dari tabel source, tipe brand, dan zonasi (dashboard salesperson: zonasi saja).
(function(){
const $=id=>document.getElementById(id);
const STORE='10005';
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const dec=(n,d)=>Math.abs(n).toFixed(d).replace('.',',');
const fu=n=>Math.round(n||0).toLocaleString('id-ID');
const rp=n=>{if(n==null||!isFinite(n))return '—';const s=n<0?'−':'';const a=Math.abs(n);return s+(a>=1e9?'Rp '+dec(a/1e9,2)+' M':a>=1e6?'Rp '+dec(a/1e6,1)+' jt':'Rp '+fu(a))};
const gr=(a,b)=>a?(b/a-1)*100:null;
const pill=v=>v==null||!isFinite(v)?'<span class="bp-pill bp-new">Baru</span>':'<span class="bp-pill '+(v>=0?'bp-up':'bp-dn')+'">'+(v>0?'+':v<0?'−':'')+dec(v,1)+'%</span>';
const title=s=>String(s||'').toLowerCase().replace(/(^|[\s&(\/-])\S/g,c=>c.toUpperCase());
const MON=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const pad=n=>String(n).padStart(2,'0');
const fdate=iso=>iso?(+iso.slice(8,10))+' '+MON[+iso.slice(5,7)-1].slice(0,3)+' '+iso.slice(0,4):'';
const ZONA={'FLOORING AND WALL':1,'BATHROOM':2,'PLUMBING':2,'APPLIANCES':3,'ELECTRICAL AND LIGHTING':3,'HOUSEWARE & HOBBIES':3,'KITCHEN':3,'MISCELLANEOUS':3,'BUILDING MATERIAL':4,'DOORS AND WINDOWS':4,'HARDWARE':4,'PAINT AND SUNDRIES':5,'TOOLS':5};
const CFG=window.APP_CONFIG||{};
let SB=null;const sb=()=>SB||(SB=(window.supabase&&CFG.SUPABASE_URL)?window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_PUBLISHABLE_KEY):null);
const IS_MON=!!$('dimSrc'), IS_SP=!!$('mpp-body');
if(!IS_MON&&!IS_SP) return;

/* ---------- gaya ---------- */
const css=`
.kpi[data-kpi],.kpis.kc .kpi,.kpis .kpi[data-k],.tg-t.sum{transition:background-color .18s,color .18s,transform .18s,box-shadow .18s,border-color .18s!important}
.kpi[data-kpi]:hover,.kpi[data-kpi].ux-sel,.kpis.kc .kpi:hover,.kpis.kc .kpi.ux-sel,.kpis .kpi[data-k]:hover,.kpis .kpi[data-k].ux-sel,.tg-t.sum:hover,.tg-t.sum.ux-sel{background:linear-gradient(145deg,#0f2547,#1b3a6b)!important;border-color:#0f2547!important;color:#fff!important;transform:translateY(-3px);box-shadow:0 16px 30px -16px rgba(15,37,71,.75)!important}
:is(.kpi[data-kpi],.kpis.kc .kpi,.kpis .kpi[data-k],.tg-t.sum):is(:hover,.ux-sel) :is(.l,.s,.d,.pk,.ly,.hint,small,.k,.lbl,.sub){color:#c7d4ea!important}
:is(.kpi[data-kpi],.kpis.kc .kpi,.kpis .kpi[data-k],.tg-t.sum):is(:hover,.ux-sel) :is(.v,b,strong,.val){color:#fff!important}
:is(.kpi[data-kpi],.kpis.kc .kpi,.kpis .kpi[data-k],.tg-t.sum):is(:hover,.ux-sel) :is(.up,.gd,.good,.posbox,b.up){color:#7ee0ab!important;background:transparent!important}
:is(.kpi[data-kpi],.kpis.kc .kpi,.kpis .kpi[data-k],.tg-t.sum):is(:hover,.ux-sel) :is(.dn,.bd,.crit,.negbox,b.dn){color:#ffa8a0!important;background:transparent!important}
:is(.kpi[data-kpi],.kpis.kc .kpi,.kpis .kpi[data-k],.tg-t.sum):is(:hover,.ux-sel) .ic{background:rgba(255,255,255,.14)!important;color:#f5a800!important}
:is(.kpi[data-kpi],.kpis.kc .kpi,.kpis .kpi[data-k],.tg-t.sum).ux-sel{outline:3px solid #f5a800;outline-offset:2px}
.ux-mon select{font:inherit;color:#0e1a2b;background:#fff;border:1px solid #6f819f;border-radius:8px;padding:7px 10px;min-width:150px}
label.f.ux-mon select{display:block;margin-top:2px}
tr.ux-click{cursor:pointer}tr.ux-click:hover td{background:#dbe6fb!important}tr.ux-click td:first-child{color:#1b3a6b;font-weight:600}tr.ux-click td:first-child::after{content:" ›";color:#2563c9}
td.ux-zc{cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px}td.ux-zc:hover{background:#dbe6fb!important}
.bp-ov[hidden]{display:none!important}
.bp-ov{position:fixed;inset:0;z-index:80;background:rgba(10,20,40,.55);display:flex;align-items:flex-start;justify-content:center;padding:4vh 12px;overflow-y:auto;font-family:'Public Sans',system-ui,sans-serif}
.bp-box{background:#fff;border-radius:16px;width:min(1060px,100%);box-shadow:0 30px 70px -20px rgba(0,0,0,.5);overflow:hidden;border:1.5px solid #6f819f;color:#0e1a2b}
.bp-hd{background:linear-gradient(135deg,#0f2547,#1b3a6b);color:#fff;padding:16px 60px 22px 20px;position:relative}
.bp-hd::after{content:"";position:absolute;left:0;right:0;bottom:0;height:6px;background:repeating-linear-gradient(135deg,#f5a800 0 10px,#0f2547 10px 20px)}
.bp-hd h3{margin:0;font-family:'Schibsted Grotesk','Public Sans',sans-serif;font-size:20px}
.bp-cr{display:flex;flex-wrap:wrap;gap:6px;font-size:12.5px;color:#c7d4ea;margin-bottom:4px}.bp-cr button{font:inherit;background:none;border:0;color:#fff;text-decoration:underline;cursor:pointer;padding:0}
.bp-x{position:absolute;right:14px;top:12px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.3);color:#fff;border-radius:8px;width:34px;height:34px;font-size:18px;cursor:pointer}
.bp-st{display:flex;flex-wrap:wrap;gap:6px 22px;margin-top:8px;font-size:13px;color:#c7d4ea}.bp-st b{color:#fff;font-variant-numeric:tabular-nums}.bp-st .bp-up{color:#7ee0ab;background:none}.bp-st .bp-dn{color:#ffa8a0;background:none}
.bp-bd{padding:16px 20px 20px}
.bp-tools{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:12px}.bp-tools input{flex:1;min-width:180px}.bp-tools input,.bp-tools select{font:inherit;border:1px solid #6f819f;border-radius:8px;padding:7px 10px}
.bp-tbl{max-height:62vh;overflow:auto;border:1px solid #6f819f;border-radius:10px}
.bp-tbl table{width:100%;border-collapse:collapse;min-width:640px;font-variant-numeric:tabular-nums;font-size:13.5px}
.bp-tbl th{position:sticky;top:0;z-index:1;background:#0f2547;color:#fff;font-size:11.5px;letter-spacing:.05em;text-transform:uppercase;text-align:right;padding:10px;border-bottom:3px solid #f5a800;white-space:nowrap}
.bp-tbl td{padding:8px 10px;border-bottom:1px solid #e3e8f0;text-align:right;white-space:nowrap}
.bp-tbl th.l,.bp-tbl td.l{text-align:left}.bp-tbl td.nm{white-space:normal;min-width:240px}
.bp-tbl tbody tr:hover td{background:#e8effc}.bp-tbl tr.bp-c{cursor:pointer}.bp-tbl tr.bp-c td.l b{color:#1b3a6b}.bp-tbl tr.bp-c td.l b::after{content:" ›";color:#2563c9}
.bp-pill{display:inline-block;font-size:12px;font-weight:600;padding:2px 9px;border-radius:99px}.bp-up{background:#e4f5ec;color:#0e6b49}.bp-dn{background:#fdeae8;color:#b4271c}.bp-new{background:#e8effc;color:#1b3a6b}
.bp-pos{color:#0e6b49}.bp-neg{color:#b4271c}.bp-mut{color:#66728a;font-size:12px}
.bp-note{font-size:12px;color:#66728a;margin:10px 0 0}.bp-empty{padding:18px;text-align:center;color:#66728a}
.bp-bar{display:inline-block;height:8px;border-radius:4px;background:linear-gradient(90deg,#1b3a6b,#2563c9);vertical-align:middle;margin-left:8px}
`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

/* ---------- 1) kartu: warna saat diarahkan kursor, tetap terpilih setelah diklik ---------- */
const CARD_SEL='.kpi[data-kpi],.kpis.kc .kpi,.kpis .kpi[data-k],.tg-t.sum';
document.addEventListener('click',e=>{const c=e.target.closest&&e.target.closest(CARD_SEL);if(!c)return;document.querySelectorAll('.ux-sel').forEach(x=>{if(x!==c)x.classList.remove('ux-sel')});c.classList.toggle('ux-sel')},true);

/* ---------- 2) filter Bulan untuk setiap pasangan tanggal ---------- */
let RANGE=null;
async function dataRange(){
  if(RANGE) return RANGE;
  const S=sb();if(!S) return null;
  const {data:{session}}=await S.auth.getSession();if(!session) return null;
  const t=IS_MON?'store_daily':'dashboard_days';
  const [a,b]=await Promise.all([S.from(t).select('sale_date').eq('store_code',STORE).order('sale_date',{ascending:true}).limit(1),S.from(t).select('sale_date').eq('store_code',STORE).order('sale_date',{ascending:false}).limit(1)]);
  const lo=a.data&&a.data[0]&&a.data[0].sale_date, hi=b.data&&b.data[0]&&b.data[0].sale_date;
  if(!lo||!hi) return null;RANGE={lo,hi};return RANGE;
}
function monthsBetween(lo,hi){const o=[];let y=+lo.slice(0,4),m=+lo.slice(5,7);const Y=+hi.slice(0,4),Mm=+hi.slice(5,7);while(y<Y||(y===Y&&m<=Mm)){o.push(y+'-'+pad(m));m++;if(m>12){m=1;y++}}return o.reverse()}
function fire(el){el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))}
async function addMonth(fromId,toId){
  const f=$(fromId),t=$(toId);if(!f||!t||f.dataset.uxm)return;f.dataset.uxm='1';
  const R=await dataRange();if(!R)return;
  const ms=monthsBetween(R.lo,R.hi);
  const sel=document.createElement('select');sel.setAttribute('aria-label','Pilih bulan');
  sel.innerHTML='<option value="">Pilih bulan…</option>'+ms.map(m=>'<option value="'+m+'">'+MON[+m.slice(5)-1]+' '+m.slice(0,4)+'</option>').join('');
  const wrapF=f.closest('.field,label.f');
  let box;
  if(wrapF&&wrapF.classList.contains('field')){box=document.createElement('div');box.className='field ux-mon';box.innerHTML='<label>Bulan</label>';box.appendChild(sel);wrapF.parentNode.insertBefore(box,wrapF)}
  else if(wrapF){box=document.createElement('label');box.className='f ux-mon';box.textContent='Bulan';box.appendChild(sel);wrapF.parentNode.insertBefore(box,wrapF)}
  else{box=document.createElement('span');box.className='ux-mon';box.appendChild(sel);f.parentNode.insertBefore(box,f)}
  const sync=()=>{const a=f.value,b=t.value;const m=a&&b&&a.slice(0,7)===b.slice(0,7)&&a.slice(8)==='01'?a.slice(0,7):'';sel.value=ms.includes(m)?m:''};
  sel.addEventListener('change',()=>{const m=sel.value;if(!m)return;const y=+m.slice(0,4),mo=+m.slice(5);let a=m+'-01',b=m+'-'+pad(new Date(Date.UTC(y,mo,0)).getUTCDate());if(b>R.hi)b=R.hi;if(a<R.lo)a=R.lo;
    f.value=a;fire(f);t.value=b;fire(t)});
  f.addEventListener('change',sync);t.addEventListener('change',sync);setTimeout(sync,800);
}

/* ---------- 3) popup master brand -> item ---------- */
let POP=null;
function ensurePop(){
  if($('bp-ov')) return;
  const d=document.createElement('div');d.className='bp-ov';d.id='bp-ov';d.hidden=true;d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');
  d.innerHTML='<div class="bp-box"><div class="bp-hd"><button type="button" class="bp-x" id="bp-x" aria-label="Tutup">×</button><div class="bp-cr" id="bp-cr"></div><h3 id="bp-t"></h3><div class="bp-st" id="bp-st"></div></div>'+
    '<div class="bp-bd"><div class="bp-tools"><input type="search" id="bp-q" placeholder="Cari…" aria-label="Cari"><select id="bp-sort" aria-label="Urutkan"><option value="ty">Sales terbesar</option><option value="up">Kenaikan terbesar</option><option value="dn">Penurunan terbesar</option></select></div><div class="bp-tbl"><table id="bp-tb"></table></div><p class="bp-note" id="bp-note"></p></div></div>';
  document.body.appendChild(d);
  $('bp-x').addEventListener('click',closePop);d.addEventListener('click',e=>{if(e.target===d)closePop()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!d.hidden){e.stopPropagation();closePop()}},true);
  $('bp-cr').addEventListener('click',e=>{const b=e.target.closest('button[data-lv]');if(!b)return;POP.level=0;POP.brand=null;draw()});
  $('bp-tb').addEventListener('click',e=>{const r=e.target.closest('tr[data-b]');if(!r||!POP||POP.level)return;POP.level=1;POP.brand=r.dataset.b;POP.items=null;$('bp-q').value='';POP.q='';draw()});
  let qt;$('bp-q').addEventListener('input',e=>{clearTimeout(qt);qt=setTimeout(()=>{POP.q=e.target.value.toLowerCase();draw()},150)});
  $('bp-sort').addEventListener('change',e=>{POP.sort=e.target.value;draw()});
}
function closePop(){const d=$('bp-ov');if(d)d.hidden=true;document.body.style.overflow='';POP=null}
function openPop(cfg){ensurePop();POP=Object.assign({level:0,q:'',sort:'ty',brands:null,items:null},cfg);$('bp-q').value='';$('bp-sort').value='ty';$('bp-ov').hidden=false;document.body.style.overflow='hidden';draw();setTimeout(()=>$('bp-x').focus(),30)}
async function draw(){
  const P=POP;if(!P)return;
  $('bp-cr').innerHTML='<span>'+esc(P.kind)+'</span> › '+(P.level?'<button type="button" data-lv="0">'+esc(P.label)+'</button> › <span>'+esc(P.brand)+'</span>':'<span>'+esc(P.label)+'</span>');
  $('bp-t').textContent=P.level?'Detail item · '+P.brand:'Master brand · '+P.label;
  const sorter=(a,b)=>P.sort==='up'?(b.ty-b.ly)-(a.ty-a.ly):P.sort==='dn'?(a.ty-a.ly)-(b.ty-b.ly):b.ty-a.ty;
  const per='<span>'+fdate(P.from)+' – '+fdate(P.to)+'</span>';
  if(!P.level){
    if(!P.brands){$('bp-st').innerHTML=per+'<span>Memuat…</span>';$('bp-tb').innerHTML='<tbody><tr><td class="bp-empty">Memuat master brand…</td></tr></tbody>';
      try{P.brands=await P.loadBrands()}catch(e){if(POP===P)$('bp-tb').innerHTML='<tbody><tr><td class="bp-empty">Gagal memuat: '+esc(e.message||e)+'</td></tr></tbody>';return}if(POP!==P)return}
    const T={ty:0,ly:0};P.brands.forEach(b=>{T.ty+=b.ty;T.ly+=b.ly||0});const hasLy=P.hasLy&&T.ly>0;
    $('bp-st').innerHTML=per+'<span>Sales: <b>'+rp(T.ty)+'</b></span>'+(hasLy?'<span>Tahun lalu: <b>'+rp(T.ly)+'</b></span><span>Growth: <b class="'+(T.ty>=T.ly?'bp-up':'bp-dn')+'">'+(gr(T.ly,T.ty)>=0?'+':'−')+dec(gr(T.ly,T.ty),1)+'%</b></span>':'')+'<span><b>'+P.brands.length+'</b> brand</span>';
    const rows=P.brands.filter(b=>!P.q||String(b.b).toLowerCase().includes(P.q)).sort(sorter);const mx=Math.max(1,...rows.map(r=>r.ty/T.ty*100));
    let h='<thead><tr><th>#</th><th class="l">Master brand</th><th>Sales</th><th>Kontribusi</th>'+(hasLy?'<th>Tahun lalu</th><th>Selisih</th><th>Growth</th>':'')+(P.extraHead||'')+'</tr></thead><tbody>';
    rows.slice(0,300).forEach((r,i)=>{const c=T.ty?r.ty/T.ty*100:0;h+='<tr class="bp-c" data-b="'+esc(r.b)+'" tabindex="0"><td>'+(i+1)+'</td><td class="l"><b>'+esc(r.b||'(tanpa brand)')+'</b>'+(r.sub?'<div class="bp-mut">'+esc(r.sub)+'</div>':'')+'</td><td>'+rp(r.ty)+'</td><td>'+dec(c,1)+'%<span class="bp-bar" style="width:'+Math.max(2,Math.round(60*c/mx))+'px"></span></td>'+
      (hasLy?'<td>'+(r.ly?rp(r.ly):'—')+'</td><td class="'+(r.ty-r.ly>=0?'bp-pos':'bp-neg')+'">'+rp(r.ty-r.ly)+'</td><td>'+pill(r.ly?gr(r.ly,r.ty):null)+'</td>':'')+(P.extraCell?P.extraCell(r):'')+'</tr>'});
    if(!rows.length)h+='<tr><td colspan="8" class="bp-empty">Tidak ada data master brand pada periode ini.</td></tr>';
    $('bp-tb').innerHTML=h+'</tbody>';$('bp-note').textContent='Klik master brand untuk melihat detail item.'+(P.note?' '+P.note:'');
  }else{
    if(!P.items){$('bp-st').innerHTML=per+'<span>Memuat…</span>';$('bp-tb').innerHTML='<tbody><tr><td class="bp-empty">Memuat detail item…</td></tr></tbody>';
      const br=P.brand;try{const it=await P.loadItems(br);if(POP!==P||P.brand!==br)return;P.items=it}catch(e){if(POP===P)$('bp-tb').innerHTML='<tbody><tr><td class="bp-empty">Gagal memuat: '+esc(e.message||e)+'</td></tr></tbody>';return}}
    const T={ty:0,ly:0,q:0};P.items.forEach(x=>{T.ty+=x.ty;T.ly+=x.ly||0;T.q+=x.qty||0});const hasLy=P.hasLy&&T.ly>0;
    $('bp-st').innerHTML=per+'<span>Sales: <b>'+rp(T.ty)+'</b></span>'+(hasLy?'<span>Tahun lalu: <b>'+rp(T.ly)+'</b></span><span>Growth: <b class="'+(T.ty>=T.ly?'bp-up':'bp-dn')+'">'+(gr(T.ly,T.ty)>=0?'+':'−')+dec(gr(T.ly,T.ty),1)+'%</b></span>':'')+'<span>Qty: <b>'+fu(T.q)+'</b></span><span><b>'+P.items.length+'</b> item</span>';
    const rows=P.items.filter(x=>!P.q||(x.no+' '+x.n).toLowerCase().includes(P.q)).sort(sorter);
    let h='<thead><tr><th>#</th><th class="l">Item</th><th>Qty</th><th>Sales</th>'+(hasLy?'<th>Qty LY</th><th>Tahun lalu</th><th>Growth</th>':'')+(P.itemHead||'')+'</tr></thead><tbody>';
    rows.slice(0,400).forEach((x,i)=>{h+='<tr><td>'+(i+1)+'</td><td class="l nm"><b>'+esc(x.n)+'</b><div class="bp-mut">'+esc(x.no)+(x.c?' · '+esc(title(x.c)):'')+'</div></td><td>'+fu(x.qty)+'</td><td>'+rp(x.ty)+'</td>'+(hasLy?'<td>'+fu(x.qly)+'</td><td>'+(x.ly?rp(x.ly):'—')+'</td><td>'+pill(x.ly?gr(x.ly,x.ty):null)+'</td>':'')+(P.itemCell?P.itemCell(x):'')+'</tr>'});
    if(!rows.length)h+='<tr><td colspan="8" class="bp-empty">Tidak ada item.</td></tr>';
    $('bp-tb').innerHTML=h+'</tbody>';$('bp-note').textContent=(rows.length>400?'Menampilkan 400 dari '+rows.length+' item. ':'')+(P.itemNote||'');
  }
}
document.addEventListener('keydown',e=>{if(e.key!=='Enter')return;const r=e.target.closest&&e.target.closest('#bp-tb tr[data-b]');if(r)r.click()});

/* ---------- halaman Monitoring ---------- */
function monPeriod(prefer){
  const pairs=prefer==='tg'?[['tgFrom','tgTo'],['from','to']]:[['from','to']];
  for(const [a,b] of pairs){const f=$(a)&&$(a).value,t=$(b)&&$(b).value;if(f&&t)return {from:f<=t?f:t,to:f<=t?t:f}}
  return RANGE?{from:RANGE.hi.slice(0,8)+'01',to:RANGE.hi}:null;
}
function monOpen(kind,label,dim,val,cats,prefer){
  const p=monPeriod(prefer);if(!p)return;
  openPop({kind,label,from:p.from,to:p.to,hasLy:true,
    note:dim==='cats'?'Dibanding tanggal yang sama tahun lalu.':'Rincian per source / tipe brand berasal dari detail penjualan; pembanding tahun lalu muncul bila data detail tahun lalu tersedia.',
    loadBrands:async()=>{const {data,error}=await sb().rpc('mon_brand_by',{p_store:STORE,p_from:p.from,p_to:p.to,p_dim:dim,p_val:val||'',p_cats:cats||null});if(error)throw error;
      return (data||[]).map(r=>({b:r[0]||'(tanpa brand)',ly:+r[1]||0,ty:+r[2]||0,sub:(r[3]||'').split('|').filter(Boolean).map(title).join(', '),cats:(r[3]||'').split('|').filter(Boolean)}))},
    loadItems:async(br)=>{const b=POP.brands.find(x=>x.b===br);const cs=dim==='cats'?cats:(b&&b.cats&&b.cats.length?b.cats:null);
      const {data,error}=await sb().rpc('mon_items_by',{p_store:STORE,p_from:p.from,p_to:p.to,p_brand:br,p_cats:cs});if(error)throw error;
      return (data||[]).map(r=>({no:r[0],n:r[1]||r[0],c:r[2],ly:+r[3]||0,ty:+r[4]||0,qly:+r[5]||0,qty:+r[6]||0}))},
    itemNote:dim==='source'?'Detail item menampilkan semua penjualan item brand ini pada kategorinya (data item tidak dipisah per source).':''});
}
function initMon(){
  ['from','kcFrom','tgFrom'].forEach((a,i)=>addMonth(a,['to','kcTo','tgTo'][i]));
  dataRange();
  // tabel source & tipe brand: tandai baris yang bisa diklik
  const mark=()=>{[['dimSrc','source'],['dimTb','typebrand']].forEach(([id,dim])=>{const el=$(id);if(!el)return;el.querySelectorAll('tbody tr').forEach(tr=>{if(tr.dataset.uxd)return;const td=tr.querySelector('td');if(!td)return;tr.dataset.uxd=dim;tr.dataset.uxv=td.textContent.trim();tr.classList.add('ux-click');tr.tabIndex=0;tr.title='Klik untuk detail master brand'})});
    const tg=$('tg');if(tg)tg.querySelectorAll('td.zona').forEach(td=>{if(td.classList.contains('ux-zc'))return;td.classList.add('ux-zc');td.title='Klik untuk detail master brand zona ini'})};
  new MutationObserver(()=>mark()).observe(document.body,{childList:true,subtree:true});mark();
  document.addEventListener('click',e=>{
    const tr=e.target.closest&&e.target.closest('tr[data-uxd]');if(tr){e.stopPropagation();const dim=tr.dataset.uxd;monOpen(dim==='source'?'Source Type Name':'Master Type Brand',tr.dataset.uxv,dim,tr.dataset.uxv,null);return}
    const zc=e.target.closest&&e.target.closest('#tg td.zona');if(zc){e.stopPropagation();e.preventDefault();const m=/(\d)/.exec(zc.className.match(/\bz\d\b/)?zc.className.match(/\bz(\d)\b/)[1]:zc.textContent);const z=m?+m[1]:0;
      const cats=Object.keys(ZONA).filter(c=>ZONA[c]===z);if(cats.length)monOpen('Zonasi','Zona '+z,'cats','',cats,'tg')}
  },true);
  document.addEventListener('keydown',e=>{if(e.key!=='Enter')return;const tr=e.target.closest&&e.target.closest('tr[data-uxd]');if(tr){e.preventDefault();tr.click()}});
}

/* ---------- halaman Salesperson ---------- */
let SCHP=null;
async function schedPeople(){if(SCHP)return SCHP;const {data}=await jadwal(sb(),STORE);SCHP=(data&&data.doc&&data.doc.people)||[];return SCHP}
function spPeriod(){
  const R=RANGE;const to=($('d-to')&&$('d-to').value)||(R&&R.hi);if(!to)return null;
  const day=document.querySelector('#mpp-mode button[data-m="day"][aria-pressed="true"]');
  return {from:day?to:to.slice(0,8)+'01',to};
}
async function spOpen(zn,label){
  await dataRange();const p=spPeriod();if(!p)return;const ppl=await schedPeople();
  const z=/(\d)/.exec(zn||'');const ids=z?ppl.filter(e=>(/(\d)/.exec(e.zona||'')||[])[1]===z[1]).map(e=>e.id):null;
  openPop({kind:'Zonasi salesperson',label:label||(z?'Zona '+z[1]:'Semua zona'),from:p.from,to:p.to,hasLy:false,
    extraHead:'<th>Salesperson</th>',extraCell:r=>'<td>'+fu(r.n)+' orang</td>',
    note:'Penjualan dari data salesperson (sama dengan dashboard ini). Belum ada pembanding tahun lalu untuk data salesperson.',
    loadBrands:async()=>{const {data,error}=await sb().rpc('sp_brand_zone',{p_store:STORE,p_from:p.from,p_to:p.to,p_ids:ids});if(error)throw error;return (data||[]).map(r=>({b:r[0],ty:+r[1]||0,ly:0,n:+r[2]||0}))},
    itemHead:'<th class="l">Salesperson</th>',itemCell:x=>'<td class="l" style="white-space:normal;min-width:160px;font-size:12px">'+esc(title(x.sp||''))+'</td>',
    loadItems:async(br)=>{const {data,error}=await sb().rpc('sp_items_zone',{p_store:STORE,p_from:p.from,p_to:p.to,p_brand:br,p_ids:ids});if(error)throw error;return (data||[]).map(r=>({no:r[0],n:r[1]||r[0],c:r[2],qty:+r[3]||0,ty:+r[4]||0,ly:0,sp:r[5]||''}))}});
}
function initSp(){
  addMonth('d-from','d-to');addMonth('t-from','t-to');dataRange();
  const mark=()=>{const b=$('mpp-body');if(!b)return;b.querySelectorAll('tr.mpp-r').forEach(tr=>{const td=tr.querySelector('td');if(!td||td.classList.contains('ux-zc'))return;td.classList.add('ux-zc');td.title='Klik untuk detail master brand '+(tr.dataset.z?'zona ini':'semua zona')})};
  new MutationObserver(()=>mark()).observe(document.body,{childList:true,subtree:true});mark();
  document.addEventListener('click',e=>{const td=e.target.closest&&e.target.closest('#mpp-body tr.mpp-r td.ux-zc');if(!td)return;e.stopPropagation();e.preventDefault();const tr=td.closest('tr');spOpen(tr.dataset.z,tr.dataset.z?('Zona '+((/(\d)/.exec(tr.dataset.z)||[])[1]||tr.dataset.z)):'Semua zona')},true);
}
const start=()=>{try{IS_MON?initMon():initSp()}catch(e){}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
