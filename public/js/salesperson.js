(function(){
'use strict';
const CFG=window.APP_CONFIG||{};
const SB=(window.supabase&&CFG.SUPABASE_URL&&CFG.SUPABASE_PUBLISHABLE_KEY&&!/YOUR-/.test(CFG.SUPABASE_URL))?window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}}):null;
let APR=null; // daftar approver (nama) untuk dropdown PIN
const KEY=(new URLSearchParams(location.search).get('k')||'').trim();
const $=id=>document.getElementById(id);
const isWork=c=>/^[SPM](?:[\/.].*)?$/.test(String(c||''));
// Budget harian (budget bulan / 30) berlaku di semua hari yang punya kode jadwal, termasuk OFF/CT/RO
const isBud=c=>String(c==null?'':c).trim()!=='';
const MON=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const DOW=['Min','Sen','Sel','Rab','Kam','Jum','Sab'];
const nf=new Intl.NumberFormat('id-ID',{maximumFractionDigits:0});
const rp=n=>nf.format(Math.round(n||0));
const fd=iso=>{const d=new Date(iso+'T00:00:00');return DOW[d.getDay()]+', '+d.getDate()+' '+MON[d.getMonth()]};
const fdl=iso=>{const d=new Date(iso+'T00:00:00');return d.getDate()+' '+MON[d.getMonth()]+' '+d.getFullYear()};
const cls=p=>p==null?'na':p>=100?'gd':p>=75?'am':'bd';
// Ikon status: piala = tercapai, tanda seru = kuning (75–99%), api = merah (< 75%)
const ico=p=>{const c=cls(p);return c==='gd'?'🏆':c==='am'?'❗':c==='bd'?'🔥':'';};
const bigHtml=p=>{const i=ico(p);return esc(p==null?'–':pct(p))+(i?'<span class="ic" aria-hidden="true">'+i+'</span>':'');};
const pct=p=>p==null?'–':(Math.round(p*10)/10).toString().replace('.',',')+'%';
const SKEY='sp_code_'+KEY, TKEY='sp_tok_'+KEY;
// CODE = token sesi PIN (dipakai sebagai p_code di semua fungsi link); TYPED = kode salesperson yang diketik
let CODE='',TYPED='',timer=null,RD=null,PSTEP=null,SPMON=null;
const MONF=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const monName=m=>MONF[Number(m.slice(5,7))-1]+' '+m.slice(0,4);
const lsGet=k=>{try{return localStorage.getItem(k)||''}catch(e){return ''}}, lsSet=(k,v)=>{try{if(v)localStorage.setItem(k,v);else localStorage.removeItem(k)}catch(e){}};

function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
function showErr(m){const e=$('err');e.textContent=m;e.hidden=!m}
function showLogin(){clearInterval(timer);{const u=$('under-notif');if(u)u.hidden=true;}$('view').hidden=true;$('login').hidden=false;if(!PSTEP)$('code').focus()}

async function fetchData(code){
  const {data,error}=await SB.rpc('sp_view_data',{p_key:KEY,p_code:code});
  if(error) throw error;
  return data;
}

