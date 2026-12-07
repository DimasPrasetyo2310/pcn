// Presentasi Private Brand (Monitoring Sales Bulanan): YTD Jan–Nov vs tahun lalu, plus pencapaian tim PB per salesperson.
// Data: paket ringkas di store_ytd_pack kind 'pb' (diunggah admin/editor lewat tombol "Unggah paket PB"), disimpan juga di
// browser (js/hemat.js packRead) sehingga hanya diunduh ulang bila ada unggahan baru. Tidak memuat data YTD besar.
// Plan per zonasi: store_ytd_review dataset 'pbplan:<zona>'; editan teks slide: 'pbtxt:<zona>'.
(function(){
const $=id=>document.getElementById(id);
const STORE='10005';
const MON=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const MONL=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const dec=(n,d)=>Math.abs(n).toFixed(d).replace('.',',');
const fu=n=>Math.round(n||0).toLocaleString('id-ID');
const rp=n=>{if(n==null||!isFinite(n))return '—';const s=n<0?'−':'';const a=Math.abs(n);return s+(a>=1e9?'Rp '+dec(a/1e9,2)+' M':a>=1e6?'Rp '+dec(a/1e6,1)+' jt':'Rp '+fu(a))};
const pct=n=>n==null||!isFinite(n)?'—':(n<0?'−':'')+dec(n,1)+'%';
const growth=(ly,ty)=>ly?(ty/ly-1)*100:null;
const sg=(v,u)=>v==null||!isFinite(v)?'Baru':(v>0?'+':v<0?'−':'')+dec(v,1)+(u||'%');
const cls=v=>v==null||!isFinite(v)?'':v>=0?'up2':'dn2';
const acls=v=>v==null||!isFinite(v)?'':v>=100?'up2':v>=80?'wr2':'dn2';
const pl=v=>v==null||!isFinite(v)?'<span class="pl" style="background:#eef3ff;color:#2563c9">Baru</span>':'<span class="pl '+cls(v)+'">'+sg(v)+'</span>';
const apl=v=>v==null||!isFinite(v)?'<span class="note-s">—</span>':'<span class="pl '+acls(v)+'">'+pct(v)+'</span>';
const title=s=>String(s).toLowerCase().replace(/(^|[\s&(\/-])\S/g,c=>c.toUpperCase());
const sum=a=>a.reduce((x,v)=>x+(v||0),0);
const A=(i,k)=>' class="a'+(k?' '+k:'')+'" style="--i:'+i+'"';
const cnt=(v,f,txt)=>'<span data-cnt="'+(v==null||!isFinite(v)?'':v)+'" data-f="'+f+'">'+txt+'</span>';

/* ---------- hitung (fungsi murni, diuji di tests/pb_calc.js) ---------- */
function spStats(p,per){
  const act=[];p.in.forEach((v,i)=>{if(v!==null&&v!==undefined)act.push(i)});
  const bud=sum(act.map(i=>per[i])),tot=sum(act.map(i=>p.in[i])),out=sum(act.map(i=>p.out[i]));
  const mon=act.map(i=>({m:i,v:p.in[i],b:per[i],ach:per[i]?p.in[i]/per[i]*100:null}));
  const hits=mon.filter(x=>x.b&&x.v>=x.b).length;
  const byAch=mon.filter(x=>x.ach!=null).slice().sort((a,b)=>b.ach-a.ach);
  const half=(lo,hi)=>{const ms=mon.filter(x=>x.m>=lo&&x.m<=hi);const b=sum(ms.map(x=>x.b));return b?sum(ms.map(x=>x.v))/b*100:null};
  return {act:act.length,bud,tot,out,ach:bud?tot/bud*100:null,hits,mon,best:byAch[0]||null,worst:byAch[byAch.length-1]||null,s1:half(0,5),s2:half(6,11),outShare:(tot+out)?out/(tot+out)*100:0};
}
// Zona yang budget per orangnya = budget per orang di file × MPP ÷ jumlah anggota tim PB di zona itu (keputusan pemilik, 7 Des 2026).
const SPLIT_ZONES=['Zona 4'];
function spPer(P,z){const b=P.budget[z];if(!b)return new Array(P.months.length).fill(0);if(!SPLIT_ZONES.includes(z))return b.per;const nz=P.sp.filter(p=>p.zona===z).length;return nz?b.per.map(v=>v*b.mpp/nz):b.per}
function scope(P,sc){
  const zs=sc==='Toko'?P.zones:[sc];const n=P.months.length;const Z=new Array(n).fill(0);
  const add=(a,b)=>a.map((v,i)=>v+(b[i]||0));
  let ty=Z,ly=Z,all=Z,allLy=Z,bud=Z;
  zs.forEach(z=>{const o=P.zone[z]||{};ty=add(ty,o.ty||Z);ly=add(ly,o.ly||Z);all=add(all,o.all_ty||Z);allLy=add(allLy,o.all_ly||Z);const b=P.budget[z];if(b)bud=add(bud,b.per.map(v=>v*b.mpp))});
  const T={ty:sum(ty),ly:sum(ly),all:sum(all),bud:sum(bud)};
  const cats=P.cat.filter(c=>zs.includes(c.z)).map(c=>({n:c.n,z:c.z,ty:sum(c.ty),ly:sum(c.ly),all:sum(c.all_ty),m:c.ty}));
  const brands=P.brand.filter(b=>zs.includes(b.z)).map(b=>({n:b.n,c:b.c,z:b.z,ty:sum(b.ty),ly:sum(b.ly),d:sum(b.ty)-sum(b.ly)}));
  const items=P.item.filter(x=>cats.some(c=>c.n===x.c)).map(x=>({no:x.no,n:x.n,c:x.c,b:x.b,q:x.q,ty:sum(x.ty),ly:sum(x.ly),d:sum(x.ty)-sum(x.ly)}));
  const people=P.sp.filter(p=>zs.includes(p.zona)).map(p=>Object.assign({},p,{st:spStats(p,spPer(P,p.zona))}));
  const newDec=(P.newDec||[]).filter(p=>zs.includes(p.zona));
  return {zs,ty,ly,all,bud,T,g:growth(T.ly,T.ty),ach:T.bud?T.ty/T.bud*100:null,share:T.all?T.ty/T.all*100:null,cats,brands,items,people,newDec};
}
const rankPeople=ps=>ps.slice().sort((a,b)=>((b.st.ach==null?-1:b.st.ach)-(a.st.ach==null?-1:a.st.ach))||(b.st.tot-a.st.tot));
const MOTIV=[
  'Bulan terbaikmu sudah membuktikan kamu bisa. Kita ulangi ritme itu, satu pelanggan demi satu pelanggan.',
  'Setiap rekomendasi Private Brand yang kamu tawarkan hari ini adalah langkah menuju 100% berikutnya.',
  'Angka bukan akhir cerita. Dengan pendampingan tim, bulan depan bisa jadi bulan pertamamu tembus target.',
  'Kenali 3 item PB andalanmu, kuasai keunggulannya, dan tawarkan ke setiap pelanggan yang tepat.',
  'Kamu tidak sendiri. Ayo kita susun target harian kecil bersama Team Leader dan kejar bareng.',
  'Konsisten mengalahkan sempurna. Sedikit lebih baik setiap hari akan terasa besar di akhir bulan.'];
window.PB_CALC={spStats,scope,rankPeople,growth,spPer};

/* ---------- state ---------- */
const CFG=window.APP_CONFIG||{};
let SB=null;const sb=()=>SB||(SB=(window.supabase&&CFG.SUPABASE_URL)?window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_PUBLISHABLE_KEY):null);
let CAN_WRITE=false,ME='',P=null,SCOPE='Toko',IDX=0,SLIDES=[],OPEN=false,EDIT=false,TEDIT=false,ANIM=!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
let PLAN={},TXT={},FS=1,saveT=null,txtT=null,LOADING=false,MSG='';

async function initMeta(){
  const S=sb();if(!S)return;const {data:{session}}=await S.auth.getSession();
  if(session){ME=session.user.email||'';const {data:r}=await S.from('user_roles').select('role').eq('user_id',session.user.id).maybeSingle();CAN_WRITE=!!r&&(r.role==='admin'||r.role==='editor')}
}
async function readPack(){
  const S=sb();const q=cols=>S.from('store_ytd_pack').select(cols).eq('store_code',STORE).eq('kind','pb').order('idx');
  const rows=async cols=>{const {data,error}=await q(cols);if(error)throw error;return data&&data.length?data:null};
  if(typeof packRead==='function'&&typeof idbStore!=='undefined')return packRead(STORE+':pb',async()=>{const r=await rows('idx,made,updated_at');return r?JSON.stringify(r):null},async()=>{const r=await rows('idx,data');return r?r.map(x=>x.data).join(''):null},idbStore);
  const r=await rows('idx,data');return r?r.map(x=>x.data).join(''):null;
}
async function load(){
  LOADING=true;MSG='';P=null;
  try{const txt=await readPack();P=txt?JSON.parse(txt):null;if(!P)MSG='Paket Private Brand belum diunggah.'+(CAN_WRITE?' Tekan tombol "Unggah paket PB" di atas untuk mengunggah file pb_pack.':' Minta admin untuk mengunggahnya.');
    const {data}=await sb().from('store_ytd_review').select('dataset,rows').eq('store_code',STORE).like('dataset','pb%:%');PLAN={};TXT={};
    (data||[]).forEach(r=>{const x=Array.isArray(r.rows)?r.rows[0]:null;if(!x)return;const k=r.dataset.slice(r.dataset.indexOf(':')+1);if(r.dataset.startsWith('pbplan:'))PLAN[k]={text:x.text||'',by:x.by,at:x.at,saved:x.text||''};else if(r.dataset.startsWith('pbtxt:')&&x.map)TXT[k]=x.map})}
  catch(e){MSG='Gagal memuat paket Private Brand: '+((e&&e.message)||e)}
  LOADING=false;
}
async function gunzipText(buf){let u=new Uint8Array(buf);
  for(let k=0;k<3&&u[0]===0x1f&&u[1]===0x8b;k++){if(!window.DecompressionStream)throw new Error('Browser ini belum bisa membuka file .gz. Pakai Chrome atau Edge terbaru.');u=new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())}
  return new TextDecoder().decode(u).replace(/^\uFEFF/,'')}
async function upload(file){
  const m=$('pbp-umsg');const say=t=>{if(m)m.textContent=t;const s=$('pbp-stmsg');if(s)s.textContent=t};
  try{say('Membaca '+file.name+'…');const txt=await gunzipText(await file.arrayBuffer());let o;try{o=JSON.parse(txt)}catch(e){throw new Error('Isi file tidak bisa dibaca ('+file.name+', '+Math.round(file.size/1024)+' KB). Unduh ulang file pb_pack_10005_2026-11.json.gz lalu coba lagi.')}
    if(o&&o.main&&o.item)throw new Error('File '+file.name+' adalah data YTD, unggah di halaman YTD. Untuk presentasi ini pilih file pb_pack_10005_2026-11.json.gz.');
    if(!o||o.v!==1||!o.sp||!o.zone)throw new Error('Format file tidak dikenali ('+file.name+'). Pilih file pb_pack_10005_2026-11.json.gz.');
    if(String(o.store)!==STORE)throw new Error('File ini bukan untuk toko '+STORE+'.');
    const S=sb();const del=await S.from('store_ytd_pack').delete().eq('store_code',STORE).eq('kind','pb');if(del.error)throw del.error;
    const CH=900000,raw=JSON.stringify(o);for(let i=0,k=0;i<raw.length;i+=CH,k++){say('Mengunggah bagian '+(k+1)+'…');const r=await S.from('store_ytd_pack').insert({store_code:STORE,kind:'pb',idx:k,data:raw.slice(i,i+CH),made:o.made||null});if(r.error)throw r.error}
    say('Paket tersimpan.');await load();refresh();
  }catch(e){say('Gagal mengunggah: '+((e&&e.message)||e))}
}

/* ---------- slide ---------- */
function periodTxt(){return '1 Jan – '+(+P.period.to.slice(8))+' '+MON[+P.period.to.slice(5,7)-1]+' '+P.period.to.slice(0,4)}
const scName=()=>SCOPE==='Toko'?'Seluruh toko':SCOPE;
function frame(t,body,i,n){
  return '<div class="slide"><div class="s-head"><div class="s-eyebrow">Private Brand · '+esc(scName())+' · '+esc(periodTxt())+' vs 2025</div><div class="s-title">'+t+'</div></div><div class="s-body">'+body+'</div>'+
    '<div class="s-foot"><span><span class="s-logo">PCN</span><b>MITRA10 Percetakan Negara</b> · Presentasi Private Brand · Sales exclude tax</span><span class="pg">'+(i+1)+' / '+n+'</span></div></div>';
}
function monthSvg(X,W,H){
  const m={t:26,r:12,b:28,l:62};const rows=P.months.map((mm,i)=>({n:MON[+mm.slice(5)-1],a:X.ly[i],b:X.ty[i],c:X.bud[i]}));const max=Math.max(1,...rows.map(r=>Math.max(r.a,r.b,r.c)))*1.12;
  const raw=max/5,p=Math.pow(10,Math.floor(Math.log10(raw))),step=[1,2,2.5,5,10].map(k=>k*p).find(s=>s>=raw);
  const y=v=>m.t+(H-m.t-m.b)*(1-v/max);const bw=(W-m.l-m.r)/rows.length,gw=Math.min(bw*.78,64),w1=gw/2-1;const cx=i=>m.l+bw*i+bw/2;
  let s='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Private Brand per bulan">';
  for(let v=0;v<=max;v+=step)s+='<line x1="'+m.l+'" x2="'+(W-m.r)+'" y1="'+y(v)+'" y2="'+y(v)+'" stroke="#e3e8f0"/><text x="'+(m.l-8)+'" y="'+(y(v)+4)+'" text-anchor="end" font-size="12" fill="#66728a">'+(v>=1e9?dec(v/1e9,1)+' M':v?dec(v/1e6,0)+' jt':'0')+'</text>';
  rows.forEach((r,i)=>{const x0=cx(i)-gw/2;s+='<rect class="vb" style="--i:'+i+'" x="'+x0+'" y="'+y(r.a)+'" width="'+w1+'" height="'+(y(0)-y(r.a))+'" rx="2" fill="#a9b6cc"/>'+
    '<rect class="vb" style="--i:'+i+'" x="'+(x0+w1+2)+'" y="'+y(Math.max(0,r.b))+'" width="'+w1+'" height="'+(y(0)-y(Math.max(0,r.b)))+'" rx="2" fill="'+(r.c&&r.b<r.c?'#e0675b':'#2563c9')+'"/>'+
    '<text x="'+cx(i)+'" y="'+(H-9)+'" text-anchor="middle" font-size="12" fill="#66728a">'+r.n+'</text>'});
  s+='<polyline class="ln" fill="none" stroke="#f5a800" stroke-width="2.5" stroke-dasharray="6 5" points="'+rows.map((r,i)=>cx(i)+','+y(r.c)).join(' ')+'"/>';
  return s+'</svg>';
}
function hbars(arr,col){const mx=Math.max(1,...arr.map(b=>Math.abs(b.d)));
  return arr.length?'<div class="hb">'+arr.map((b,i)=>'<div class="r a left" style="--i:'+i+'"><div class="n">'+esc(b.n)+'<small>'+esc(title(b.c))+' · '+rp(b.ly)+' → '+rp(b.ty)+'</small></div><div class="bw"><i class="grow" style="--i:'+i+';width:'+Math.max(2,Math.round(100*Math.abs(b.d)/mx))+'%;background:'+col+'"></i></div><div class="v '+cls(b.d)+'">'+rp(b.d)+'<small>'+sg(growth(b.ly,b.ty))+'</small></div></div>').join('')+'</div>':'<div class="note-s">Tidak ada.</div>'}
const medal=k=>k===0?'🥇':k===1?'🥈':k===2?'🥉':String(k+1);
const colr=a=>a==null?'#a9b6cc':a>=100?'#0e6b49':a>=80?'#5fae8b':a>=60?'#e0a33a':'#b4271c';

function build(){
  if(!P){SLIDES=[];return}
  const X=scope(P,SCOPE),nm=scName(),S=[];const R=rankPeople(X.people);const EMPTY='<div class="spot a zoom"><div class="h"><b>Belum ada anggota tim PB yang dinilai di '+esc(nm)+'</b></div><div class="d">'+(X.newDec.length?'Anggota baru ('+X.newDec.map(p=>esc(p.name)).join(', ')+') mulai bergabung Desember, jadi pencapaiannya akan terlihat di periode berikutnya. Selamat bergabung!':'Belum ada salesperson Private Brand di zona ini.')+'</div></div>';const PG=12,pages=Math.max(1,Math.ceil(R.length/PG));const SEC=(o,s)=>{o.sec=s;S.push(o)};
  // Judul
  SEC({t:'Judul',h:(i,n)=>'<div class="slide s-cover"><div class="blob" style="width:420px;height:420px;right:-90px;top:-120px;background:#5a8ee0"></div><div class="blob b2" style="width:300px;height:300px;right:240px;bottom:-140px;background:#f5a800"></div>'+
    '<div class="c-in"><div'+A(0,'fade')+'><div class="c-badge"><i>PCN</i>MITRA10 Percetakan Negara · Tim Private Brand</div></div>'+
    '<div'+A(1,'left')+'><div class="c-title">Private Brand '+esc(nm)+'<br>Januari – November 2026</div></div>'+
    '<div'+A(2)+'><div class="c-sub">Bagaimana Private Brand kita bergerak sepanjang tahun, siapa yang paling bersinar, dan apa yang kita kejar berikutnya. Dibanding periode yang sama 2025.</div></div></div>'+
    '<div class="c-stats">'+
    '<div'+A(3,'zoom')+'><div class="c-stat"><div class="l">Penjualan PB</div><div class="v">'+cnt(X.T.ty,'rp',rp(X.T.ty))+'</div><div class="s">2025: '+rp(X.T.ly)+'</div></div></div>'+
    '<div'+A(4,'zoom')+'><div class="c-stat"><div class="l">Growth</div><div class="v '+cls(X.g)+'">'+cnt(X.g,'sg',sg(X.g))+'</div><div class="s">Selisih '+rp(X.T.ty-X.T.ly)+'</div></div></div>'+
    '<div'+A(5,'zoom')+'><div class="c-stat"><div class="l">Pencapaian budget PB</div><div class="v '+acls(X.ach)+'">'+cnt(X.ach,'pct',pct(X.ach))+'</div><div class="s">Budget '+rp(X.T.bud)+'</div></div></div>'+
    '<div'+A(6,'zoom')+'><div class="c-stat"><div class="l">Porsi PB</div><div class="v">'+cnt(X.share,'pct',pct(X.share))+'</div><div class="s">dari total penjualan</div></div></div>'+
    '</div><div class="s-foot" style="color:#a9b9d3;border:0;bottom:18px"><span></span><span class="pg" style="color:#fff">'+(i+1)+' / '+n+'</span></div></div>'},'Pembuka');
  SEC({t:'Agenda',h:(i,n)=>frame('Yang akan kita bahas · '+esc(nm),window.DECK?DECK.agendaBody(SLIDES):'',i,n)},'Pembuka');
  // Ringkasan
  SEC({t:'Ringkasan eksekutif',h:(i,n)=>{const good=[],bad=[];
    (X.g>=0?good:bad).push('Penjualan Private Brand '+(X.g>=0?'naik':'turun')+' <b>'+sg(X.g)+'</b> dibanding 2025, sekarang <b>'+rp(X.T.ty)+'</b>.');
    (X.ach>=100?good:bad).push(X.ach>=100?'Budget PB tercapai <b>'+pct(X.ach)+'</b>, lebih '+rp(X.T.ty-X.T.bud)+'.':'Budget PB baru tercapai <b>'+pct(X.ach)+'</b>, masih kurang '+rp(X.T.bud-X.T.ty)+'.');
    const cu=X.cats.filter(c=>c.ty>c.ly).sort((a,b)=>(b.ty-b.ly)-(a.ty-a.ly)),cd=X.cats.filter(c=>c.ty<c.ly).sort((a,b)=>(a.ty-a.ly)-(b.ty-b.ly));
    if(cu.length)good.push('Kategori yang paling mendorong: '+cu.slice(0,2).map(c=>'<b>'+esc(title(c.n))+'</b> ('+sg(growth(c.ly,c.ty))+')').join(', ')+'.');
    if(cd.length)bad.push('Masih di bawah tahun lalu: '+cd.slice(0,3).map(c=>'<b>'+esc(title(c.n))+'</b> ('+sg(growth(c.ly,c.ty))+')').join(', ')+'.');
    const bu=X.brands.slice().sort((a,b)=>b.d-a.d)[0],bd=X.brands.slice().sort((a,b)=>a.d-b.d)[0];
    if(bu&&bu.d>0)good.push('<b>'+esc(bu.n)+'</b> jadi brand dengan kenaikan terbesar (+'+rp(bu.d)+').');if(bd&&bd.d<0)bad.push('<b>'+esc(bd.n)+'</b> paling banyak turun ('+rp(bd.d)+').');
    const hit=X.people.filter(p=>p.st.hits>0).length,never=X.people.filter(p=>p.st.hits===0).length;
    if(R[0])good.push('<b>'+esc(R[0].name)+'</b> memimpin pencapaian tim dengan <b>'+pct(R[0].st.ach)+'</b>.');
    if(hit)good.push('<b>'+hit+'</b> dari '+X.people.length+' rekan pernah menembus 100% di setidaknya satu bulan.');
    if(never)bad.push('<b>'+never+'</b> rekan belum pernah menembus 100%. Kita dampingi bersama.');
    const li=a=>a.map((x,k)=>'<li class="a fade" style="--i:'+(k+2)+'">'+x+'</li>').join('');
    return frame('Gambaran singkat · '+esc(nm),'<div class="cols"><div class="box a left"><div class="s-h3"><i></i>Kabar baik</div><ul>'+(li(good)||'<li>—</li>')+'</ul></div><div class="box a right"><div class="s-h3"><i></i>Yang perlu kita perbaiki</div><ul>'+(li(bad)||'<li>Tidak ada yang mengkhawatirkan di periode ini.</li>')+'</ul></div></div>',i,n)}},'Ringkasan');
  // Pencapaian per zonasi
  SEC({t:'Detail zonasi',h:(i,n)=>{
    const tiles=[['PB 2025',rp(X.T.ly),'',X.T.ly,'rp'],['PB 2026',rp(X.T.ty),'<span class="'+cls(X.g)+'">'+sg(X.g)+'</span>',X.T.ty,'rp',1],['Selisih',rp(X.T.ty-X.T.ly),'',X.T.ty-X.T.ly,'rp'],['Budget PB',rp(X.T.bud),'',X.T.bud,'rp'],['Pencapaian',pct(X.ach),(X.T.ty>=X.T.bud?'Lebih ':'Kurang ')+rp(Math.abs(X.T.ty-X.T.bud)),X.ach,'pct'],['Porsi PB',pct(X.share),'dari '+rp(X.T.all),X.share,'pct']];
    let body='<div class="tiles">'+tiles.map((t,k)=>'<div'+A(k,'zoom')+'><div class="tile'+(t[5]?' hl':'')+'"><div class="l">'+t[0]+'</div><div class="v '+(k===2?cls(t[3]):k===4?acls(t[3]):'')+'">'+cnt(t[3],t[4],t[1])+'</div><div class="s">'+t[2]+'</div></div></div>').join('')+'</div>';
    const chart='<div class="s-h3"><i></i>PB per bulan (abu 2025, biru 2026, merah = di bawah budget, garis kuning = budget)</div><div class="chart-s">'+monthSvg(X,SCOPE==='Toko'?660:1184,330)+'</div>';
    if(SCOPE==='Toko'){
      body+='<div class="cols" style="height:auto;margin-top:16px;grid-template-columns:1.15fr 1fr"><div'+A(7,'fade')+'>'+chart+'</div><div'+A(8,'right')+'><div class="s-h3"><i></i>Pencapaian per zonasi</div><table class="st"><thead><tr><th>Zona</th><th>PB 2026</th><th>Growth</th><th>Ach.</th><th>Porsi</th></tr></thead><tbody>'+
        P.zones.map(z=>{const o=scope(P,z);return '<tr class="'+(o.T.ty<o.T.ly?'neg':'')+'"><td><b>'+z+'</b></td><td>'+rp(o.T.ty)+'</td><td>'+pl(o.g)+'</td><td>'+apl(o.ach)+'</td><td>'+pct(o.share)+'</td></tr>'}).join('')+
        '<tr class="tot"><td>Total</td><td>'+rp(X.T.ty)+'</td><td>'+pl(X.g)+'</td><td>'+apl(X.ach)+'</td><td>'+pct(X.share)+'</td></tr></tbody></table></div></div>';
    }else body+='<div'+A(7,'fade')+' style="margin-top:16px">'+chart+'</div>';
    return frame('Pencapaian Private Brand · '+esc(nm),body,i,n)}},'Ringkasan');
  // Kategori
  SEC({t:'Detail kategori',h:(i,n)=>{const cs=X.cats.filter(c=>c.ty||c.ly);const neg=cs.filter(c=>c.ty<c.ly).sort((a,b)=>(a.ty-a.ly)-(b.ty-b.ly));
    const tb='<table class="st" style="font-size:'+(cs.length>8?13:14.5)+'px"><thead><tr><th>Kategori</th>'+(SCOPE==='Toko'?'<th>Zona</th>':'')+'<th>PB 2025</th><th>PB 2026</th><th>Growth</th><th>Selisih</th><th>Porsi PB</th></tr></thead><tbody>'+
      cs.map((c,k)=>'<tr class="a fade '+(c.ty<c.ly?'neg':'')+'" style="--i:'+k+'"><td><b>'+esc(title(c.n))+'</b></td>'+(SCOPE==='Toko'?'<td>'+c.z.replace('Zona ','Z')+'</td>':'')+'<td>'+rp(c.ly)+'</td><td>'+rp(c.ty)+'</td><td>'+pl(growth(c.ly,c.ty))+'</td><td class="'+cls(c.ty-c.ly)+'">'+rp(c.ty-c.ly)+'</td><td>'+pct(c.all?c.ty/c.all*100:null)+'</td></tr>').join('')+'</tbody></table>';
    let sp='';
    if(!neg.length)sp='<div class="spot ok a zoom" style="--i:1"><div class="h"><b>Semua kategori tumbuh</b><span>✓</span></div><div class="d">Semua kategori PB lebih baik dari tahun lalu. Mantap!</div></div>';
    else{sp='<div class="spot-tag a fade">Kategori PB yang masih turun</div>';neg.slice(0,4).forEach((c,k)=>{const bd=X.brands.filter(b=>b.c===c.n&&b.d<0).sort((a,b)=>a.d-b.d).slice(0,3);
      sp+='<div class="spot pulse a right" style="--i:'+(k+1)+'"><div class="h"><b>'+esc(title(c.n))+'</b><span>'+sg(growth(c.ly,c.ty))+'</span></div><div class="d">Turun <b>'+rp(c.ty-c.ly)+'</b><br>Brand penyebab: '+(bd.length?bd.map(b=>'<b>'+esc(b.n)+'</b> ('+rp(b.d)+')').join(', '):'-')+'</div></div>'});
      if(neg.length>4)sp+='<div class="note-s">+'+(neg.length-4)+' kategori lain juga turun (lihat tabel).</div>'}
    return frame('Bagaimana tiap kategori PB bergerak · '+esc(nm),'<div class="cols c64"><div>'+tb+'</div><div>'+sp+'</div></div>',i,n)}},'Kategori');
  // Master brand
  SEC({t:'Master brand',h:(i,n)=>{const up=X.brands.filter(b=>b.d>0).sort((a,b)=>b.d-a.d).slice(0,10),dn=X.brands.filter(b=>b.d<0).sort((a,b)=>a.d-b.d).slice(0,10);
    return frame('Brand PB yang naik dan yang turun · '+esc(nm),'<div class="cols"><div><div class="s-h3 a fade"><i></i>Brand yang paling banyak menambah penjualan</div>'+hbars(up,'#0e6b49')+'</div><div><div class="s-h3 a fade"><i></i>Brand yang paling menahan penjualan</div>'+hbars(dn,'#b4271c')+'</div></div>',i,n)}},'Brand & item');
  // Item per kategori (2 kategori per slide)
  const icats=X.cats.filter(c=>c.ty||c.ly).sort((a,b)=>b.ty-a.ty);
  const itbl=(c,k0)=>{const its=X.items.filter(x=>x.c===c.n).sort((a,b)=>b.ty-a.ty).slice(0,8);const dn=X.items.filter(x=>x.c===c.n&&x.d<0).sort((a,b)=>a.d-b.d)[0];
    return '<div><div class="s-h3 a fade" style="--i:'+k0+'"><i></i>'+esc(title(c.n))+' · '+rp(c.ty)+' <span class="pl '+cls(growth(c.ly,c.ty))+'" style="margin-left:6px">'+sg(growth(c.ly,c.ty))+'</span></div>'+
    '<table class="st it"><colgroup><col style="width:52%"><col style="width:24%"><col style="width:24%"></colgroup><thead><tr><th>Item</th><th>PB 2026<small class="lyh">2025</small></th><th>Selisih</th></tr></thead><tbody>'+
    (its.length?its.map((x,k)=>'<tr class="a fade" style="--i:'+(k0+k+1)+'"><td><div class="ell"><b>'+esc(x.n)+'</b></div><div class="note-s ell" style="margin:0">'+esc(x.no)+' · '+esc(x.b)+'</div></td><td>'+rp(x.ty)+'<div class="lyv">'+rp(x.ly)+'</div></td><td class="'+cls(x.d)+'"><b>'+rp(x.d)+'</b></td></tr>').join(''):'<tr><td colspan="3">Tidak ada.</td></tr>')+'</tbody></table>'+
    (dn?'<div class="note-s" style="margin-top:6px">Turun terbesar: <b>'+esc(dn.n)+'</b> ('+rp(dn.d)+')</div>':'')+'</div>'};
  for(let k=0;k<icats.length;k+=2){const pair=icats.slice(k,k+2);SEC({t:'Item per kategori'+(icats.length>2?' '+(k/2+1):''),h:(i,n)=>frame('Item PB andalan per kategori · '+esc(nm),'<div class="cols" style="grid-template-columns:'+(pair.length>1?'1fr 1fr':'1fr')+';gap:18px">'+pair.map((c,j)=>itbl(c,j*10)).join('')+'</div>',i,n)},'Brand & item')}
  // Tim PB
  SEC({t:'Tim Private Brand',h:(i,n)=>{const zs=X.zs;
    return frame('Tim Private Brand kita · '+esc(nm),'<div class="cols" style="grid-template-columns:repeat('+Math.min(zs.length,3)+',1fr);gap:16px">'+zs.map((z,k)=>{const ps=X.people.filter(p=>p.zona===z),nd=X.newDec.filter(p=>p.zona===z),b=P.budget[z];
      return '<div class="box a zoom" style="--i:'+k+'"><div class="s-h3"><i></i>'+z+' · '+(ps.length+nd.length)+' orang</div><div class="note-s" style="margin:0 0 8px">Budget PB per orang '+rp(b?sum(spPer(P,z))/b.per.length:null)+'/bulan · MPP budget '+(b?b.mpp:'—')+(SPLIT_ZONES.includes(z)?' (budget zona dibagi '+ps.length+' orang)':'')+'</div><ul>'+
        ps.map(p=>'<li><b>'+esc(p.name)+'</b>'+(p.newNote?' <span class="pl" style="background:#eef3ff;color:#2563c9">'+esc(p.newNote)+'</span>':'')+'</li>').join('')+
        nd.map(p=>'<li><b>'+esc(p.name)+'</b> <span class="pl" style="background:#fff4d6;color:#8a5a00">Anggota baru Desember</span></li>').join('')+(ps.length+nd.length?'':'<li>Belum ada anggota tim PB.</li>')+'</ul></div>'}).join('')+'</div>'+
      '<div class="note-s a fade" style="--i:6;margin-top:10px">Pencapaian dihitung dari penjualan PB di kategori zonasi masing-masing dibanding budget PB per orang. Bulan sebelum karyawan baru mulai tidak dihitung.</div>',i,n)}},'Salesperson');
  // Ranking
  SEC({t:'Ranking pencapaian',h:(i,n)=>{
    if(!R.length)return frame('Siapa yang memimpin · '+esc(nm),EMPTY,i,n);
    const top=R.slice(0,5),bot=R.length>5?R.slice(-Math.min(5,R.length-5)).reverse():[];
    const card=(p,k,lo)=>'<div class="spc a '+(lo?'right':'left')+'" style="--i:'+k+'"><div class="rk">'+(lo?R.length-k:medal(k))+'</div><div style="min-width:0"><div class="nm">'+esc(p.name)+(p.newNote?' <small style="color:#2563c9">· baru</small>':'')+'</div><div class="sb">'+esc(p.zona)+' · '+rp(p.st.tot)+' / '+rp(p.st.bud)+' · '+p.st.hits+' bulan ≥100%</div><div class="pb"><i class="grow" style="--i:'+k+';width:'+Math.min(100,Math.max(1,p.st.ach||0))+'%;background:'+colr(p.st.ach)+'"></i></div></div><div class="vv"><b style="color:'+colr(p.st.ach)+'">'+pct(p.st.ach)+'</b><small>'+(p.st.out?'+ luar zona '+rp(p.st.out):'')+'</small></div></div>';
    return frame('Siapa yang memimpin · '+esc(nm),'<div class="cols"><div><div class="s-h3 a fade"><i></i>5 pencapaian tertinggi</div><div class="spg" style="grid-template-columns:1fr">'+top.map((p,k)=>card(p,k)).join('')+'</div></div>'+
      '<div><div class="s-h3 a fade"><i></i>'+(bot.length?bot.length+' pencapaian terendah':'')+'</div><div class="spg" style="grid-template-columns:1fr">'+bot.map((p,k)=>card(p,k,1)).join('')+'</div></div></div>',i,n)}},'Salesperson');
  for(let pg=0;pg<pages;pg++)SEC({t:'Ranking lengkap'+(pages>1?' '+(pg+1):''),h:(i,n)=>{
    if(!R.length)return frame('Pencapaian seluruh tim PB · '+esc(nm),EMPTY,i,n);const rows=R.slice(pg*PG,pg*PG+PG);
    return frame('Pencapaian seluruh tim PB · '+esc(nm)+(pages>1?' ('+(pg+1)+'/'+pages+')':''),'<table class="st" style="font-size:14px"><thead><tr><th>#</th><th>Nama</th>'+(SCOPE==='Toko'?'<th>Zona</th>':'')+'<th>PB zonasi</th><th>Budget</th><th>Ach.</th><th>Bulan ≥100%</th><th>PB di luar zonasi</th><th>Luar zonasi terbesar</th></tr></thead><tbody>'+
      rows.map((p,j)=>{const k=pg*PG+j;return '<tr class="a fade '+((p.st.ach||0)<60?'neg':'')+'" style="--i:'+j+'"><td>'+medal(k)+'</td><td style="text-align:left"><b>'+esc(p.name)+'</b>'+(p.newNote?'<div class="note-s" style="margin:0">'+esc(p.newNote)+'</div>':'')+'</td>'+(SCOPE==='Toko'?'<td>'+p.zona.replace('Zona ','Z')+'</td>':'')+'<td>'+rp(p.st.tot)+'</td><td>'+rp(p.st.bud)+'</td><td>'+apl(p.st.ach)+'</td><td><b>'+p.st.hits+'</b> / '+p.st.act+'</td><td>'+rp(p.st.out)+' <span class="note-s">('+pct(p.st.outShare)+')</span></td><td class="note-s">'+(p.outTop&&p.outTop[0]?esc(title(p.outTop[0][0])):'—')+'</td></tr>'}).join('')+'</tbody></table>'+
      '<div class="note-s">"PB di luar zonasi" = penjualan PB di kategori zona lain; hanya informasi, tidak ikut menghitung pencapaian.</div>',i,n)}},'Salesperson');
  // Tren bulanan
  for(let pg=0;pg<pages;pg++)SEC({t:'Tren bulanan'+(pages>1?' '+(pg+1):''),h:(i,n)=>{
    if(!R.length)return frame('Perjalanan tiap rekan sepanjang tahun · '+esc(nm),EMPTY,i,n);const rows=R.slice(pg*PG,pg*PG+PG);
    const cell=(p,mi)=>{const x=p.st.mon.find(o=>o.m===mi);if(!x)return '<td style="background:#f1f4f9;color:#9aa6b8">·</td>';const a=x.ach;const bg=a==null?'#f1f4f9':a>=100?'rgba(14,107,73,.85)':a>=80?'rgba(95,174,139,.55)':a>=60?'rgba(224,163,58,.45)':'rgba(180,39,28,.28)';return '<td style="background:'+bg+';color:'+(a>=100?'#fff':'#0e1a2b')+'">'+(a==null?'—':Math.round(a))+'</td>'};
    return frame('Perjalanan tiap rekan sepanjang tahun · '+esc(nm)+(pages>1?' ('+(pg+1)+'/'+pages+')':''),'<table class="st hm" style="font-size:14px"><thead><tr><th>Nama</th>'+P.months.map(m=>'<th>'+MON[+m.slice(5)-1]+'</th>').join('')+'<th>Sem 1</th><th>Sem 2</th><th>Terbaik</th></tr></thead><tbody>'+
      rows.map((p,k)=>'<tr class="a fade" style="--i:'+k+'"><td style="text-align:left"><b>'+esc(p.name)+'</b></td>'+P.months.map((m,mi)=>cell(p,mi)).join('')+'<td>'+apl(p.st.s1)+'</td><td>'+apl(p.st.s2)+'</td><td class="note-s">'+(p.st.best?MON[p.st.best.m]+' '+pct(p.st.best.ach):'—')+'</td></tr>').join('')+'</tbody></table>'+
      '<div class="note-s">Angka = % pencapaian bulan itu. Hijau tua ≥100%, hijau 80–99%, kuning 60–79%, merah < 60%, titik = belum bergabung. Sem 1 = Jan–Jun, Sem 2 = Jul–Nov.</div>',i,n)}},'Salesperson');
  // Paling sering 100%
  const champs=X.people.filter(p=>p.st.hits>0).sort((a,b)=>b.st.hits-a.st.hits||(b.st.ach||0)-(a.st.ach||0));
  SEC({t:'Paling sering 100%',fx:champs.length?'confetti':null,h:(i,n)=>{
    if(!X.people.length)return frame('Paling sering tembus 100% · '+esc(nm),EMPTY,i,n);
    if(!champs.length)return frame('Paling sering tembus 100% · '+esc(nm),'<div class="spot a zoom"><div class="h"><b>Belum ada yang menembus 100% di zona ini</b></div><div class="d">Podium ini masih kosong dan menunggu nama pertama. Siapa yang mengisinya bulan depan?</div></div>',i,n);
    const pod=champs.slice(0,3),rest=champs.slice(3);const order=pod.length===3?[1,0,2]:pod.length===2?[1,0]:[0];const H=[300,235,185];
    return '<div class="slide"><canvas class="confetti" width="1280" height="720" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:5"></canvas><div class="s-head"><div class="s-eyebrow">Private Brand · '+esc(nm)+' · '+esc(periodTxt())+'</div><div class="s-title">Paling sering tembus 100% · '+esc(nm)+'</div></div><div class="s-body">'+
      '<div class="champ"><div class="podium">'+order.map(j=>{const p=pod[j];return '<div class="pd a zoom" style="--i:'+(3-j)+'"><div class="pd-n">'+medal(j)+'<b>'+esc(p.name)+'</b><small>'+esc(p.zona)+' · rata-rata '+pct(p.st.ach)+'</small></div><div class="pd-b grow" style="height:'+H[j]+'px"><span>'+p.st.hits+'</span><small>bulan ≥100%</small></div></div>'}).join('')+'</div>'+
      '<div class="champ-r"><div class="s-h3 a fade" style="--i:4"><i></i>Juga pernah menembus 100%</div>'+(rest.length?'<div class="champ-l">'+rest.slice(0,8).map((p,k)=>'<div class="cl a fade" style="--i:'+(5+k)+'"><span class="k">'+(k+4)+'</span><span class="n">'+esc(p.name)+'<small>'+esc(p.zona)+' · rata-rata '+pct(p.st.ach)+'</small></span><span class="v">'+p.st.hits+' bln</span></div>').join('')+'</div>'+(rest.length>8?'<div class="note-s">+'+(rest.length-8)+' rekan lainnya.</div>':''):'<div class="note-s">—</div>')+
      '<div class="champ-th">Terima kasih sudah jadi contoh untuk tim. Ayo tularkan caranya!</div></div></div></div>'+
      '<div class="s-foot"><span><span class="s-logo">PCN</span><b>MITRA10 Percetakan Negara</b> · Presentasi Private Brand</span><span class="pg">'+(i+1)+' / '+n+'</span></div></div>'}},'Salesperson');
  // Belum pernah 100%
  SEC({t:'Belum pernah 100%',h:(i,n)=>{const never=X.people.filter(p=>p.st.hits===0).sort((a,b)=>(b.st.ach||0)-(a.st.ach||0));
    if(!X.people.length)return frame('Terus melangkah bersama · '+esc(nm),EMPTY,i,n);
    if(!never.length)return frame('Terus melangkah bersama · '+esc(nm),'<div class="spot ok a zoom"><div class="h"><b>Semua rekan pernah menembus 100%</b><span>✓</span></div><div class="d">Setiap orang di tim ini sudah pernah mencapai target bulanannya. Luar biasa, pertahankan!</div></div>',i,n);
    const show=never.slice(0,8);
    return frame('Terus melangkah bersama · '+esc(nm),'<div class="note-s a fade" style="font-size:14px;margin-bottom:10px">Belum menembus 100% bukan berarti belum berprogres. Ini bulan terbaik masing-masing, dan dari sana kita mulai.</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:12px 18px">'+
      show.map((p,k)=>{const b=p.st.best;return '<div class="motiv a zoom" style="--i:'+k+'"><div class="h"><b>'+esc(p.name)+'</b><span>'+esc(p.zona)+(p.newNote?' · baru':'')+'</span></div><div class="d">Bulan terbaik: <b>'+(b?MONL[b.m]+' '+pct(b.ach):'—')+'</b>'+(b&&b.ach<100?' · kurang '+rp(b.b-b.v)+' lagi untuk 100%':'')+'</div><div class="q">“'+esc(MOTIV[k%MOTIV.length])+'”</div></div>'}).join('')+'</div>'+
      (never.length>show.length?'<div class="note-s" style="margin-top:8px">+'+(never.length-show.length)+' rekan lainnya.</div>':''),i,n)}},'Salesperson');
  // Plan
  SEC({t:'Plan',h:(i,n)=>{const p=PLAN[SCOPE];const lines=(p&&p.text?p.text:'').split('\n').map(s=>s.replace(/^[-•*]\s*/,'').trim()).filter(Boolean);
    const cd=X.cats.filter(c=>c.ty<c.ly).sort((a,b)=>(a.ty-a.ly)-(b.ty-b.ly));const bd=X.brands.slice().sort((a,b)=>a.d-b.d)[0];const never=X.people.filter(p=>p.st.hits===0).length;
    const facts=['Penjualan PB '+rp(X.T.ty)+', '+(X.g>=0?'naik':'turun')+' <b class="'+cls(X.g)+'">'+sg(X.g)+'</b> dari 2025.','Budget PB tercapai <b>'+pct(X.ach)+'</b>.',cd.length?'Kategori yang masih turun: '+cd.slice(0,3).map(c=>'<b>'+esc(title(c.n))+'</b>').join(', ')+'.':'Semua kategori PB lebih baik dari tahun lalu.',bd&&bd.d<0?'Paling menahan: <b>'+esc(bd.n)+'</b> ('+rp(bd.d)+').':'',never?never+' rekan belum pernah menembus 100%.':''].filter(Boolean);
    return frame('Langkah kita berikutnya · '+esc(nm),'<div class="cols" style="grid-template-columns:1fr 1.35fr"><div class="box a left"><div class="s-h3"><i></i>Yang kita lihat dari data</div><ul>'+facts.map((x,k)=>'<li class="a fade" style="--i:'+(k+1)+'">'+x+'</li>').join('')+'</ul></div>'+
      '<div class="box navy a right plan-col" style="--i:1"><div class="s-h3"><i></i>Rencana kita · '+esc(nm)+(p&&p.text&&!p.preview?'':'<span class="draft">'+(p&&p.preview?'Pratinjau':'Belum diisi')+'</span>')+'</div>'+(lines.length?'<ul>'+lines.map((x,k)=>'<li class="a fade" style="--i:'+(k+2)+'">'+esc(x)+'</li>').join('')+'</ul>':'<div class="note-s a fade" style="--i:2;color:#c9d6ea;margin:4px 0 12px">Rencana Private Brand untuk '+esc(nm.toLowerCase())+' belum ditulis. '+(CAN_WRITE?'<b>Klik kotak ini</b> atau tombol <b>Edit plan</b> untuk menulisnya; isinya tersimpan otomatis.':'Team Leader akan mengisinya.')+'</div><ol class="plan-blank">'+[1,2,3,4,5].map(k=>'<li class="a fade" style="--i:'+(k+2)+'"></li>').join('')+'</ol>')+
      (p&&p.by&&!p.preview?'<div class="note-s" style="color:#a9b9d3;margin-top:10px">Disimpan oleh '+esc(p.by)+(p.at?' · '+esc(String(p.at).slice(0,16).replace('T',' ')):'')+'</div>':'')+'</div></div>',i,n)}},'Tindak lanjut');
  // Ringkasan penjualan PB vs non PB per MPP
  for(let pg=0;pg<pages;pg++)SEC({t:'Ringkasan per MPP'+(pages>1?' '+(pg+1):''),h:(i,n)=>{
    if(!R.length)return frame('Penjualan PB dan non PB per MPP · '+esc(nm),EMPTY,i,n);
    const row=p=>{const pbv=p.st.tot+p.st.out,all=sum(p.all.map(v=>v||0)),non=Math.max(0,all-pbv);return {p,pbv,non,all,sh:all?pbv/all*100:null}};
    const rowsAll=X.people.map(row).sort((a,b)=>b.all-a.all),rows=rowsAll.slice(pg*PG,pg*PG+PG);
    const T=rowsAll.reduce((o,r)=>{o.pb+=r.pbv;o.non+=r.non;o.all+=r.all;return o},{pb:0,non:0,all:0});
    const mx=Math.max(1,...rowsAll.map(r=>r.all));
    return frame('Penjualan PB dan non PB per MPP · '+esc(nm)+(pages>1?' ('+(pg+1)+'/'+pages+')':''),
      '<div class="tiles" style="grid-template-columns:repeat(4,1fr);margin-bottom:12px">'+[['Total penjualan tim',rp(T.all),T.all],['Private Brand',rp(T.pb),T.pb,1],['Non Private Brand',rp(T.non),T.non],['Porsi PB',pct(T.all?T.pb/T.all*100:null),T.all?T.pb/T.all*100:null]].map((t,k)=>'<div'+A(k,'zoom')+'><div class="tile'+(t[3]?' hl':'')+'" style="padding:12px 16px"><div class="l">'+t[0]+'</div><div class="v" style="font-size:26px">'+t[1]+'</div></div></div>').join('')+'</div>'+
      '<table class="st" style="font-size:14px"><colgroup><col style="width:4%"><col style="width:22%"><col style="width:7%"><col style="width:13%"><col style="width:13%"><col style="width:13%"><col style="width:8%"><col style="width:20%"></colgroup><thead><tr><th>#</th><th>Nama</th><th>Zona</th><th>Private Brand</th><th>Non PB</th><th>Total</th><th>Porsi PB</th><th>Komposisi</th></tr></thead><tbody>'+
      rows.map((r,j)=>'<tr class="a fade" style="--i:'+(4+j)+'"><td>'+(pg*PG+j+1)+'</td><td style="text-align:left"><b>'+esc(r.p.name)+'</b>'+(r.p.newNote?'<div class="note-s" style="margin:0">'+esc(r.p.newNote)+'</div>':'')+'</td><td>'+r.p.zona.replace('Zona ','Z')+'</td><td><b>'+rp(r.pbv)+'</b></td><td>'+rp(r.non)+'</td><td>'+rp(r.all)+'</td><td>'+pct(r.sh)+'</td><td><div style="display:flex;height:14px;border-radius:7px;overflow:hidden;background:#eef2f7;width:'+Math.max(6,Math.round(100*r.all/mx))+'%"><i class="grow" style="display:block;width:'+(r.sh||0)+'%;background:#f5a800"></i><i style="display:block;flex:1;background:#2563c9"></i></div></td></tr>').join('')+'</tbody></table>'+
      '<div class="note-s">Kuning = Private Brand (semua kategori, termasuk di luar zonasi), biru = non Private Brand. Sumber: Sales Detail per salesperson Jan–Nov.</div>',i,n)}},'Tindak lanjut');
  // Penutup
  SEC({t:'Penutup',fx:'confetti',h:(i,n)=>'<div class="slide s-cover closing"><div class="blob" style="width:460px;height:460px;left:-120px;top:-160px;background:#5a8ee0"></div><div class="blob b2" style="width:340px;height:340px;right:-80px;bottom:-120px;background:#f5a800"></div><canvas class="confetti" width="1280" height="720" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"></canvas>'+
    '<div class="c-in" style="top:80px"><div'+A(0,'fade')+'><div class="c-badge"><i>PCN</i>Penutup · Tim Private Brand</div></div>'+
    '<div'+A(1,'zoom')+'><div class="close-big" style="margin:22px 0 12px">Terima kasih,<br>tim Private Brand!</div></div>'+
    '<div'+A(2)+'><div class="c-sub">'+(X.ach>=100?'Budget PB sudah terlampaui. Terima kasih atas kerja kerasnya, ayo tutup tahun ini dengan lebih tinggi lagi!':'Kita masih kurang '+rp(X.T.bud-X.T.ty)+' dari budget PB. Desember adalah kesempatan terakhir tahun ini, ayo kejar bersama!')+'</div></div></div>'+
    '<div class="c-stats" style="grid-template-columns:1fr;bottom:80px"><div class="take">'+
    '<div'+A(3,'zoom')+'><b class="'+cls(X.g)+'">'+cnt(X.g,'sg',sg(X.g))+'</b>Growth PB vs 2025</div>'+
    '<div'+A(4,'zoom')+'><b class="'+acls(X.ach)+'">'+cnt(X.ach,'pct',pct(X.ach))+'</b>Pencapaian budget PB</div>'+
    '<div'+A(5,'zoom')+'><b>'+champs.length+' / '+X.people.length+'</b>Rekan yang pernah tembus 100%</div>'+
    '</div></div><div class="s-foot" style="color:#a9b9d3;border:0;bottom:18px"><span></span><span class="pg" style="color:#fff">'+(i+1)+' / '+n+'</span></div></div>'},'Tindak lanjut');
  SLIDES=S;
}

/* ---------- animasi ---------- */
const FMT={rp,pct,sg:v=>sg(v),fu};
function animate(root){if(!ANIM)return;root.querySelectorAll('[data-cnt]').forEach(el=>{const v=parseFloat(el.dataset.cnt);if(!isFinite(v))return;const f=FMT[el.dataset.f]||fu;const t0=performance.now();const step=t=>{const k=Math.min(1,Math.max(0,(t-t0-350)/1300));el.textContent=f(v*(1-Math.pow(1-k,3)));if(k<1&&el.isConnected)requestAnimationFrame(step)};requestAnimationFrame(step)})}
function confetti(root){if(!ANIM)return;if(window.DECK&&DECK.confetti)return DECK.confetti(root)}

/* ---------- tampilan ---------- */
function toggleFull(el,btn){
  const exitFocus=()=>{el.classList.remove('focus');const h=el.querySelector('.focus-hint');if(h)h.remove();if(btn)btn.textContent='Layar penuh';setTimeout(()=>window.dispatchEvent(new Event('resize')),50)};
  if(document.fullscreenElement){document.exitFullscreen().catch(()=>{});return}
  if(el.classList.contains('focus')){exitFocus();return}
  const focus=()=>{el.classList.add('focus');if(btn)btn.textContent='Keluar mode fokus';setTimeout(()=>window.dispatchEvent(new Event('resize')),50)};
  const req=el.requestFullscreen||el.webkitRequestFullscreen;if(!req||document.fullscreenEnabled===false){focus();return}
  try{const r=req.call(el);if(r&&r.catch)r.catch(focus)}catch(e){focus()}el._exitFocus=exitFocus;
}
function shell(){
  const el=$('pb-ppt');
  el.innerHTML='<div class="ppt-bar"><span class="t">Presentasi Private Brand</span>'+
    '<select id="pbp-zona" aria-label="Pilih zonasi"><option value="Toko">Seluruh toko</option>'+['Zona 1','Zona 2','Zona 3','Zona 4','Zona 5'].map(z=>'<option>'+z+'</option>').join('')+'</select>'+
    '<span class="per" id="pbp-per"></span><span class="sp"></span>'+
    '<button type="button" class="pbtn" id="pbp-up" hidden>Unggah paket PB</button><input type="file" id="pbp-file" accept=".gz,.json,application/gzip,application/json" style="display:none"><span class="per" id="pbp-umsg" style="color:#ffd77a;font-weight:600"></span>'+
    '<span class="fsz"><button type="button" class="pbtn" id="pbp-fs-" title="Perkecil teks">A−</button><button type="button" class="pbtn" id="pbp-fs+" title="Perbesar teks">A+</button></span><button type="button" class="pbtn" id="pbp-anim"></button>'+
    '<button type="button" class="pbtn" id="pbp-prev" aria-label="Slide sebelumnya">‹</button><span class="ppt-count" id="pbp-count"></span><button type="button" class="pbtn" id="pbp-next" aria-label="Slide berikutnya">›</button>'+
    '<button type="button" class="pbtn" id="pbp-tedit" hidden title="Ubah judul dan teks langsung di slide">Edit teks</button><button type="button" class="pbtn" id="pbp-edit" hidden>Edit plan</button><button type="button" class="pbtn" id="pbp-full">Layar penuh</button><button type="button" class="pbtn amber" id="pbp-print">Cetak / PDF</button><button type="button" class="pbtn" id="pbp-close">Tutup</button></div>'+
    '<div class="ppt-tedit" id="pbp-tbar" hidden><b>Mode edit teks</b><span>Klik judul atau teks di slide untuk mengubahnya, tekan Enter kalau sudah. Tersimpan otomatis untuk <span id="pbp-tz"></span>.</span><button type="button" class="pbtn" id="pbp-treset">Kembalikan teks asli slide ini</button><span id="pbp-tmsg"></span></div>'+
    '<div class="ppt-main"><nav class="ppt-thumbs" id="pbp-thumbs" aria-label="Daftar slide"></nav><div class="ppt-stage" id="pbp-stage"></div></div>'+
    '<div class="ppt-edit" id="pbp-editbox" hidden><div class="row"><b style="color:#fff">Plan Private Brand · <span id="pbp-ez"></span></b><span>Tulis satu poin per baris. Isian tersimpan otomatis per zonasi.</span></div><textarea id="pbp-text" placeholder="Contoh:&#10;Fokus 3 item PB andalan per zona&#10;Dampingi rekan yang belum pernah tembus 100%"></textarea><div class="row"><button type="button" class="pbtn amber" id="pbp-save">Simpan plan</button><button type="button" class="pbtn" id="pbp-cancel">Tutup editor</button><span id="pbp-emsg"></span></div></div>'+
    '<div class="pprint" id="pbp-print-area"></div>';
  $('pbp-zona').value=SCOPE;
  $('pbp-zona').addEventListener('change',async e=>{if(saveT)await savePlan(SCOPE);if(txtT)await saveTxt(SCOPE);SCOPE=e.target.value;IDX=0;EDIT=false;openEditor();refresh()});
  $('pbp-prev').addEventListener('click',()=>go(IDX-1));$('pbp-next').addEventListener('click',()=>go(IDX+1));
  $('pbp-close').addEventListener('click',close);$('pbp-full').addEventListener('click',()=>toggleFull($('pb-ppt'),$('pbp-full')));$('pbp-print').addEventListener('click',printDeck);
  $('pbp-anim').addEventListener('click',()=>{ANIM=!ANIM;animBtn();draw()});animBtn();
  $('pbp-fs-').addEventListener('click',()=>{FS=Math.max(.8,+(FS-.1).toFixed(2));draw(true)});$('pbp-fs+').addEventListener('click',()=>{FS=Math.min(1.4,+(FS+.1).toFixed(2));draw(true)});
  $('pbp-thumbs').addEventListener('click',e=>{const b=e.target.closest('button[data-i]');if(b)go(+b.dataset.i)});
  ['pbp-edit','pbp-tedit','pbp-up'].forEach(id=>{$(id).hidden=!CAN_WRITE});
  $('pbp-up').addEventListener('click',()=>$('pbp-file').click());$('pbp-file').addEventListener('change',e=>{const f=e.target.files&&e.target.files[0];if(f)upload(f);e.target.value=''});
  $('pbp-tedit').addEventListener('click',async()=>{if(TEDIT&&txtT)await saveTxt(SCOPE);TEDIT=!TEDIT;$('pbp-tedit').classList.toggle('on',TEDIT);$('pbp-tedit').textContent=TEDIT?'Selesai edit teks':'Edit teks';$('pbp-tbar').hidden=!TEDIT;$('pbp-tz').textContent=scName();$('pbp-tmsg').textContent='';draw(true)});
  $('pbp-treset').addEventListener('click',()=>{const m=TXT[SCOPE];if(m&&m[skey(IDX)]){delete m[skey(IDX)];queueTxt(true)}draw(true)});
  $('pbp-edit').addEventListener('click',()=>{EDIT=!EDIT;openEditor()});
  $('pbp-cancel').addEventListener('click',async()=>{if(saveT)await savePlan(SCOPE);EDIT=false;openEditor()});
  $('pbp-save').addEventListener('click',savePlan);
  $('pbp-text').addEventListener('input',()=>{PLAN[SCOPE]=Object.assign({},PLAN[SCOPE]||{},{text:$('pbp-text').value,preview:true});clearTimeout(saveT);$('pbp-emsg').textContent='Menyimpan otomatis…';const sc0=SCOPE;saveT=setTimeout(()=>savePlan(sc0),1200);if(SLIDES[IDX]&&SLIDES[IDX].t==='Plan')draw(true)});
  new ResizeObserver(()=>fit()).observe($('pbp-stage'));
}
function planClick(sl){const pc=sl.querySelector('.plan-col');if(!pc||!CAN_WRITE)return;pc.classList.add('plan-click');pc.title='Klik untuk menulis atau mengubah plan';pc.addEventListener('click',()=>{if(!EDIT){EDIT=true;openEditor()}setTimeout(()=>{const t=$('pbp-text');if(t)t.focus()},50)})}
function skey(i){const t=SLIDES[i].t;let k=0;for(let j=0;j<i;j++)if(SLIDES[j].t===t)k++;return t+(k?'#'+k:'')}
function txtChange(key,ek,v,commit,sl){const m=TXT[SCOPE]||(TXT[SCOPE]={});const x=m[key]||(m[key]={});if(v)x[ek]=v;else delete x[ek];if(!Object.keys(x).length)delete m[key];queueTxt(commit);if(commit&&sl&&sl.isConnected)DECK.fit(sl,FS)}
function queueTxt(now){clearTimeout(txtT);const sc0=SCOPE;$('pbp-tmsg').textContent='Menyimpan otomatis…';txtT=setTimeout(()=>saveTxt(sc0),now?150:1200)}
async function saveTxt(sc){clearTimeout(txtT);txtT=null;const m=TXT[sc]||{},ds='pbtxt:'+sc;
  try{const r=Object.keys(m).length?await sb().from('store_ytd_review').upsert({store_code:STORE,dataset:ds,rows:[{map:m,by:ME,at:new Date().toISOString()}],period:'presentasi PB'},{onConflict:'store_code,dataset'}):await sb().from('store_ytd_review').delete().eq('store_code',STORE).eq('dataset',ds);
    if(r.error)throw r.error;if($('pbp-tmsg'))$('pbp-tmsg').textContent='Tersimpan '+new Date().toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'})+'.'}catch(e){if($('pbp-tmsg'))$('pbp-tmsg').textContent='Gagal menyimpan: '+((e&&e.message)||e)}}
function animBtn(){$('pbp-anim').textContent='Animasi: '+(ANIM?'aktif':'mati')}
function openEditor(){const box=$('pbp-editbox');if(!box)return;box.hidden=!EDIT;$('pbp-edit').textContent=EDIT?'Tutup editor':'Edit plan';
  if(EDIT&&P){$('pbp-ez').textContent=scName();const p=PLAN[SCOPE];$('pbp-text').value=p&&p.text?p.text:'';$('pbp-emsg').textContent='';const pi=SLIDES.findIndex(s=>s.t==='Plan');if(pi>=0)go(pi)}
  else{const p=PLAN[SCOPE];if(p&&p.preview){if(p.saved!=null&&p.saved!=='')PLAN[SCOPE]={text:p.saved,by:p.by,at:p.at,saved:p.saved};else delete PLAN[SCOPE]}if(P)draw(true)}fit()}
async function savePlan(scArg){clearTimeout(saveT);saveT=null;const SC0=typeof scArg==='string'?scArg:SCOPE;if(SC0!==SCOPE)return;
  const t=$('pbp-text').value.trim();$('pbp-emsg').textContent='Menyimpan…';const ds='pbplan:'+SCOPE;
  try{const row={store_code:STORE,dataset:ds,rows:[{text:t,by:ME,at:new Date().toISOString()}],period:'presentasi PB'};
    const r=t?await sb().from('store_ytd_review').upsert(row,{onConflict:'store_code,dataset'}):await sb().from('store_ytd_review').delete().eq('store_code',STORE).eq('dataset',ds);
    if(r.error)throw r.error;if(t)PLAN[SCOPE]={text:t,by:ME,at:row.rows[0].at,saved:t};else delete PLAN[SCOPE];$('pbp-emsg').textContent='Tersimpan otomatis '+new Date().toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'})+'.';draw(true)}
  catch(e){$('pbp-emsg').textContent='Gagal menyimpan: '+((e&&e.message)||e)}}
function draw(quiet){
  const st=$('pbp-stage');if(!st)return;
  if(LOADING){st.innerHTML='<div class="slide"><div class="loading-s">Memuat paket Private Brand…</div></div>';fit();return}
  if(!P){st.innerHTML='<div class="slide"><div class="loading-s">'+esc(MSG||'Paket Private Brand belum tersedia.')+(CAN_WRITE?'<div style="margin-top:18px"><button type="button" class="pbtn amber" id="pbp-up2" style="font-size:18px;padding:10px 22px">Pilih file pb_pack…</button></div><div id="pbp-stmsg" style="margin-top:12px;font-weight:600;color:#8a5a00"></div>':'')+'</div></div>';{const b=$('pbp-up2');if(b)b.addEventListener('click',()=>$('pbp-file').click())}$('pbp-thumbs').innerHTML='';$('pbp-count').textContent='';fit();return}
  $('pbp-per').textContent=periodTxt()+' vs 2025';
  if(!SLIDES.length)return;IDX=Math.max(0,Math.min(IDX,SLIDES.length-1));
  st.innerHTML=SLIDES[IDX].h(IDX,SLIDES.length);const sl=st.querySelector('.slide');
  if(window.DECK){DECK.decorate(sl);DECK.meta(sl,SLIDES[IDX].sec,IDX,SLIDES.length);DECK.ed.apply(sl,(TXT[SCOPE]||{})[skey(IDX)]);planClick(sl);if(TEDIT){const k=skey(IDX);DECK.ed.on(sl,(ek,v,c)=>txtChange(k,ek,v,c,sl))}DECK.fit(sl,FS);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{if(sl.isConnected)DECK.fit(sl,FS)})}
  if(ANIM&&!quiet&&!TEDIT){sl.classList.add('anim','enter');animate(sl);if(SLIDES[IDX].fx==='confetti')setTimeout(()=>confetti(sl),900)}
  $('pbp-count').textContent=(IDX+1)+' / '+SLIDES.length;$('pbp-prev').disabled=IDX===0;$('pbp-next').disabled=IDX===SLIDES.length-1;
  $('pbp-thumbs').innerHTML=SLIDES.map((s,i)=>'<button type="button" data-i="'+i+'" aria-current="'+(i===IDX)+'"><b>'+(i+1)+'. '+s.t+'</b>'+esc(s.sec||'')+'</button>').join('');
  fit();
}
function fit(){const st=$('pbp-stage');if(!st)return;const sl=st.querySelector('.slide');if(!sl)return;const k=Math.min((st.clientWidth-32)/1280,(st.clientHeight-32)/720);sl.style.transform='translate(-50%,-50%) scale('+Math.max(.1,k)+')'}
function go(i){IDX=i;draw()}
function refresh(){build();draw()}
async function open(){
  OPEN=true;document.body.style.overflow='hidden';const el=$('pb-ppt');el.hidden=false;
  el.innerHTML='<div class="ppt-bar"><span class="t">Presentasi Private Brand</span><span class="per">Memuat…</span><span class="sp"></span><button type="button" class="pbtn" id="pbp-close0">Tutup</button></div>';$('pbp-close0').addEventListener('click',close);
  try{await initMeta();shell();LOADING=true;draw();await load();refresh()}catch(e){const p=el.querySelector('.per');if(p)p.textContent='Gagal memuat: '+((e&&e.message)||e)}
}
function close(){if(txtT)saveTxt(SCOPE);OPEN=false;EDIT=false;TEDIT=false;if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});const el=$('pb-ppt');el.classList.remove('focus');el.hidden=true;document.body.style.overflow=''}
async function printDeck(){
  const btn=$('pbp-print');btn.disabled=true;$('pbp-print-area').innerHTML=SLIDES.map((s,i)=>s.h(i,SLIDES.length)).join('');
  if(window.DECK){const pa=$('pbp-print-area');pa.style.cssText='display:block;position:fixed;left:-30000px;top:0';pa.querySelectorAll('.slide').forEach((x,j)=>{DECK.decorate(x);DECK.meta(x,SLIDES[j]&&SLIDES[j].sec,j,SLIDES.length);if(SLIDES[j])DECK.ed.apply(x,(TXT[SCOPE]||{})[skey(j)]);DECK.fit(x,FS)});pa.style.cssText=''}
  document.body.classList.add('printing-ppt');let ps=document.getElementById('pbp-page');if(!ps){ps=document.createElement('style');ps.id='pbp-page';document.head.appendChild(ps)}ps.textContent='@page{size:1280px 720px;margin:0}';
  const done=()=>{document.body.classList.remove('printing-ppt');ps.textContent='';btn.disabled=false;window.removeEventListener('afterprint',done)};window.addEventListener('afterprint',done);setTimeout(()=>{window.print();setTimeout(done,1500)},300);
}
document.addEventListener('keydown',e=>{if(!OPEN||(e.target.closest&&e.target.closest('textarea,input,select,[contenteditable]')))return;
  if(e.key==='ArrowRight'||e.key==='PageDown'||e.key===' '){e.preventDefault();if(IDX<SLIDES.length-1)go(IDX+1)}
  else if(e.key==='ArrowLeft'||e.key==='PageUp'){e.preventDefault();if(IDX>0)go(IDX-1)}
  else if(e.key==='Escape'&&!document.fullscreenElement){const el=$('pb-ppt');if(el.classList.contains('focus')){el._exitFocus?el._exitFocus():el.classList.remove('focus')}else close()}});
const btn=$('open-pb-ppt');if(btn)btn.addEventListener('click',open);
window.PB_PPT={open,close,_setPack:p=>{P=p;refresh()}};
})();
