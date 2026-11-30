// Ikon garis (24x24, gaya stroke) dan efek bersama untuk mode presentasi YTD & MTD.
// DECK.decorate(slide) menempelkan ikon otomatis berdasarkan judul slide, label kartu, dan judul bagian.
// DECK.animate(slide, opt) menandai elemen untuk animasi masuk bertahap, count-up angka, dan konfeti (tanpa CDN).
window.DECK=(function(){
const P={
  trend:'<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
  users:'<circle cx="9" cy="8" r="3.2"/><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><circle cx="17" cy="9" r="2.4"/><path d="M17.5 14c2.2.3 3.5 2 3.5 4.5"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
  userx:'<circle cx="10" cy="8" r="4"/><path d="M2 21c0-4 3.6-7 8-7 1.5 0 2.9.3 4 .9"/><path d="M17 15l5 5M22 15l-5 5"/>',
  receipt:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  basket:'<path d="M3 9h18l-2 11H5z"/><path d="M8 9l3-5M16 9l-3-5"/>',
  funnel:'<path d="M3 4h18l-7 8v6l-4 2v-8z"/>',
  pie:'<path d="M12 3v9h9"/><path d="M20.5 15A9 9 0 1 1 9 3.5"/>',
  tag:'<path d="M3 12V3h9l9 9-9 9z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  box:'<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  layers:'<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  alert:'<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
  check:'<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
  up:'<path d="M12 19V5M5 12l7-7 7 7"/>',
  down:'<path d="M12 5v14M5 12l7 7 7-7"/>',
  wallet:'<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M16 15h2"/><path d="M6 6l9-3 2 3"/>',
  diff:'<path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  star:'<path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.3l1.1-6.2L3 9.7l6.2-.9z"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  clipboard:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9z"/><path d="M9 12l2 2 4-4M9 17h6"/>',
  flag:'<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  trophy:'<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 17h6v4H9z"/>',
  activity:'<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  store:'<path d="M3 9l2-5h14l2 5"/><path d="M4 9v11h16V9"/><path d="M3 9h18M9 20v-6h6v6"/>',
  droplet:'<path d="M12 3s7 7.5 7 12a7 7 0 0 1-14 0c0-4.5 7-12 7-12z"/>',
  wrench:'<path d="M14.5 6.5a4 4 0 0 0 5 5L21 13l-8 8-2-2 6.5-6.5a4 4 0 0 1-5-5L11 6l1.5-1.5"/><path d="M3 21l6-6"/>',
  plug:'<path d="M9 3v5M15 3v5M6 8h12v4a6 6 0 0 1-12 0z"/><path d="M12 18v3"/>',
  bulb:'<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 1 4 10.5c-.8.8-1 1.5-1 2.5H9c0-1-.2-1.7-1-2.5A6 6 0 0 1 12 3z"/>',
  home:'<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
  flame:'<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 2 1.5 3 2.5 3 0-3-1-5 0-8z"/>',
  bricks:'<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M3 10h18M3 15h18M9 5v5M15 10v5M9 15v4"/>',
  door:'<path d="M5 21V3h11v18"/><path d="M3 21h18"/><circle cx="13" cy="12" r=".9"/>',
  hammer:'<path d="M14 4l6 6-3 3-6-6z"/><path d="M11 7L3 15l3 3 8-8"/>',
  brush:'<path d="M14 4l6 6-7 7-6-6z"/><path d="M7 11l-3 3c-1 1-1 4-1 4s3 0 4-1l3-3"/>',
  chat:'<path d="M4 5h16v11H9l-5 4z"/><path d="M8 10h8M8 13h5"/>',
  briefcase:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V4h6v3M3 12h18"/>',
  shield:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  gem:'<path d="M6 3h12l3 6-9 12L3 9z"/><path d="M3 9h18M9 3l3 6 3-6M12 21L9 9M12 21l3-12"/>',
  spark:'<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>'
};
const ic=(n,c)=>'<svg class="dk-ic'+(c?' '+c:'')+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(P[n]||P.spark)+'</svg>';
const pick=(t,rules,def)=>{t=String(t||'').toLowerCase();for(const [re,n] of rules)if(re.test(t))return n;return def};
const TITLE=[[/agenda/,'calendar'],[/ringkasan eksekutif/,'info'],[/source/,'pie'],[/private|exclusive/,'shield'],[/kpi/,'activity'],[/zonasi|pencapaian toko/,'layers'],[/kategori/,'grid'],[/master brand/,'tag'],[/spotlight/,'alert'],[/item/,'box'],[/di bawah 60|< ?60/,'userx'],[/salesperson/,'users'],[/plan/,'clipboard']];
const LABEL=[[/private/,'shield'],[/exclusive/,'gem'],[/stationary/,'store'],[/whatsapp/,'chat'],[/project/,'briefcase'],[/growth/,'trend'],[/achiev|capai/,'target'],[/budget|target/,'wallet'],[/selisih/,'diff'],[/traffic/,'users'],[/invoice/,'receipt'],[/basket/,'basket'],[/efektiv/,'funnel'],[/kontribusi/,'pie'],[/brand/,'tag'],[/kategori/,'grid'],[/mpp/,'users'],[/sales/,'chart']];
const HEAD=[[/source/,'pie'],[/private|exclusive/,'shield'],[/sub kategori/,'grid'],[/achievement dipecah|kontribusi ke achievement/,'target'],[/semua salesperson/,'users'],[/kenaikan|naik terbesar|pendorong/,'up'],[/penurunan|turun terbesar/,'down'],[/tren|harian/,'chart'],[/zonasi/,'layers'],[/minggu|per bulan/,'calendar'],[/sebaran/,'pie'],[/top performer/,'star'],[/fakta/,'info'],[/rencana/,'clipboard'],[/kpi|traffic/,'activity']];
const CAT=[[/flooring/,'grid'],[/bathroom/,'droplet'],[/plumbing/,'wrench'],[/appliance/,'plug'],[/electrical|lighting/,'bulb'],[/houseware|hobbies/,'home'],[/kitchen/,'flame'],[/misc/,'spark'],[/building/,'bricks'],[/door|window/,'door'],[/hardware/,'hammer'],[/paint/,'brush'],[/tools/,'wrench'],
  [/whatsapp/,'chat'],[/sales project/,'briefcase'],[/stationary/,'store'],[/exclusive/,'gem'],[/non private/,'tag'],[/private/,'shield']];
function decorate(sl){
  if(!sl||sl.dataset.dk) return; sl.dataset.dk='1';
  const t=sl.querySelector('.s-title');
  if(t){const h=sl.querySelector('.s-head');const b=document.createElement('div');b.className='s-badge';b.innerHTML=ic(pick(t.textContent,TITLE,'spark'));h.appendChild(b)}
  if(sl.classList.contains('s-cover')){const d=document.createElement('div');d.className='dk-hero';d.innerHTML=ic(sl.classList.contains('closing')?'trophy':'chart');sl.insertBefore(d,sl.firstChild)}
  sl.querySelectorAll('.tile .l,.c-stat .l').forEach(l=>{if(l.querySelector('.dk-ic'))return;l.insertAdjacentHTML('afterbegin',ic(pick(l.textContent,LABEL,'spark'),'sm'))});
  sl.querySelectorAll('.s-h3').forEach(h=>{const n=pick(h.textContent,HEAD,null);if(!n)return;const bar=h.querySelector('i');const s=document.createElement('span');s.className='h3-ic '+(n==='down'?'dn':n==='up'?'upc':'');s.innerHTML=ic(n);if(bar)bar.replaceWith(s);else h.insertBefore(s,h.firstChild)});
  sl.querySelectorAll('.spot .h b').forEach(b=>{if(b.querySelector('.dk-ic'))return;b.insertAdjacentHTML('afterbegin',ic(b.closest('.spot.ok')?'check':'alert','sm'))});
  sl.querySelectorAll('.st tbody td:first-child > b,[data-ic]').forEach(b=>{if(b.querySelector('.dk-ic'))return;const n=b.dataset.ic||pick(b.textContent,CAT,null);if(n)b.insertAdjacentHTML('afterbegin',ic(n,'sm cat'))});
  sl.querySelectorAll('.take > div > b').forEach((b,i)=>{b.insertAdjacentHTML('afterbegin',ic(['trend','target','flag'][i]||'spark','sm'))});
}
// Animasi otomatis untuk slide yang tidak menandai elemennya sendiri (dipakai presentasi YTD)
function tag(sl){
  let i=0;const add=(el,k)=>{if(el.classList.contains('a'))return;el.classList.add('a');if(k)el.classList.add(k);el.style.setProperty('--i',i++)};
  sl.querySelectorAll('.c-badge,.c-title,.c-sub').forEach((e,k)=>add(e,k===1?'left':''));
  sl.querySelectorAll('.c-stat,.tile,.kq').forEach(e=>add(e,'zoom'));
  sl.querySelectorAll('.s-h3,.spot-tag').forEach(e=>add(e,'fade'));
  sl.querySelectorAll('.chart-s').forEach(e=>add(e,'fade'));
  sl.querySelectorAll('.st tbody tr').forEach(e=>add(e,'fade'));
  sl.querySelectorAll('.hb .r').forEach((e,k)=>{add(e,'left');const g=e.querySelector('.bw i');if(g){g.classList.add('grow');g.style.setProperty('--i',k)}});
  sl.querySelectorAll('.spot').forEach(e=>{add(e,'right');if(!e.classList.contains('ok'))e.classList.add('pulse')});
  sl.querySelectorAll('.box').forEach((e,k)=>add(e,k?'right':'left'));
  sl.querySelectorAll('.box li').forEach(e=>add(e,'fade'));
  sl.querySelectorAll('.take > div').forEach(e=>add(e,'zoom'));
  sl.querySelectorAll('svg rect.vb').forEach((r,k)=>r.style.setProperty('--i',k));
}
function countUp(sl,fmt){
  sl.querySelectorAll('[data-cnt]').forEach(el=>{const v=parseFloat(el.dataset.cnt);if(!isFinite(v))return;const f=fmt[el.dataset.f];if(!f)return;const t0=performance.now(),dur=1300,delay=350;
    const step=t=>{const k=Math.min(1,Math.max(0,(t-t0-delay)/dur));el.textContent=f(v*(1-Math.pow(1-k,3)));if(k<1&&el.isConnected)requestAnimationFrame(step)};requestAnimationFrame(step)});
}
function confetti(sl){
  const cv=sl.querySelector('canvas.confetti');if(!cv||!cv.getContext)return;const ctx=cv.getContext('2d');const W=cv.width,H=cv.height;
  const colors=['#f5a800','#ffffff','#7ee0ab','#5a8ee0','#ffd77a'];const Q=[];
  for(let k=0;k<160;k++){const l=k%2===0;Q.push({x:l?0:W,y:H*.72,vx:(l?1:-1)*(4+Math.random()*9),vy:-(9+Math.random()*10),g:.32+Math.random()*.12,w:6+Math.random()*7,h:8+Math.random()*10,r:Math.random()*6.28,vr:(Math.random()-.5)*.35,c:colors[k%5],d:Math.random()*600})}
  const t0=performance.now();(function fr(t){if(!cv.isConnected)return;const e=t-t0;ctx.clearRect(0,0,W,H);let a=0;
    Q.forEach(p=>{if(e<p.d){a++;return}p.vy+=p.g;p.vx*=.992;p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;if(p.y<H+40){a++;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.r);ctx.fillStyle=p.c;ctx.fillRect(-p.w/2,-p.h/2,p.w,p.h*Math.abs(Math.cos(p.r*2)));ctx.restore()}});
    if(a&&e<6000)requestAnimationFrame(fr);else ctx.clearRect(0,0,W,H)})(t0);
}
// Menyesuaikan isi slide agar tidak terpotong: diperbesar sesuai pilihan ukuran teks (U), lalu diperkecil otomatis bila melebihi area.
function fit(sl,U){
  const body=sl&&sl.querySelector('.s-body');if(!body)return;
  let w=body.querySelector(':scope > .s-fit');
  if(!w){w=document.createElement('div');w.className='s-fit';while(body.firstChild)w.appendChild(body.firstChild);body.appendChild(w)}
  const H=body.clientHeight;if(!H)return;U=U||1;let k=U;
  for(let n=0;n<5;n++){w.style.width=(100/k)+'%';w.style.height='auto';const h=w.scrollHeight;const nk=Math.min(U,(H-2)/h);if(Math.abs(nk-k)<0.005){k=nk;break}k=nk}
  k=Math.max(0.5,k);w.style.width=(100/k)+'%';w.style.height=(100/k)+'%';w.style.transform='scale('+k+')';w.style.transformOrigin='top left';
}
// Urutan slide yang sistematis: umum -> rinci, lalu topik khusus, salesperson, dan tindak lanjut.
const ORDER=[['Judul','Pembuka'],['Agenda','Pembuka'],['Ringkasan eksekutif','Ringkasan'],['Detail zonasi','Ringkasan'],['KPI toko','Ringkasan'],
  ['Detail kategori','Kategori'],['Master brand','Brand & item'],['Item brand naik','Brand & item'],['Item brand turun','Brand & item'],['Detail item','Brand & item'],['Spotlight item minus','Brand & item'],
  ['Sales by source','Topik khusus'],['Private','Topik khusus'],['Detail P','Topik khusus'],['Item per brand PB','Topik khusus'],['Salesperson','Salesperson'],['Plan','Tindak lanjut'],['Penutup','Tindak lanjut']];
const SECI={'Pembuka':'flag','Ringkasan':'layers','Kategori':'grid','Brand & item':'tag','Topik khusus':'shield','Salesperson':'users','Tindak lanjut':'clipboard'};
function rank(t){let r=ORDER.findIndex(o=>o[0]===t);if(r<0)r=ORDER.findIndex(o=>t.indexOf(o[0])===0);return r<0?ORDER.length:r}
function organize(S){S.forEach((x,i)=>{x._o=i});S.sort((a,b)=>rank(a.t)-rank(b.t)||a._o-b._o);S.forEach(x=>{const r=rank(x.t);x.sec=r<ORDER.length?ORDER[r][1]:'Lainnya'});return S}
function agendaBody(S){
  const secs=[];S.forEach((x,i)=>{if(x.sec==='Pembuka')return;let g=secs.find(z=>z.n===x.sec);if(!g){g={n:x.sec,a:i+1,b:i+1,items:[]};secs.push(g)}g.b=i+1;g.items.push(x.t)});
  return '<div class="agd">'+secs.map((g,k)=>'<div class="agd-r"><div class="agd-n">'+(k+1)+'</div><div class="agd-i">'+ic(SECI[g.n]||'spark')+'</div><div class="agd-t"><b>'+g.n+'</b><small>'+g.items.map(t=>t.replace(/ \d+$/,'')).filter((t,i,a)=>a.indexOf(t)===i).join(' · ')+'</small></div><div class="agd-p">Slide '+(g.a===g.b?g.a:g.a+'–'+g.b)+'</div></div>').join('')+'</div>';
}
// Label bagian di judul slide dan bar kemajuan di bawah slide
function meta(sl,sec,i,n){
  if(!sl||sl.dataset.meta)return;sl.dataset.meta='1';
  const e=sl.querySelector('.s-eyebrow');if(e&&sec)e.insertAdjacentHTML('afterbegin','<span class="sec-chip">'+ic(SECI[sec]||'spark','sm')+sec+'</span>');
  sl.insertAdjacentHTML('beforeend','<div class="s-prog"><i style="width:'+Math.round((i+1)/n*100)+'%"></i></div>');
}
// Edit teks langsung di slide (judul, subjudul, catatan, poin). Teks pengganti disimpan per slide: {ek: teks}.
const ED_SEL='.s-title,.s-eyebrow,.c-title,.c-sub,.s-h3,.note-s,.spot-tag,.spot .h b,.spot p,.take > div > b,.take > div > span,.tile .l,.c-stat .l,.ib-h,.tbadge,li,h4,.c-in p';
const ED_DECO='.sec-chip,.dk-ic,.h3-ic,.s-badge,.draft';
function edMark(sl){
  if(sl.dataset.edm)return [...sl.querySelectorAll('[data-ek]')];sl.dataset.edm='1';
  const all=[...sl.querySelectorAll(ED_SEL)].filter(e=>!e.closest('table,svg,canvas,.plan-blank,.plan-col')&&!e.matches('[data-cnt]')&&!e.querySelector('[data-cnt]'));
  const leaf=all.filter(e=>!all.some(o=>o!==e&&e.contains(o)));
  leaf.forEach((e,k)=>e.dataset.ek=k);return leaf;
}
function edText(el){const c=el.cloneNode(true);c.querySelectorAll(ED_DECO).forEach(x=>x.remove());return c.textContent.replace(/\s+/g,' ').trim()}
function edSet(el,t){[...el.childNodes].forEach(n=>{if(n.nodeType===3||(n.nodeType===1&&!n.matches(ED_DECO)&&n.textContent.trim()))n.remove()});el.appendChild(document.createTextNode(t))}
function edApply(sl,m){const L=edMark(sl);if(!m)return;L.forEach(e=>{const v=m[e.dataset.ek];if(typeof v==='string'&&v.trim())edSet(e,v)})}
function edOn(sl,onChange){
  edMark(sl).forEach(e=>{e.setAttribute('contenteditable','plaintext-only');if(e.contentEditable!=='plaintext-only')e.setAttribute('contenteditable','true');e.spellcheck=false;e.classList.add('ed-on');
    e.querySelectorAll(ED_DECO).forEach(x=>x.setAttribute('contenteditable','false'));
    e.addEventListener('keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();e.blur()}if(ev.key==='Escape')e.blur();ev.stopPropagation()});
    e.addEventListener('paste',ev=>{ev.preventDefault();const t=(ev.clipboardData||window.clipboardData).getData('text').replace(/\s+/g,' ');document.execCommand('insertText',false,t)});
    e.addEventListener('input',()=>onChange(e.dataset.ek,edText(e),false));
    e.addEventListener('blur',()=>onChange(e.dataset.ek,edText(e),true));
  });
}
return {ic,decorate,tag,countUp,confetti,fit,organize,agendaBody,meta,ed:{apply:edApply,on:edOn,text:edText}};
})();