function render(r){
  RD=r;
  const p=r.p,dates=r.dates||[],sales={};
  (r.sales||[]).forEach(x=>{sales[x.d]=Number(x.s)||0});
  const last=r.last||null;
  const tpe0=p.tpd>0?p.tpd:(p.tpm>0?p.tpm/30:0);
  // budget harian per bulan (otomatis: budget zona ÷ MPP ÷ 30); bulan tanpa data pakai target jadwal
  const OV=r.ov||{}; // budget hari event dari Simulasi budget (admin) menggantikan budget harian biasa
  const tutup=d=>String(d||'').slice(5)==='01-01'; // 1 Januari toko tutup: tidak ada budget walau berkode OFF
  const tpeReg=d=>{ if(tutup(d)) return 0; const v=p.tb&&+p.tb[String(d||'').slice(0,7)]; return v>0?v:tpe0; };
  const tpeAt=d=>!tutup(d)&&OV[d]!=null?+OV[d]:tpeReg(d); // harian pakai budget event; MTD/bulan tetap budget reguler (tpeReg)
  const tpe=tpeAt(last);
  $('v-name').textContent=p.name||'';
  $('v-code').textContent=p.id||'';
  { const oc=$('ots-code'); if(oc) oc.textContent=p.id||''; const ou=$('ots-uid'); if(ou) ou.textContent=p.id||''; const oa=$('ots'); if(oa&&p.id) oa.href='https://dhameproject.github.io/Outstandingpenjualan/?u='+encodeURIComponent(p.id); }
  $('v-zona').textContent=p.zona||'–';
  $('v-cat').textContent=p.cat||'–';
  $('v-brand').textContent=p.brand||'–';

  const BR=String(p.brand||'').trim().toUpperCase(), isPB=BR==='PRIVATE BRAND', CAT=String(p.cat||'').trim().toUpperCase();
  const UP=x=>String(x==null?'':x).trim().toUpperCase();
  const ZC=new Set((r.zcats&&r.zcats.length?r.zcats:[p.cat]).map(UP).filter(Boolean)); // category yang termasuk di zonasi salesperson
  PCTX={isPB,BR,ZC}; let pbFallback=false;
  const sumCats=(o)=>{ let v=0; Object.keys(o||{}).forEach(k=>{ if(ZC.has(UP(k))) v+=Number(o[k])||0; }); return v; };
  const dm=x=>{ // proteksi (qty BCA), penjualan master brand dan total category (zonasi) per hari
    const it=x&&x.it||[]; let mb=0,bca=0;
    it.forEach(e=>{const m=UP(e[1]); if(m==='BCA')bca+=Number(e[4])||0; if(!isPB&&BR&&m===BR)mb+=Number(e[5])||0;});
    if(isPB){ if(x&&x.pbc&&typeof x.pbc==='object') mb=sumCats(x.pbc); else { mb=Number(x&&x.pb)||0; if(mb>0) pbFallback=true; } }
    return {mb,bca,cat:isPB?sumCats(x&&x.cats):0};
  };
  const byD={},apr={};(r.sales||[]).forEach(x=>{byD[x.d]=x});(r.appr||[]).forEach(x=>{apr[x.d]=x});
  const ck=(on,at,by)=>on?'<span class="ok" title="'+esc((by?'Disetujui oleh '+by:'Disetujui')+(at?' · '+fdl(String(at).slice(0,10)):''))+'">✓</span>'+(by?'<div class="by">'+esc(by)+'</div>':''):'<span class="na">–</span>';
  // Penjualan dan budget dihitung di semua hari yang punya kode jadwal (budget harian = budget bulan / 30)
  // Kartu (Daily/MTD/master brand) = bulan berjalan; tabel = bulan yang dipilih (bulan lalu sebagai rekap)
  // Bulan sebelum data penjualan pertama tidak ditampilkan (histori yang sudah dihapus tidak muncul sebagai tab kosong)
  const first=(r.sales||[]).map(x=>x.d).sort()[0], m1=first?first.slice(0,7):'';
  const months=[...new Set(dates.map(d=>d.slice(0,7)))].filter(m=>m>=m1).sort();
  const CM=last?last.slice(0,7):(months[months.length-1]||'');
  if(!SPMON||months.indexOf(SPMON)<0) SPMON=months[months.length-1]||CM;
  const SM=SPMON;
  { const mt=$('t-mon'); if(mt){ mt.hidden=months.length<2; mt.innerHTML=months.map(m=>'<button type="button" data-m="'+m+'" class="'+(m===SM?'on':'')+'" aria-pressed="'+(m===SM)+'">'+esc(monName(m))+'</button>').join(''); } }
  let mB=0,mA=0,mMB=0,mCat=0,tInv=0,tBca=0,monthB=0,tB=0,tA=0,rows='';
  dates.forEach((d,i)=>{
    const mo=d.slice(0,7);
    const c=p.c?p.c[i]:'';
    const w=isWork(c), bd=isBud(c);
    const fut=!last||d>last;
    const b=bd?tpeAt(d):0, br=bd?tpeReg(d):0;
    const x=byD[d]||{},a=sales[d]||0,m=dm(x),inv=Number(x.r)||0;
    if(mo===CM&&!fut){ mA+=a; mMB+=m.mb; mCat+=m.cat; if(bd) mB+=br; }
    if(mo!==SM) return;
    if(bd) monthB+=br;
    if(!fut){ tInv+=inv; tBca+=m.bca; tA+=a; if(bd) tB+=br; }
    const pp=(bd&&b>0&&!fut)?a/b*100:null;
    const today=last&&d===last;
    const ap=apr[d]||{}, autoM=!ap.mod&&ap.tl&&pp!=null&&pp>=AUTO_MOD;
    rows+='<tr class="'+(!w?'off ':'')+(fut?'fut ':'')+(today?'today':'')+'"><td>'+esc(fd(d))+'</td><td class="c"><span class="pill'+(w?' w':'')+'">'+esc(c||'–')+'</span></td><td>'+(bd?rp(b):'–')+'</td><td'+(fut||!a?'':' class="clk" data-d="'+d+'" title="Lihat item"')+'>'+(fut?'':rp(a))+'</td><td class="p '+cls(pp)+'">'+(pp==null?'':pct(pp))+'</td><td>'+(fut?'':inv)+'</td><td>'+(fut?'':m.bca)+'</td><td class="c">'+(fut?'':ck(ap.tl,ap.tl_at,ap.tl_by))+'</td><td class="c">'+(fut?'':(autoM?'<span class="ok" title="Auto Approved: pencapaian harian '+esc(pct(pp))+' (≥ '+AUTO_MOD+'%)">✓</span><div class="by">Auto</div>':ck(ap.mod,ap.mod_at,ap.mod_by)))+'</td></tr>';
  });
  const mp=mB>0?mA/mB*100:null, tp=tB>0?tA/tB*100:null;
  const tLab=(last&&SM<last.slice(0,7))?'REKAP '+esc(monName(SM).toUpperCase()):(last&&SM===last.slice(0,7))?'TOTAL s.d. '+esc(fdl(last)):'TOTAL '+esc(monName(SM));
  rows+='<tr class="tot"><td>'+tLab+'</td><td class="c"></td><td>'+rp(tB)+'</td><td>'+rp(tA)+'</td><td class="'+cls(tp)+'">'+pct(tp)+'</td><td>'+tInv+'</td><td>'+tBca+'</td><td></td><td></td></tr>';
  $('t-body').innerHTML=rows;
  $('t-sub').textContent=monName(SM)+' · Target satu bulan penuh: Rp '+rp(monthB)+' · Master brand: '+(p.brand||'–')+' · Data terakhir: '+(last?fdl(last):'belum ada');

  // Kartu total penjualan master brand vs non master brand
  const nonv=Math.max(0,mA-mMB), sh=v=>mA>0?pct(v/mA*100):'–';
  $('mb-sub').textContent=(last?'1 s.d. '+fdl(last):'Belum ada data')+' · semua hari ber-penjualan dihitung, termasuk OFF/CT/RO · tanpa PPN'+(isPB?' · Private Brand = Master type brand, hanya category zonasi '+(p.zona||''):'')+' · klik kartu untuk melihat item';
  $('mb-l1').textContent=isPB?'Private Brand (category zonasi)':'Master brand '+(p.brand||'');
  $('mb-v1').textContent='Rp '+rp(mMB); $('mb-p1').textContent=sh(mMB)+' dari total';
  $('mb-l2').textContent=isPB?'Non Private Brand':'Non master brand';
  $('mb-v2').textContent='Rp '+rp(nonv); $('mb-p2').textContent=sh(nonv)+' dari total';
  $('mb-v3').textContent='Rp '+rp(mA); $('mb-p3').textContent=mp==null?'':'Pencapaian '+pct(mp)+' dari budget';
  const cmp=$('mb-cmp');
  if(isPB){
    const zl=[...ZC].map(tc).join(', '), pc2=mCat>0?mMB/mCat*100:null, w1=mCat>0?Math.min(100,mMB/mCat*100):0;
    cmp.hidden=false;
    cmp.innerHTML='<h3>Perbandingan Private Brand dengan Category zonasi</h3>'+
      '<div class="note" style="margin:-4px 0 8px">'+esc(p.zona||'–')+': '+esc(zl)+'</div>'+
      '<div class="cmp"><div class="cr"><span>Private Brand (Master type), hanya category zonasi</span><b>Rp '+rp(mMB)+'</b></div>'+
      '<div class="cbar"><i style="width:'+w1+'%"></i></div>'+
      '<div class="cr"><span>Total penjualan category zonasi</span><b>Rp '+rp(mCat)+'</b></div>'+
      '<p class="note" style="margin:6px 0 0">Private Brand = <b>'+(pc2==null?'–':pct(pc2))+'</b> dari penjualan category zonasi.</p>'+
      (pbFallback?'<p class="note" style="margin:6px 0 0;color:#a86a00">Sebagian data lama belum memuat rincian Private Brand per category, jadi hari itu dihitung dari semua category. Minta Team Leader upload ulang file penjualan.</p>':'')+'</div>';
  } else { cmp.hidden=true; cmp.innerHTML=''; }

  // Daily
  const li=last?dates.indexOf(last):-1;
  const lw=li>=0&&isBud(p.c[li]);
  const da=last?(sales[last]||0):0;
  const dp=(lw&&tpe>0)?da/tpe*100:null;
  $('s-dd').textContent=last?fd(last):'Belum ada data';
  $('s-dp').innerHTML=bigHtml(dp);
  $('s-dp').className='big clk '+cls(dp);
  $('s-db').style.width=Math.min(100,Math.max(0,dp||0))+'%';
  $('s-db').className=cls(dp);
  $('s-dn').textContent=last?(lw?('Actual Rp '+rp(da)+' dari budget Rp '+rp(tpe)):'Hari non-shift (OFF/CT/RO dll), tidak ada budget · penjualan Rp '+rp(da)+' tetap dihitung di MTD'):'';
  // MTD
  $('s-md').textContent=last?('1 s.d. '+fdl(last)):'Belum ada data';
  $('s-mp').innerHTML=bigHtml(mp);
  $('s-mp').className='big clk '+cls(mp);
  $('s-mb').style.width=Math.min(100,Math.max(0,mp||0))+'%';
  $('s-mb').className=cls(mp);
  $('s-mn').textContent='Actual Rp '+rp(mA)+' dari budget Rp '+rp(mB);
  // Selisih actual vs budget (Daily dan MTD): merah jika kurang, hijau jika sudah tercapai
  const gapBox=(id,act,bud,lab)=>{ const g=$(id), gp=act-bud;
    if(!(bud>0)){ g.hidden=true; return; }
    g.hidden=false; g.className='gap '+(gp<0?'neg':'pos');
    g.innerHTML=gp<0?'<small>Kurang dari budget '+lab+'</small>🔥 −Rp '+rp(-gp):'<small>Sudah achieve, lebih dari budget '+lab+'</small>🏆 +Rp '+rp(gp); };
  gapBox('s-dg', da, (last&&lw)?tpe:0, 'Daily');
  gapBox('s-mg', mA, mB, 'MTD');
  underNotif(mp, mA, mB);

  const st=t=>{if(!t)return '–';const d=new Date(t);return isNaN(d)?'–':d.getDate()+' '+MON[d.getMonth()]+' '+d.getFullYear()+', '+String(d.getHours()).padStart(2,'0')+'.'+String(d.getMinutes()).padStart(2,'0')};
  $('stamp').textContent='Jadwal diunggah: '+st(r.sched_at)+' · Data penjualan diunggah: '+st(r.data_at)+' · Dimuat: '+st(new Date().toISOString());
  $('login').hidden=true;$('view').hidden=false;
  renderApprover();
  pbtRender(r,byD,last,CM);
  try{window.dispatchEvent(new CustomEvent('sp:render',{detail:{key:KEY,code:CODE,id:p.id,name:p.name}}))}catch(e){}
}


let PCTX={isPB:false,BR:'',ZC:new Set()};
// Notifikasi mengambang MTD: <60% merah (Zona Underperform), 60–74% kuning, 75–99% hijau muda (motivasi menuju 100%).
// Tampil di dalam kartu Achievement MTD; tidak bisa ditutup; berganti/hilang sendiri mengikuti MTD (>=100% tidak tampil).
function underNotif(mp, act, bud){
  let el=$('under-notif');
  if(mp!=null&&isFinite(mp)&&mp>=100) confettiMTD(el&&el.closest('.stat'));
  if(mp==null||!isFinite(mp)||mp>=100){ if(el) el.hidden=true; return; }
  if(!el) return;
  const pct=(Math.round(mp*10)/10).toString().replace('.',','), kurang=Math.max(0,(bud||0)-(act||0)), rp=v=>'Rp '+Math.round(v).toLocaleString('id-ID');
  let lv, ic, t, sub;
  if(mp<60){ lv='red'; ic='⚠️'; t='Carefully!'; sub='Zona Underperform'; }
  else if(mp<75){ lv='yel'; ic='⚡'; t='Waspada'; sub='MTD masih di bawah 75%'; }
  else { lv='grn'; ic='💪'; t='Sedikit lagi 100%!'; sub=kurang>0?'Kurang '+rp(kurang)+' lagi':'Terus semangat'; }
  el.className='under-notif un-'+lv;
  el.title=(lv==='red'?'Carefully, anda masuk Zona Underperform':t+' '+sub)+' (Achievement MTD '+pct+'%)';
  el.innerHTML='<span class="un-ic" aria-hidden="true">'+ic+'</span><span class="un-tx"><b>'+t+'</b><small>'+sub+'</small></span>';
  el.hidden=false;
}
// Konfeti di kartu Achievement MTD saat MTD >= 100% (sekali per pembukaan halaman, tanpa pustaka luar)
let CONF_DONE=false;
function confettiMTD(card){
  if(!card||CONF_DONE) return;
  if(!card.clientWidth||card.closest('[hidden]')){ setTimeout(()=>confettiMTD(card),250); return; } // tunggu kartu tampil
  CONF_DONE=true;
  try{ if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches) return; }catch(e){}
  const cv=document.createElement('canvas'); cv.className='conf-cv'; cv.setAttribute('aria-hidden','true'); card.appendChild(cv);
  const dpr=Math.min(2,window.devicePixelRatio||1), W=card.clientWidth, H=card.clientHeight; cv.width=W*dpr; cv.height=H*dpr;
  const g=cv.getContext('2d'); g.scale(dpr,dpr);
  const C=['#f5a800','#0e6b49','#1d4ea0','#b4271c','#e879f9','#34d399','#fbbf24'];
  const P=[...Array(110)].map((_,i)=>({x:W*(0.15+Math.random()*0.7),y:H*0.35,vx:(Math.random()-0.5)*7,vy:-(4+Math.random()*7),r:3+Math.random()*4,c:C[i%C.length],a:Math.random()*6,va:(Math.random()-0.5)*0.4,sq:Math.random()<0.5}));
  const t0=performance.now();
  (function f(t){ const el=t-t0; g.clearRect(0,0,W,H);
    P.forEach(p=>{ p.vy+=0.18; p.vx*=0.99; p.x+=p.vx; p.y+=p.vy; p.a+=p.va; g.save(); g.globalAlpha=Math.max(0,1-el/3200); g.translate(p.x,p.y); g.rotate(p.a); g.fillStyle=p.c;
      if(p.sq) g.fillRect(-p.r,-p.r/2,p.r*2,p.r); else { g.beginPath(); g.arc(0,0,p.r/1.4,0,6.28); g.fill(); } g.restore(); });
    if(el<3300) requestAnimationFrame(f); else cv.remove(); })(t0);
}
function inMB(e){ const U=x=>String(x==null?'':x).trim().toUpperCase(); return PCTX.isPB?(e[6]===1&&PCTX.ZC.has(U(e[0]))):(PCTX.BR&&U(e[1])===PCTX.BR); }
function itemsFor(dts,kind){
  const set=new Set(dts),m={};
  (RD.sales||[]).forEach(x=>{ if(!set.has(x.d)) return; (x.it||[]).forEach(e=>{ if(kind==='mb'&&!inMB(e)) return; if(kind==='non'&&inMB(e)) return; const k=e[2]||e[3];const t=m[k]||(m[k]=[e[0],e[1],e[2],e[3],0,0]);t[4]+=Number(e[4])||0;t[5]+=Number(e[5])||0}); });
  return Object.values(m).sort((a,b)=>b[5]-a[5]);
}
const tc=s=>String(s||'').toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());
function msTypes(dts){ const m={}; (MVD||[]).forEach(x=>{ if(dts.indexOf(x.d)<0) return; (x.l||[]).forEach(l=>{ const k=String(l[0]).replace(/^0+/,''), t=String(l[5]||'').trim(); if(!t) return; const a=m[k]||(m[k]=[]); if(a.indexOf(t)<0) a.push(t); }); }); return m; }
function openPop(title,per,dts,kind){
  const MT=msTypes(dts), it=itemsFor(dts,kind),tq=it.reduce((s,e)=>s+e[4],0),ts=it.reduce((s,e)=>s+e[5],0);
  $('pop-t').textContent=title;$('pop-per').textContent=per+' · penjualan tanpa PPN';
  const old=kind==='mb'&&PCTX.isPB&&!it.length&&(RD.sales||[]).some(x=>dts.includes(x.d)&&(Number(x.pb)||0)>0&&!x.pbc);
  $('pop-body').innerHTML=old?'<p class="note" style="padding:16px">Data penjualan yang tersimpan belum memuat penanda Master type brand per item, jadi detail Private Brand belum bisa ditampilkan. Minta Team Leader upload ulang file penjualan (semua hari bulan ini) di dashboard, lalu detail ini akan terisi.</p>':it.length?'<table><thead><tr><th class="l">Category</th><th class="l">No Item</th><th class="l">Description</th><th class="l">Type MS</th><th>Qty</th><th>Value (Rp)</th></tr></thead><tbody>'+it.map(e=>'<tr><td class="l">'+esc(tc(e[0]))+'</td><td class="l">'+esc(e[2])+'</td><td class="w">'+esc(e[3])+'</td><td class="l">'+esc((MT[String(e[2]).replace(/^0+/,'')]||['–']).join(', '))+'</td><td>'+rp(e[4])+'</td><td>'+rp(e[5])+'</td></tr>').join('')+'<tr class="tot"><td class="l" colspan="4">TOTAL ('+it.length+' item)</td><td>'+rp(tq)+'</td><td>'+rp(ts)+'</td></tr></tbody></table>':'<p class="note" style="padding:16px">Belum ada rincian item untuk periode ini.</p>';
  $('pop').hidden=false;$('pop-body').scrollTop=0;$('pop-x').focus();
}
function allDates(upTo){ const m=String(upTo).slice(0,7); return (RD.dates||[]).filter(d=>d<=upTo&&d.slice(0,7)===m); }
function closePop(){$('pop').hidden=true}
async function load(code,fromForm){
  const btn=$('go');
  if(fromForm){btn.disabled=true;btn.textContent='Memuat...';showErr('')}
  try{
    const r=await fetchData(code);
    if(r&&r.err==='pin'){ CODE=''; lsSet(TKEY,''); clearInterval(timer); const c=TYPED||lsGet(SKEY); if(c){ $('code').value=c; await pinStart(c,'Sesi berakhir. Masukkan PIN Anda lagi.'); } else { showLogin(); } return; }
    if(!r||r.ok!==true){
      if(fromForm||$('login').hidden) {showLogin();showErr(r&&r.err==='key'?'Link tidak valid atau sudah dicabut. Minta link terbaru ke Team Leader.':'Terjadi kesalahan, coba lagi.')}
      return;
    }
    if(!r.found){
      try{sessionStorage.removeItem(SKEY)}catch(e){}
      showLogin();showErr('Kode tidak ditemukan di jadwal bulan ini. Periksa kembali kode Anda.');
      return;
    }
    CODE=code; lsSet(TKEY,code);
    render(r);
    mvLoad(fromForm);
    promoLoad();
    clearInterval(timer);
    timer=setInterval(()=>{if(!document.hidden)load(CODE,false)},120000);
  }catch(e){
    try{console.error('sp',e)}catch(_){}
    if(fromForm||$('view').hidden){showLogin();showErr('Gagal terhubung. Periksa internet Anda lalu coba lagi.')}
  }finally{
    btn.disabled=false;btn.textContent=PSTEP?(PSTEP.mode==='create'?'Simpan PIN & masuk':'Masuk'):'Lanjut';
  }
}


// ---- Validasi TL/MOD: TL/MOD memilih nama dan memasukkan PIN di HP salesperson ----
async function initApprover(){
  if(!SB||APR) return;
  try{ const {data}=await SB.rpc('sp_approvers',{p_key:KEY}); if(data&&data.ok){ APR={tl:data.tl||[],mod:data.mod||[]}; renderApprover(); } }catch(e){}
}
const AUTO_MOD=100; // MOD otomatis disetujui bila pencapaian harian >= 100%
function dayPct(d){ if(!RD||!RD.p||String(d).slice(5)==='01-01') return null; const p=RD.p, i=(RD.dates||[]).indexOf(d); if(i<0) return null; if(!isBud(p.c?p.c[i]:'')) return null; const t0=p.tpd>0?p.tpd:(p.tpm>0?p.tpm/30:0), tv=p.tb&&+p.tb[String(d).slice(0,7)], t=tv>0?tv:t0; if(!(t>0)) return null; const x=(RD.sales||[]).find(y=>y.d===d); return (x?Number(x.s)||0:0)/t*100; }
function todayWIB(){ return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()); }
function apDay(){ return (RD&&RD.today)||todayWIB(); } // hari H
// Target Private Brand: hanya sales PB / exclusive yang ikut target (server mengirim pbt hanya untuk mereka)
function pbtRender(r,byD,last,CM){
  const card=$('pbt-card'); if(!card) return;
  const t=r.pbt&&r.pbt[CM]; card.hidden=!t; if(!t) return;
  const cats=new Set((t.cats||[]).map(x=>String(x).toUpperCase())); let a=0;
  Object.keys(byD).forEach(d=>{ if(d.slice(0,7)!==CM||(last&&d>last)) return; const o=byD[d].pbc||{}; Object.keys(o).forEach(k=>{ if(cats.has(String(k).toUpperCase())) a+=+o[k]||0; }); });
  const tg=+t.target||0, p=tg>0?a/tg*100:null, rate=+t.rate||0;
  $('pbt-sub').textContent=monName(CM)+' · kategori '+[...cats].map(c=>c.toLowerCase()).join(', ')+' · data s.d. '+(last?fdl(last):'–');
  $('pbt-t').textContent='Rp '+rp(tg); $('pbt-tn').textContent='÷ '+(t.days||0)+' hari kerja = Rp '+rp(t.pd)+' per hari';
  $('pbt-a').textContent='Rp '+rp(a); $('pbt-p').textContent=p==null?'–':pct(p);
  if(p!=null&&p>100){ $('pbt-i').textContent='Rp '+rp(a*rate); $('pbt-in').textContent='pencapaian × '+String(rate*100).replace('.',',')+'%'; }
  else { $('pbt-i').textContent='Rp 0'; $('pbt-in').textContent=tg>a?'kurang Rp '+rp(tg-a)+' lagi ke 100% · insentif berlaku di atas 100%':'insentif berlaku di atas 100%'; }
}
window.__pbtRender=pbtRender; window.__spRender=render; // untuk tes otomatis
function renderApprover(){
  const card=$('ap-card'); if(!card) return;
  if(!APR||!RD||!RD.p){ card.hidden=true; return; }
  const d=apDay(), ap=(RD.appr||[]).find(x=>x.d===d)||{};
  const ts=t=>{if(!t)return '';const x=new Date(t);return isNaN(x)?'':' · '+x.getDate()+' '+MON[x.getMonth()]+', '+String(x.getHours()).padStart(2,'0')+'.'+String(x.getMinutes()).padStart(2,'0')};
  $('ap-who').textContent='Hari H: '+fd(d)+'. Team Leader / Manager: tekan tombol, pilih nama Anda, lalu masukkan PIN Anda sendiri di HP ini.';
  const dp=dayPct(d), auto=!ap.mod&&ap.tl&&dp!=null&&dp>=AUTO_MOD, pend=!ap.mod&&!ap.tl&&dp!=null&&dp>=AUTO_MOD;
  const col=(k)=>{ const ok=!!ap[k]||(k==='mod'&&auto), lock=(k==='tl'&&ap.mod), has=(APR[k]||[]).length>0;
    if(k==='mod'&&auto) return '<div class="apok"><small>Approval MOD</small><b>✓ Auto Approved</b><span class="note">Pencapaian harian '+esc(pct(dp))+' (≥ '+AUTO_MOD+'%), tidak perlu PIN.</span></div>';
    const st=ok?'✓ Disetujui oleh '+esc(ap[k+'_by']||'?')+esc(ts(ap[k+'_at'])):(k==='mod'&&!ap.tl?'Menunggu Approval TL':'Belum');
    const hint=(k==='mod'&&pend)?'<span class="note">Pencapaian harian '+esc(pct(dp))+' (≥ '+AUTO_MOD+'%): otomatis disetujui setelah TL approve.</span>':'';
    let btn;
    if(ok) btn=lock?'':'<button class="btn ghost" data-ap="0" data-k="'+k+'">Batalkan Approval '+k.toUpperCase()+'</button>';
    else if(!has) btn='<button class="btn" disabled>Belum ada PIN '+k.toUpperCase()+'</button>';
    else if(k==='mod'&&!ap.tl) btn='<button class="btn" disabled>Approve MOD (menunggu TL)</button>';
    else btn='<button class="btn" data-ap="1" data-k="'+k+'">Approve '+k.toUpperCase()+'</button>';
    return '<div class="'+(ok?'apok':'apno')+'"><small>Approval '+(k==='tl'?'TL':'MOD')+'</small><b>'+st+'</b>'+hint+btn+'</div>'; };
  $('ap-grid').innerHTML=col('tl')+col('mod');
  { // berapa kali validasi (TL/MOD) tidak lengkap, hari berjalan tidak dihitung
    const have=new Set((RD.sales||[]).map(y=>y.d)), miss=[];
    (RD.dates||[]).forEach((x,i)=>{ if(x>=d||!have.has(x)||!isWork(RD.p.c?RD.p.c[i]:'')) return; const a=(RD.appr||[]).find(y=>y.d===x)||{}, pc=dayPct(x), t=!!a.tl, m=!!a.mod||(t&&pc!=null&&pc>=AUTO_MOD); if(!t||!m) miss.push(x); });
    const sdt=x=>(+x.slice(8))+' '+MON[+x.slice(5,7)-1];
    $('ap-miss').innerHTML=miss.length?'<div style="border:1.5px solid #e8b4af;background:#fdeae8;color:#b4271c;border-radius:10px;padding:10px 12px"><b>Validasi tidak lengkap: '+miss.length+' kali bulan ini</b><div class="note" style="margin-top:4px;color:#7a2b25">'+miss.map(sdt).join(', ')+'</div></div>'
      :'<div style="border:1.5px solid #b7dcc9;background:#e4f4ec;color:#0e6b49;border-radius:10px;padding:10px 12px"><b>✓ Validasi selalu lengkap bulan ini</b></div>';
  }
  card.hidden=false;
}
function apErr(r){ const m={nopin:'PIN akun ini belum diatur. Minta admin mengatur PIN.',locked:'Terlalu banyak salah. Akun ini terkunci, coba lagi dalam '+(r.wait||5)+' menit.',bad:'PIN salah. Sisa percobaan: '+r.left+'.',role_tl:'Nama ini bukan Team Leader.',role_mod:'Nama ini bukan Manager (MOD).',need_tl:'Approval TL harus dilakukan lebih dulu.',mod_first:'Batalkan Approval MOD lebih dulu.',not_owner:'Approval hanya bisa dibatalkan oleh orang yang menyetujuinya.',format:'PIN harus 6 digit angka.',code:'Kode salesperson tidak dikenali.',key:'Link tidak valid.',nouser:'Nama tidak ditemukan.'}; return m[r.err]||'Gagal ('+(r.err||'error')+').'; }
function apPin(on,k){
  const d=apDay(); if(!APR) return;
  const list=APR[k]||[];
  let o=$('pin-ov'); if(!o){ o=document.createElement('div'); o.id='pin-ov'; o.className='pinov'; o.addEventListener('click',e=>{ if(e.target===o||(e.target.closest&&e.target.closest('[data-pinx]'))) o.hidden=true; }); document.body.appendChild(o); }
  o.innerHTML='<div class="pinbox" role="dialog" aria-modal="true"><h3>'+(on?'Approve ':'Batalkan ')+k.toUpperCase()+'</h3><p class="note">'+esc(RD.p.name||RD.p.id)+' · '+esc(fd(d))+'</p><label class="note">Nama '+(k==='tl'?'Team Leader':'Manager')+'</label><select id="pin-who">'+list.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('')+'</select><input id="pin-in" type="text" inputmode="numeric" maxlength="6" autocomplete="off" spellcheck="false" data-lpignore="true" name="pin-'+Math.random().toString(36).slice(2,7)+'" placeholder="PIN 6 digit"><div class="pinerr" id="pin-err"></div><div class="pinbt"><button class="btn ghost" data-pinx type="button">Batal</button><button class="btn" id="pin-ok" type="button">Konfirmasi</button></div></div>';
  o.hidden=false; const inp=$('pin-in'); inp.addEventListener('input',()=>{ inp.value=inp.value.replace(/\D/g,'').slice(0,6); }); $('pin-who').focus();
  const go=async()=>{ const v=inp.value.trim(); if(!/^\d{6}$/.test(v)){ $('pin-err').textContent='Masukkan PIN 6 digit.'; return; }
    $('pin-ok').disabled=true; const {data,error}=await SB.rpc('sp_approve_anon',{p_key:KEY,p_code:CODE,p_kind:k,p_approver:$('pin-who').value,p_pin:v,p_on:on}); $('pin-ok').disabled=false;
    if(error||!data){ $('pin-err').textContent='Gagal menghubungi server. Coba lagi.'; return; }
    if(!data.ok){ $('pin-err').textContent=apErr(data); inp.value=''; inp.focus(); return; }
    const r=data.row, i=(RD.appr||[]).findIndex(x=>x.d===r.d); RD.appr=RD.appr||[]; if(i>=0) RD.appr[i]=r; else RD.appr.push(r);
    o.hidden=true; render(RD); $('ap-msg').textContent=(on?'Approval ':'Pembatalan approval ')+k.toUpperCase()+' tersimpan.'; };
  $('pin-ok').onclick=go; inp.onkeydown=e=>{ if(e.key==='Enter') go(); };
}

// ---- Task Order Movement: item yang dijual vs Stock Movement gudang ----
let MVD=null, MVSEL='', MVF='all', mvAt=0, mvBusy=false;
const mvq=v=>nf.format(Math.round((Number(v)||0)*100)/100);
// ===== Materi promo (diunggah admin, sama untuk semua salesperson) =====
let PROK='';
async function promoLoad(){
  let rows=[]; try{ const {data}=await SB.rpc('sp_promo_list',{p_key:KEY,p_code:CODE}); if(data&&data.ok) rows=data.rows||[]; }catch(e){ return; }
  const k=JSON.stringify(rows); if(k===PROK) return; PROK=k;
  const card=$('pro-card'); if(!card) return; card.hidden=!rows.length; if(!rows.length) return;
  const base=String(CFG.SUPABASE_URL||'').replace(/\/$/,'')+'/storage/v1/object/public/promo/';
  const fdt=d=>{ try{ return new Date(d+'T00:00:00').toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'}); }catch(e){ return d; } };
  $('pro-g').innerHTML=rows.map(r=>{ const u=base+String(r.path).split('/').map(encodeURIComponent).join('/'), img=/^image\//.test(r.mime);
    const inner='<span class="th">'+(img?'<img src="'+esc(u)+'" alt="" loading="lazy">':'<b>PDF</b>')+'</span><span class="bd"><strong>'+esc(r.title)+'</strong><span>'+(r.until?'Berlaku s.d. '+esc(fdt(r.until)):'Promo berjalan')+'</span></span>';
    return img?'<button type="button" class="pro-i" data-img="'+esc(u)+'" data-t="'+esc(r.title)+'">'+inner+'</button>':'<a class="pro-i" href="'+esc(u)+'" target="_blank" rel="noopener">'+inner+'</a>'; }).join('');
}
document.addEventListener('click',e=>{ const t=e.target; if(!t||!t.closest) return;
  const b=t.closest('.pro-i[data-img]'); if(b){ $('pro-ov-i').src=b.dataset.img; $('pro-ov-a').href=b.dataset.img; $('pro-ov-t').textContent=b.dataset.t||''; $('pro-ov').hidden=false; return; }
  if(t.closest('#pro-ov-x')||t.id==='pro-ov'){ $('pro-ov').hidden=true; $('pro-ov-i').removeAttribute('src'); }
});
async function mvLoad(force){
  if(!SB||!CODE||mvBusy) return; if(!force&&Date.now()-mvAt<600000) return;
  mvBusy=true; mvAt=Date.now();
  try{ const {data}=await SB.rpc('sp_mv_view',{p_key:KEY,p_code:CODE}); if(data&&data.ok){ MVD=data.days||[]; } }catch(e){}
  mvBusy=false; mvRender();
}
// ---- Suggest Location (dari Nota Penjualan): W*/OV* = Gudang, C*/D* + angka = Area Selling, kosong = Tidak input Lokasi, lainnya apa adanya ----
const locKind=t=>{ t=String(t==null?'':t).trim(); return !t?'nil':/^(w\d|ov)/i.test(t)?'wh':/^[cd]\d/i.test(t)?'sel':'oth'; };
const locTyp=t=>/^(bawa langsung|cash&carry via pickup & delivery|cash&carry via gudang store)$/i.test(String(t||'').replace(/\s+/g,' ').trim());
function locChips(l,hasLoc){
  if(!hasLoc||!locTyp(l[5])) return '';
  const ls=(Array.isArray(l[9])&&l[9].length)?l[9]:[['',Number(l[10]||l[4])]], multi=ls.length>1;
  return '<div class="chips">'+ls.map(x=>{ const t=String(x[0]||'').trim(), k=locKind(t), lab=k==='nil'?'Tidak input Lokasi':k==='wh'?'Gudang':k==='sel'?'Area Selling':t;
    return '<span class="chip '+k+'"><b>'+esc(lab)+'</b>'+((k==='wh'||k==='sel')?'<span>'+esc(t.toUpperCase())+'</span>':'')+(multi?'<span>· '+mvq(x[1])+' qty</span>':'')+'</span>'; }).join('')+'</div>';
}
function mvRender(){
  const card=$('mv-card'); if(!card) return;
  if(!MVD||!MVD.length){ card.hidden=true; return; }
  const today=apDay(); const ds=MVD.map(x=>x.d);
  if(!MVSEL||!ds.includes(MVSEL)) MVSEL=ds.includes(today)?today:ds[ds.length-1];
  const day=MVD.find(x=>x.d===MVSEL)||MVD[0], L=day.l||[];
  const hasLoc=L.some(l=>Array.isArray(l[9])&&l[9].length);
  const tasks=L.filter(l=>l[6]), done=tasks.filter(l=>(Number(l[8])||0)>=Number(l[4])), belum=tasks.length-done.length, auto=L.length-tasks.length;
  const flt={all:()=>true,belum:l=>l[6]&&(Number(l[8])||0)<Number(l[4]),done:l=>l[6]&&(Number(l[8])||0)>=Number(l[4]),auto:l=>!l[6]};
  const f=flt[MVF]?MVF:'all', cnt=k=>L.filter(flt[k]).length;
  const bar=!tasks.length?'<div class="mvbar ok">✓ Tidak ada task order movement<small>Semua item Anda tidak memerlukan movement.</small></div>'
    :belum===0?'<div class="mvbar ok">✓ Done · semua task order sudah di-movement<small>'+done.length+' dari '+tasks.length+' task order</small></div>'
    :'<div class="mvbar no">✕ Belum selesai · '+belum+' task order belum di-movement<small>'+done.length+' dari '+tasks.length+' sudah di-movement'+(day.moves_n?'':' · report Stock Movement tanggal ini belum diupload')+'</small></div>';
  const rows=L.slice().sort((a,b)=>{ const ra=a[6]?((Number(a[8])||0)<Number(a[4])?0:1):2, rb=b[6]?((Number(b[8])||0)<Number(b[4])?0:1):2; return ra-rb||String(a[1]).localeCompare(String(b[1])); }).filter(flt[f]).map(l=>{
    const q=Number(l[4]), a=Number(l[8])||0; let cl,st;
    if(!l[6]){ if(l[7]){ cl='ok'; st=(Array.isArray(l[9])&&l[9].some(x=>locKind(x[0])==='wh')?'✓ Auto (Gudang)':'✓ Auto'); } else { cl='wr'; st='? Type belum diketahui'; } }
    else if(a>=q){ cl='ok'; st='✓ Done'; } else { cl='no'; st=(a>0?'✕ Sebagian':'✕ Belum'); }
    return '<div class="mvrow '+cl+'"><div><b>'+esc(l[1])+'</b><small>'+esc(l[0])+' · '+esc(l[2]||'Tanpa No Nota')+'</small><small>'+esc(l[5])+'</small>'+locChips(l,hasLoc)+'</div><div class="q">'+mvq(q)+' qty<small>'+(l[6]?'Tersedia di X333: '+mvq(Math.min(a,q))+' / '+mvq(q)+' · ':'')+st+'</small></div></div>'; }).join('')||'<p class="note">Tidak ada item pada filter ini.</p>';
  const tabs=[['all','Semua'],['belum','Belum'],['done','Sudah'],['auto','Auto']];
  $('mv-inner').innerHTML='<div class="mvhd"><label class="note">Tanggal <select id="mv-d">'+MVD.slice().reverse().map(x=>'<option value="'+x.d+'"'+(x.d===MVSEL?' selected':'')+'>'+esc(fd(x.d))+(x.d===today?' (hari ini)':'')+'</option>').join('')+'</select></label></div>'+bar+
    '<div class="mvsum"><div><small>Item terjual</small><b>'+L.length+'</b></div><div><small>Task order</small><b>'+tasks.length+'</b></div><div><small>Sudah movement</small><b>'+done.length+'</b></div><div><small>Belum movement</small><b>'+belum+'</b></div></div>'+
    '<div class="mvt">'+tabs.map(t=>'<button type="button" data-mvt="'+t[0]+'"'+(f===t[0]?' class="on"':'')+'>'+t[1]+' <i>'+cnt(t[0])+'</i></button>').join('')+'</div>'+rows;
  card.hidden=false;
}
// ---- PIN 4 angka link salesperson ----
function pinReset(){ PSTEP=null; $('pin-step').hidden=true; $('pin1').value=''; $('pin2').value=''; $('go').textContent='Lanjut'; }
// Tombol WhatsApp ke admin untuk permintaan reset PIN
function waAdminBtn(){ const C=window.APP_CONFIG||{}; if(!C.ADMIN_WA||!PSTEP) return '';
  const t=new Date().toLocaleString('id-ID',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  const msg='Permintaan reset PIN link pencapaian\nNama: '+(PSTEP.name||'-')+'\nKode: '+PSTEP.id+'\nWaktu: '+t+'\n\nSetujui di dashboard: '+(C.DASHBOARD_URL||'')+'#reset-pin';
  return '<a class="wa-btn" href="https://wa.me/'+C.ADMIN_WA+'?text='+encodeURIComponent(msg)+'" target="_blank" rel="noopener">💬 Kirim ke admin via WhatsApp</a>'; }
async function pinStart(code,msg){
  showErr(''); const {data,error}=await SB.rpc('sp_pin_state',{p_key:KEY,p_code:code});
  if(error||!data){ showLogin(); showErr('Gagal terhubung. Periksa internet Anda lalu coba lagi.'); return; }
  if(!data.ok){ showLogin(); showErr(data.err==='key'?'Link tidak valid atau sudah dicabut. Minta link terbaru ke Team Leader.':'Terjadi kesalahan, coba lagi.'); return; }
  if(!data.found){ pinReset(); showLogin(); showErr('Kode tidak ditemukan di jadwal bulan ini. Periksa kembali kode Anda.'); return; }
  TYPED=code; lsSet(SKEY,code);
  PSTEP={mode:data.has_pin?'login':'create', code, name:data.name||'', id:data.id||code};
  const nm=esc(data.name||'');
  $('pin-hd').innerHTML=data.has_pin?'<b>'+nm+'</b>Masukkan PIN 4 angka Anda.':'<b>Halo, '+nm+'</b>Ini pertama kali Anda membuka link. Buat PIN 4 angka yang mudah Anda ingat. PIN ini dipakai setiap membuka link dan jangan dibagikan ke orang lain.';
  $('pin1-l').textContent=data.has_pin?'PIN':'PIN baru (4 angka)'; $('pin2-w').hidden=data.has_pin;
  $('pin-tip').innerHTML=!data.has_pin?'Hindari PIN yang mudah ditebak seperti 1234 atau 0000.'
    : data.reset_pending?'⏳ Permintaan reset PIN Anda sudah dikirim dan <b>menunggu persetujuan admin</b>. Setelah disetujui, buka link ini lagi untuk membuat PIN baru.'+waAdminBtn()
    : 'Lupa PIN? <button type="button" class="linkbtn" data-pinreq>Minta reset PIN ke admin</button>';
  $('pin-step').hidden=false; $('pin1').value=''; $('pin2').value=''; $('go').textContent=data.has_pin?'Masuk':'Simpan PIN & masuk';
  showLogin(); if(msg) showErr(msg); if(data.wait) showErr('Terlalu banyak salah PIN. Coba lagi dalam '+data.wait+' menit.');
  $('pin1').focus();
}
async function pinSubmit(){
  const p1=$('pin1').value.trim(), p2=$('pin2').value.trim();
  if(!/^\d{4}$/.test(p1)){ showErr('PIN harus 4 angka.'); return; }
  if(PSTEP.mode==='create'){
    if(p1!==p2){ showErr('PIN dan ulangannya tidak sama.'); return; }
    if(/^(\d)\1{3}$/.test(p1)||['1234','4321','0123','9876'].includes(p1)){ showErr('PIN terlalu mudah ditebak. Pilih kombinasi lain.'); return; }
  }
  const btn=$('go'); btn.disabled=true; btn.textContent='Memproses...'; showErr('');
  try{
    const fn=PSTEP.mode==='create'?'sp_pin_create':'sp_pin_login';
    const {data,error}=await SB.rpc(fn,{p_key:KEY,p_code:PSTEP.code,p_pin:p1});
    if(error||!data){ showErr('Gagal terhubung. Periksa internet Anda lalu coba lagi.'); return; }
    if(!data.ok){
      const m={bad:'PIN salah. Sisa '+(data.left||0)+' kali percobaan sebelum terkunci.',locked:'Terlalu banyak salah PIN. Coba lagi dalam '+(data.wait||15)+' menit, atau minta Team Leader me-reset PIN.',exists:'PIN untuk kode ini sudah dibuat. Masukkan PIN Anda.',nopin:'PIN belum dibuat untuk kode ini.',format:'PIN harus 4 angka.',notfound:'Kode tidak ditemukan.'};
      showErr(m[data.err]||'Terjadi kesalahan, coba lagi.'); $('pin1').value=''; $('pin2').value='';
      if(data.err==='exists'||data.err==='nopin') await pinStart(PSTEP.code);
      return;
    }
    const tok=data.token; pinReset(); await load(tok,true);
  } finally { btn.disabled=false; if(PSTEP) btn.textContent=PSTEP.mode==='create'?'Simpan PIN & masuk':'Masuk'; }
}
function pinChangeDlg(){
  let o=$('lp-ov'); if(!o){ o=document.createElement('div'); o.id='lp-ov'; o.className='lpov'; document.body.appendChild(o);
    o.addEventListener('click',e=>{ if(e.target===o||e.target.closest('[data-lpx]')) o.hidden=true; }); }
  const inp=(id,l)=>'<label for="'+id+'">'+l+'</label><input id="'+id+'" class="pin4" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off">';
  o.innerHTML='<div class="dlg" role="dialog" aria-modal="true"><h3>Ganti PIN</h3><p class="note" style="margin:0">PIN 4 angka. Perangkat lain yang memakai PIN lama akan keluar.</p>'+inp('lp-old','PIN lama')+inp('lp-new','PIN baru')+inp('lp-new2','Ulangi PIN baru')+'<div class="err" id="lp-err" hidden></div><div class="row"><button class="btn ghost" type="button" data-lpx>Batal</button><button class="btn" type="button" id="lp-ok">Simpan</button></div></div>';
  o.hidden=false; $('lp-old').focus();
  $('lp-ok').onclick=async()=>{ const a=$('lp-old').value.trim(), b=$('lp-new').value.trim(), c=$('lp-new2').value.trim(), er=$('lp-err'); er.hidden=true;
    const fail=t=>{ er.textContent=t; er.hidden=false; };
    if(!/^\d{4}$/.test(a)||!/^\d{4}$/.test(b)) return fail('PIN harus 4 angka.'); if(b!==c) return fail('PIN baru dan ulangannya tidak sama.');
    if(/^(\d)\1{3}$/.test(b)||['1234','4321','0123','9876'].includes(b)) return fail('PIN baru terlalu mudah ditebak.');
    $('lp-ok').disabled=true; const {data,error}=await SB.rpc('sp_pin_change_link',{p_key:KEY,p_token:CODE,p_old:a,p_new:b}); $('lp-ok').disabled=false;
    if(error||!data) return fail('Gagal terhubung.'); if(!data.ok) return fail(data.err==='bad'?'PIN lama salah.':data.err==='pin'?'Sesi berakhir, silakan masuk lagi.':'PIN harus 4 angka.');
    o.innerHTML='<div class="dlg"><h3>PIN berhasil diganti</h3><div class="row"><button class="btn" type="button" data-lpx>Tutup</button></div></div>'; };
}
function init(){
  if(!SB||!KEY){
    $('login').hidden=false;
    $('form').hidden=true;
    $('login').querySelector('.sub').textContent='Link tidak lengkap. Minta link yang benar ke Team Leader Anda.';
    return;
  }
  $('login').hidden=false;
  $('form').addEventListener('submit',ev=>{
    ev.preventDefault();
    if(PSTEP) return pinSubmit();
    const v=$('code').value.trim();
    if(!v){showErr('Masukkan kode salesperson Anda.');return}
    pinStart(v);
  });
  initApprover();
  $('mv-shot').addEventListener('click',()=>{ if(window.DomShot) DomShot($('mv-card'),'task-order-movement-'+(MVSEL||'')+'.png',{btn:$('mv-shot')}); });
  $('pop-shot').addEventListener('click',()=>{ if(window.DomShot) DomShot(document.querySelector('#pop .dlg'),DomShot.slug($('pop-t').textContent)+'.png'); });
  $('mv-card').addEventListener('click',e=>{ const b=e.target.closest('button[data-mvt]'); if(b){ MVF=b.dataset.mvt; mvRender(); } });
  $('mv-card').addEventListener('change',e=>{ if(e.target&&e.target.id==='mv-d'){ MVSEL=e.target.value; mvRender(); } });
  $('ap-grid').addEventListener('click',e=>{ const b=e.target.closest('button[data-ap]'); if(b&&!b.disabled) apPin(b.dataset.ap==='1',b.dataset.k); });
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'){ const o=$('pin-ov'); if(o) o.hidden=true; } });
  $('pop-x').addEventListener('click',closePop);
  $('pop').addEventListener('click',e=>{if(e.target===$('pop'))closePop()});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closePop()});
  $('t-mon').addEventListener('click',e=>{ const b=e.target.closest('button[data-m]'); if(!b||!RD) return; SPMON=b.dataset.m; render(RD); });
  $('s-dp').addEventListener('click',()=>{if(RD&&RD.last)openPop('Item terjual · Daily',fdl(RD.last),[RD.last])});
  $('s-mp').addEventListener('click',()=>{if(RD&&RD.last)openPop('Item terjual · MTD','1 s.d. '+fdl(RD.last),allDates(RD.last))});
  $('mb-card').addEventListener('click',e=>{const c=e.target.closest('.mbs>div[data-k]');if(!c||!RD||!RD.last)return;const k=c.dataset.k;openPop((k==='mb'?$('mb-l1').textContent:k==='non'?$('mb-l2').textContent:'Total penjualan')+' · MTD','1 s.d. '+fdl(RD.last),allDates(RD.last),k)});
  $('mb-card').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches&&e.target.matches('.mbs>div[data-k]'))e.target.click()});
  $('t-body').addEventListener('click',e=>{const c=e.target.closest('td[data-d]');if(c)openPop('Item terjual · '+fd(c.dataset.d),fdl(c.dataset.d),[c.dataset.d])});
  $('code').addEventListener('input',()=>{ if(PSTEP){ pinReset(); showErr(''); } });
  $('pinchg').addEventListener('click',pinChangeDlg);
  // Lupa PIN: kirim permintaan reset (harus disetujui admin di dashboard)
  $('pin-step').addEventListener('click',async e=>{ const b=e.target.closest('[data-pinreq]'); if(!b||!PSTEP) return;
    if(b.dataset.sure!=='1'){ b.dataset.sure='1'; b.textContent='Ya, kirim permintaan reset'; return; }
    b.disabled=true; let r=null; try{ r=(await SB.rpc('sp_pin_reset_request',{p_key:KEY,p_code:PSTEP.code})).data; }catch(x){}
    if(r&&r.ok){ $('pin-tip').innerHTML='⏳ Permintaan reset PIN sudah tercatat. <b>Kirim pesan ke admin</b> lewat tombol di bawah supaya cepat disetujui, lalu buka link ini lagi untuk membuat PIN baru.'+waAdminBtn(); showErr(''); }
    else { b.disabled=false; b.textContent='Gagal, coba lagi'; } });
  // Tombol Ots: salin kode salesperson lengkap (untuk kolom Username Ots) + kirim kode di link (?u=) bila Ots kelak mendukungnya
  $('ots-cp').addEventListener('click',()=>{ const id=(RD&&RD.p&&RD.p.id)||'', b=$('ots-cp'); if(!id) return;
    const ok=()=>{ b.textContent='✓ Tersalin'; clearTimeout(b._h); b._h=setTimeout(()=>{b.textContent='📋 Salin kode'},2500); };
    const fallback=()=>{ try{ const r=document.createRange(); r.selectNodeContents($('ots-uid')); const sel=getSelection(); sel.removeAllRanges(); sel.addRange(r); b.textContent='Tekan lama kode → Salin'; }catch(e){} };
    try{ navigator.clipboard.writeText(id).then(ok,fallback); }catch(e){ fallback(); } });
  $('ots').addEventListener('click',()=>{ const id=(RD&&RD.p&&RD.p.id)||$('v-code').textContent||'';
    if(!id) return;
    const done=ok=>{ let t=$('ots-toast'); if(!t){ t=document.createElement('div'); t.id='ots-toast'; t.className='ots-toast'; t.setAttribute('role','status'); document.body.appendChild(t); }
      t.textContent=ok?'Kode '+id+' disalin. Tempel di kolom Username Ots, lalu isi password.':'Username Ots Anda: '+id; t.hidden=false; clearTimeout(t._h); t._h=setTimeout(()=>{t.hidden=true},6000); };
    try{ navigator.clipboard.writeText(id).then(()=>done(true),()=>done(false)); }catch(e){ done(false); } });
  $('switch').addEventListener('click',()=>{ if(CODE){ SB.rpc('sp_pin_logout',{p_key:KEY,p_token:CODE}).then(()=>{},()=>{}); } lsSet(TKEY,''); lsSet(SKEY,''); try{sessionStorage.removeItem(SKEY)}catch(e){} CODE='';TYPED='';pinReset();$('code').value='';showErr('');showLogin()});
  $('reload').addEventListener('click',()=>{mvAt=0;load(CODE,false)});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&CODE&&!$('view').hidden)load(CODE,false)});
  const tok=lsGet(TKEY), typed=lsGet(SKEY); TYPED=typed; if(typed) $('code').value=typed;
  if(tok) load(tok,true); else if(typed) pinStart(typed); else $('code').focus();
}
init();
})();
