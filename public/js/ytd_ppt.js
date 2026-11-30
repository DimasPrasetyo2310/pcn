// Mode presentasi Review Penjualan YTD: slide 16:9 per zonasi (judul pencapaian, detail zonasi, kategori + spotlight minus,
// master brand, item, plan berikutnya). Mengikuti filter periode di halaman. Plan per zonasi disimpan di store_ytd_review (dataset 'plan:<zona>').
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
const Y=()=>window.YTD;
const PLAN={};            // zonaKey -> {text, by, at}
let FS=1, saveT=null;
let SCOPE='Toko', IDX=0, SLIDES=[], OPEN=false, EDIT=false, ITEMS_READY=false, ANIM=!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
const cnt=(v,f,txt)=>'<span data-cnt="'+(v==null||!isFinite(v)?'':v)+'" data-f="'+f+'">'+txt+'</span>';

function F(){return Y().fmt}
const pl=(v,u)=>{const f=F();if(v==null||!isFinite(v))return '<span class="pl up2">Baru</span>';return '<span class="pl '+(v>=0?'up2':'dn2')+'">'+f.sg(v,u)+'</span>'};
const apl=v=>{const f=F();if(v==null||!isFinite(v))return '<span class="note-s">Belum ada budget</span>';return '<span class="pl '+(v>=100?'up2':v>=95?'wr2':'dn2')+'">'+f.pct(v)+'</span>'};
const cls=v=>v==null||!isFinite(v)?'':v>=0?'up2':'dn2';
const short=(s,n)=>{s=String(s);return s.length>n?s.slice(0,n-1)+'…':s};

/* ---------- data per lingkup ---------- */
function scopeDef(z){
  const Yt=Y();
  if(z==='Toko') return {key:'Toko',name:'Seluruh Toko',rowPred:null,catPred:null,itemPred:null,cats:Yt.M.cats.map((c,i)=>i)};
  const cats=Yt.M.cats.map((c,i)=>i).filter(i=>Yt.zoneOfCat[i]===z);
  return {key:z,name:z,rowPred:(f,i)=>Yt.zoneOfCat[f.c[i]]===z,catPred:ci=>Yt.zoneOfCat[ci]===z,itemPred:it=>Yt.zoneOfCat[it[2]]===z,cats};
}
function data(sc){
  const Yt=Y(),M=Yt.M,dayM=Yt.dayM;
  const T=Yt.total(sc.rowPred), B=Yt.budgetBy(sc.catPred), store=Yt.CTX.T;
  const mon=Yt.sumBy((f,i)=>dayM[f.d[i]],sc.rowPred);
  const cat=Yt.sumBy((f,i)=>f.c[i],sc.rowPred);
  const brand=Yt.sumBy((f,i)=>f.b[i],sc.rowPred);
  const cats=sc.cats.map(ci=>({ci,n:M.cats[ci],z:Yt.zoneOfCat[ci],v:cat.get(ci)||[0,0],b:B.byCat[ci]})).sort((a,b)=>b.v[1]-a.v[1]);
  const brands=[...brand.entries()].map(([k,v])=>({k,n:M.brands[k]||'(tanpa brand)',v,d:v[1]-v[0]}));
  return {T,B,store,mon,cats,brands};
}
function brandsInCat(ci){const Yt=Y();return [...Yt.sumBy((f,i)=>f.b[i],(f,i)=>f.c[i]===ci).entries()].map(([k,v])=>({n:Yt.M.brands[k]||'(tanpa brand)',d:v[1]-v[0]}))}

/* ---------- kerangka slide ---------- */
function frame(title,body,i,n){
  const Yt=Y();
  return '<div class="slide"><div class="s-head"><div class="s-eyebrow">'+F().esc(SCOPEDEF().name)+' · '+F().esc(Yt.periodLabel())+' '+Yt.YC+' vs '+Yt.YL+'</div><div class="s-title">'+title+'</div></div>'+
    '<div class="s-body">'+body+'</div><div class="s-foot"><span><span class="s-logo">PCN</span><b>MITRA10 Percetakan Negara</b> · Review Penjualan YTD · Sales exclude tax</span><span class="pg">'+(i+1)+' / '+n+'</span></div></div>';
}
let _sd=null;const SCOPEDEF=()=>_sd;

function build(){
  const Yt=Y(),f=F();_sd=scopeDef(SCOPE);const sc=_sd,D=data(sc);
  const g=f.gr(D.T[0],D.T[1]), ach=D.B.total?D.T[1]/D.B.total*100:null, kontr=D.T[1]/D.store[1]*100;
  const S=[];
  // 1. Judul pencapaian
  S.push({t:'Judul',h:(i,n)=>'<div class="slide s-cover"><div class="blob" style="width:420px;height:420px;right:-90px;top:-120px;background:#5a8ee0"></div><div class="blob b2" style="width:300px;height:300px;right:260px;bottom:-170px;background:#f5a800"></div><div class="c-in"><div class="c-badge"><i>PCN</i>MITRA10 Percetakan Negara · Toko '+Yt.STORE+'</div>'+
    '<div class="c-title">Pencapaian '+f.esc(sc.key==='Toko'?'Toko':sc.name)+'<br>'+f.esc(Yt.periodLabel())+' '+Yt.YC+'</div>'+
    '<div class="c-sub">'+(sc.key==='Toko'?'Seluruh zonasi':f.esc(sc.cats.map(ci=>f.title(Yt.M.cats[ci])).join(' · ')))+' — dibanding periode yang sama '+Yt.YL+'.</div></div>'+
    '<div class="c-stats">'+
      '<div class="c-stat"><div class="l">Sales '+Yt.YC+'</div><div class="v">'+cnt(D.T[1],'rp',f.rp(D.T[1]))+'</div><div class="s">'+Yt.YL+': '+f.rp(D.T[0])+'</div></div>'+
      '<div class="c-stat"><div class="l">Growth</div><div class="v '+cls(g)+'">'+cnt(g,'sg',f.sg(g))+'</div><div class="s">Selisih '+f.rp(D.T[1]-D.T[0])+'</div></div>'+
      '<div class="c-stat"><div class="l">Achievement budget</div><div class="v '+(ach==null?'':ach>=100?'up2':ach>=95?'wr2':'dn2')+'">'+cnt(ach,'pct',f.pct(ach))+'</div><div class="s">Budget '+f.rp(D.B.total)+'</div></div>'+
      '<div class="c-stat"><div class="l">'+(sc.key==='Toko'?'Kategori tumbuh':'Kontribusi ke toko')+'</div><div class="v">'+(sc.key==='Toko'?D.cats.filter(c=>c.v[1]>=c.v[0]).length+' / '+D.cats.length:f.pct(kontr))+'</div><div class="s">'+(sc.key==='Toko'?'kategori dengan growth positif':'dari total sales toko')+'</div></div>'+
    '</div><div class="s-foot" style="color:#a9b9d3;border:0;bottom:16px"><span></span><span class="pg" style="color:#fff">'+(i+1)+' / '+n+'</span></div></div>'});
  // 2. Detail zonasi
  S.push({t:'Detail zonasi',h:(i,n)=>{
    const rows=Yt.months().map(m=>({n:Yt.monLabel(m),a:(D.mon.get(m)||[0,0])[0],b:(D.mon.get(m)||[0,0])[1],bud:D.B.byMon[m]||0}));
    let body='<div class="tiles">'+
      '<div class="tile"><div class="l">Sales '+Yt.YL+'</div><div class="v">'+f.rp(D.T[0])+'</div></div>'+
      '<div class="tile hl"><div class="l">Sales '+Yt.YC+'</div><div class="v">'+f.rp(D.T[1])+'</div><div class="s"><span class="'+cls(g)+'">'+f.sg(g)+'</span></div></div>'+
      '<div class="tile"><div class="l">Selisih</div><div class="v '+cls(D.T[1]-D.T[0])+'">'+f.rp(D.T[1]-D.T[0])+'</div></div>'+
      '<div class="tile"><div class="l">Budget</div><div class="v">'+f.rp(D.B.total)+'</div></div>'+
      '<div class="tile"><div class="l">Achievement</div><div class="v '+(ach==null?'':ach>=100?'up2':ach>=95?'wr2':'dn2')+'">'+f.pct(ach)+'</div><div class="s">'+(D.T[1]>=D.B.total?'Surplus ':'Gap ')+f.rp(Math.abs(D.T[1]-D.B.total))+'</div></div>'+
      '<div class="tile"><div class="l">'+(sc.key==='Toko'?'Jumlah brand':'Kontribusi')+'</div><div class="v">'+(sc.key==='Toko'?D.brands.filter(b=>b.v[1]>0).length:f.pct(kontr))+'</div></div></div>';
    if(sc.key==='Toko'){
      const Z=Yt.zoneRows();
      body+='<div class="cols" style="height:auto;margin-top:16px;grid-template-columns:1.1fr 1fr"><div><div class="s-h3"><i></i>Tren bulanan</div><div class="chart-s">'+Yt.barSvg(rows,640,330,{fs:13,labels:true,noHit:true})+'</div></div>'+
        '<div><div class="s-h3"><i></i>Pencapaian per zonasi</div><table class="st"><thead><tr><th>Zona</th><th>Sales '+Yt.YC+'</th><th>Growth</th><th>Ach.</th></tr></thead><tbody>'+
        Z.map(z=>'<tr class="'+(z.v[1]<z.v[0]?'neg':'')+'"><td><b>'+f.esc(z.z)+'</b></td><td>'+f.rp(z.v[1])+'</td><td>'+pl(f.gr(z.v[0],z.v[1]))+'</td><td>'+apl(z.b?z.v[1]/z.b*100:null)+'</td></tr>').join('')+
        '<tr class="tot"><td>Total</td><td>'+f.rp(D.T[1])+'</td><td>'+pl(g)+'</td><td>'+apl(ach)+'</td></tr></tbody></table></div></div>';
    }else{
      body+='<div style="margin-top:16px"><div class="s-h3"><i></i>Tren bulanan '+f.esc(sc.name)+' (batang: '+Yt.YL+' abu, '+Yt.YC+' biru; garis: budget)</div><div class="chart-s">'+Yt.barSvg(rows,1184,350,{fs:13,labels:true,noHit:true})+'</div></div>';
    }
    return frame((sc.key==='Toko'?'Pencapaian toko secara menyeluruh':'Pencapaian '+f.esc(sc.name)+' secara menyeluruh'),body,i,n)}});
  // 2b. KPI toko (traffic, invoice, efektivitas, basket size)
  if(sc.key==='Toko')S.push({t:'KPI toko',h:(i,n)=>{
    const C=Yt.CTX,K=C.K,T=C.T;const bs=[T[0]/K.inv[0],T[1]/K.inv[1]],ef=[K.inv[0]/K.tr[0]*100,K.inv[1]/K.tr[1]*100];
    const q=[['Traffic',f.fu(K.tr[1]),K.tr[1],'fu',f.fu(K.tr[0]),f.gr(K.tr[0],K.tr[1]),'%','Total counter in'],['Invoice',f.fu(K.inv[1]),K.inv[1],'fu',f.fu(K.inv[0]),f.gr(K.inv[0],K.inv[1]),'%','Total transaksi NAV'],
      ['Efektivitas traffic',f.pct(ef[1]),ef[1],'pct',f.pct(ef[0]),ef[1]-ef[0],' poin','Invoice ÷ traffic'],['Basket size',f.bsz(bs[1]),bs[1],'bsz',f.bsz(bs[0]),f.gr(bs[0],bs[1]),'%','Sales ÷ invoice']];
    const ms=Yt.months();const S2=m=>C.mon.get(m)||[0,0],I=m=>K.invM[m]||[0,0],R=m=>K.trM[m]||[0,0];
    const tb='<table class="st" style="font-size:13px"><thead><tr><th>Bulan</th><th>Traffic</th><th>Gr.</th><th>Invoice</th><th>Gr.</th><th>Effect.</th><th>vs LY</th><th>Basket</th><th>Gr.</th></tr></thead><tbody>'+
      ms.map(m=>{const s2=S2(m),iv=I(m),tr=R(m),e1=iv[1]/tr[1]*100,e0=iv[0]/tr[0]*100,b1=s2[1]/iv[1],b0=s2[0]/iv[0];return '<tr><td><b>'+Yt.monLabel(m)+'</b></td><td>'+f.fu(tr[1])+'</td><td>'+pl(f.gr(tr[0],tr[1]))+'</td><td>'+f.fu(iv[1])+'</td><td>'+pl(f.gr(iv[0],iv[1]))+'</td><td>'+f.pct(e1)+'</td><td>'+pl(e1-e0,' p')+'</td><td>'+f.bsz(b1)+'</td><td>'+pl(f.gr(b0,b1))+'</td></tr>'}).join('')+'</tbody></table>';
    return frame('Pengunjung, transaksi, dan belanja per struk',
      '<div class="cols" style="grid-template-columns:1fr 1.45fr"><div class="tiles" style="grid-template-columns:1fr 1fr;align-content:start">'+q.map((x,k)=>'<div class="tile'+(k===0?' hl':'')+'" style="padding:16px"><div class="l">'+x[0]+'</div><div class="v" style="font-size:30px">'+cnt(x[2],x[3],x[1])+'</div><div class="s">'+Yt.YL+': '+x[4]+' · <b class="'+cls(x[5])+'">'+f.sg(x[5],x[6])+'</b></div><div class="s" style="margin-top:4px;opacity:.8">'+x[7]+'</div></div>').join('')+
      '</div><div><div class="s-h3"><i></i>KPI per bulan</div>'+tb+'<div class="note-s">KPI traffic & invoice adalah angka level toko (tidak dipisah per zonasi).</div></div></div>',i,n)}});
  // 3. Detail kategori + spotlight minus
  S.push({t:'Detail kategori',h:(i,n)=>{
    const neg=D.cats.filter(c=>c.v[1]<c.v[0]).sort((a,b)=>(a.v[1]-a.v[0])-(b.v[1]-b.v[0]));
    const big=D.cats.length>8;
    let tb='<table class="st" style="font-size:'+(big?13:14.5)+'px"><thead><tr><th>Kategori</th>'+(sc.key==='Toko'?'<th>Zona</th>':'')+'<th>Sales '+Yt.YL+'</th><th>Sales '+Yt.YC+'</th><th>Growth</th><th>Selisih</th><th>Ach.</th></tr></thead><tbody>'+
      D.cats.map(c=>'<tr class="'+(c.v[1]<c.v[0]?'neg':'')+'"><td><b>'+f.esc(f.title(c.n))+'</b></td>'+(sc.key==='Toko'?'<td>'+f.esc(c.z.replace('Zona ','Z'))+'</td>':'')+'<td>'+f.rp(c.v[0])+'</td><td>'+f.rp(c.v[1])+'</td><td>'+pl(c.v[0]?f.gr(c.v[0],c.v[1]):null)+'</td><td class="'+cls(c.v[1]-c.v[0])+'">'+f.rp(c.v[1]-c.v[0])+'</td><td>'+apl(c.b?c.v[1]/c.b*100:null)+'</td></tr>').join('')+'</tbody></table>';
    let sp='';
    if(!neg.length) sp='<div class="spot ok"><div class="h"><b>Semua kategori tumbuh</b><span>✓</span></div><div class="d">Semua kategori lebih baik dari tahun lalu. Mantap!</div></div>';
    else{sp='<div class="spot-tag">Kategori yang masih turun</div>';
      neg.slice(0,4).forEach(c=>{const bd=brandsInCat(c.ci).filter(b=>b.d<0).sort((a,b)=>a.d-b.d).slice(0,3);
        sp+='<div class="spot"><div class="h"><b>'+f.esc(f.title(c.n))+'</b><span>'+f.sg(f.gr(c.v[0],c.v[1]))+'</span></div><div class="d">Turun <b>'+f.rp(c.v[1]-c.v[0])+'</b>'+(c.b?' · Ach. <b>'+f.pct(c.v[1]/c.b*100)+'</b>':'')+'<br>Brand penyebab: '+(bd.length?bd.map(b=>'<b>'+f.esc(short(b.n,18))+'</b> ('+f.rp(b.d)+')').join(', '):'-')+'</div></div>'});
      if(neg.length>4) sp+='<div class="note-s">+'+(neg.length-4)+' kategori minus lainnya (lihat tabel).</div>';}
    const ms=Yt.months();const cm=Yt.sumBy((f,i)=>f.c[i]*100+Yt.dayM[f.d[i]],sc.rowPred);
    let hm='';if(ms.length>1&&D.cats.length<=8){hm='<div class="s-h3" style="margin-top:18px"><i></i>Growth per bulan</div><table class="st hm"><thead><tr><th>Kategori</th>'+ms.map(m=>'<th>'+Yt.monLabel(m).split(' ')[0]+'</th>').join('')+'</tr></thead><tbody>'+
      D.cats.map(c=>'<tr><td><b>'+f.esc(short(f.title(c.n),22))+'</b></td>'+ms.map(m=>{const v=cm.get(c.ci*100+m)||[0,0];const g=v[0]?f.gr(v[0],v[1]):null;const a=g==null?0:Math.min(1,Math.abs(g)/40);
        return '<td style="background:'+(g==null?'#f1f4f9':g>=0?'rgba(14,107,73,'+(0.12+a*0.55)+')':'rgba(180,39,28,'+(0.12+a*0.55)+')')+';color:'+(a>0.55?'#fff':'#0e1a2b')+'">'+(g==null?'—':f.sg(g).replace('%',''))+'</td>'}).join('')+'</tr>').join('')+'</tbody></table><div class="note-s">Angka = growth % dibanding bulan yang sama '+Yt.YL+'. Hijau tumbuh, merah turun.</div>'}
    return frame('Bagaimana tiap kategori bergerak · '+f.esc(sc.name),'<div class="cols c64"><div>'+tb+hm+'</div><div>'+sp+'</div></div>',i,n)}});
  // 3b-3d. Private Brand (tipe brand): ringkasan, detail brand & item, 10 item per brand PB
  {const M=Yt.M;const pbI=M.tb.indexOf('Private Brand'),ebI=M.tb.indexOf('Exclusive Brand');
   if(pbI>=0){
    const inSc=(f,i)=>!sc.rowPred||sc.rowPred(f,i);
    const TB=Yt.sumBy((f,i)=>f.t[i],sc.rowPred);const tv=k=>TB.get(k)||[0,0];
    const PB=tv(pbI),EB=ebI>=0?tv(ebI):[0,0];const TT=[0,0];TB.forEach(v=>{TT[0]+=v[0];TT[1]+=v[1]});
    const pbMon=Yt.sumBy((f,i)=>Yt.dayM[f.d[i]],(f,i)=>f.t[i]===pbI&&inSc(f,i));
    const pbCat=Yt.sumBy((f,i)=>f.c[i],(f,i)=>f.t[i]===pbI&&inSc(f,i));
    const pbBr=[...Yt.sumBy((f,i)=>f.b[i],(f,i)=>f.t[i]===pbI&&inSc(f,i)).entries()].map(([k,v])=>({k,n:M.brands[k]||'(tanpa brand)',v,d:v[1]-v[0]}));
    const bud=D.B.total;const gP=f.gr(PB[0],PB[1]),gE=f.gr(EB[0],EB[1]);const sh=[PB[0]/TT[0]*100,PB[1]/TT[1]*100];const pts=bud?PB[1]/bud*100:null;
    const PBC='#7c3aed';
    S.push({t:'Private Brand',h:(i,n)=>{
      const tiles=[['Sales Private Brand',f.rp(PB[1]),PB[1],'rp',Yt.YL+': '+f.rp(PB[0])+' · <b class="'+cls(gP)+'">'+f.sg(gP)+'</b>',1],
        ['Kontribusi PB',f.pct(sh[1]),sh[1],'pct',Yt.YL+': '+f.pct(sh[0])+' · <b class="'+cls(sh[1]-sh[0])+'">'+f.sg(sh[1]-sh[0],' poin')+'</b>'],
        ['PB ke achievement',pts==null?'—':f.dec(pts,1)+' poin',pts,'',' dari achievement '+f.pct(ach)],
        ['Selisih PB',f.rp(PB[1]-PB[0]),PB[1]-PB[0],'rp','vs '+Yt.YL],
        ['Exclusive Brand',f.rp(EB[1]),EB[1],'rp',Yt.YL+': '+f.rp(EB[0])+' · <b class="'+cls(gE)+'">'+f.sg(gE)+'</b>']];
      const rows=Yt.months().map(m=>({n:Yt.monLabel(m),a:(pbMon.get(m)||[0,0])[0],b:(pbMon.get(m)||[0,0])[1],bud:0}));
      const cats=sc.cats.map(ci=>({ci,n:M.cats[ci],v:pbCat.get(ci)||[0,0],all:(D.cats.find(c=>c.ci===ci)||{v:[0,0]}).v})).filter(c=>c.v[0]||c.v[1]).sort((a,b)=>b.v[1]-a.v[1]);
      const tb='<table class="st'+(cats.length>7?' sm':'')+'" style="font-size:12.5px"><thead><tr><th>Kategori</th><th>PB '+Yt.YC+'<small class="lyh">'+Yt.YL+'</small></th><th>Growth</th><th>PB %<small class="lyh">'+Yt.YL+'</small></th></tr></thead><tbody>'+
        cats.map(c=>{const g2=c.v[0]?f.gr(c.v[0],c.v[1]):null;return '<tr class="'+(c.v[1]<c.v[0]?'neg':'')+'"><td><b>'+f.esc(f.title(c.n))+'</b></td><td>'+f.rp(c.v[1])+'<div class="lyv">'+f.rp(c.v[0])+'</div></td><td>'+pl(g2)+'</td><td><b style="color:'+PBC+'">'+f.pct(c.all[1]?c.v[1]/c.all[1]*100:null)+'</b><div class="lyv">'+f.pct(c.all[0]?c.v[0]/c.all[0]*100:null)+'</div></td></tr>'}).join('')+'</tbody></table>';
      return frame('Peran Private Brand · '+f.esc(sc.name),'<div class="tiles" style="grid-template-columns:repeat(5,1fr)">'+tiles.map(t=>'<div class="tile'+(t[5]?' hl':'')+'"><div class="l">'+t[0]+'</div><div class="v">'+(t[3]?cnt(t[2],t[3],t[1]):t[1])+'</div><div class="s">'+t[4]+'</div></div>').join('')+'</div>'+
        '<div class="cols" style="height:auto;margin-top:14px;grid-template-columns:1.15fr 1fr"><div><div class="s-h3"><i></i>Tren Private Brand per bulan (abu '+Yt.YL+', biru '+Yt.YC+')</div><div class="chart-s">'+Yt.barSvg(rows,640,310,{fs:13,labels:true,noHit:true})+'</div></div><div><div class="s-h3"><i></i>Private Brand per kategori</div>'+tb+'</div></div>',i,n)}});
    S.push({t:'Detail Private Brand',h:(i,n)=>{
      const top=pbBr.slice().sort((a,b)=>b.v[1]-a.v[1]).slice(0,8),dn=pbBr.filter(b=>b.d<0).sort((a,b)=>a.d-b.d).slice(0,4);const mx=Math.max(1,...top.map(b=>b.v[1]));
      const left='<div class="s-h3"><i></i>Master brand Private Brand terbesar</div><div class="hb">'+top.map(b=>'<div class="r" style="grid-template-columns:200px 1fr 120px"><div class="n">'+f.esc(b.n)+'<small>'+Yt.YL+': '+f.rp(b.v[0])+'</small></div><div class="bw"><i style="width:'+Math.max(2,Math.round(100*b.v[1]/mx))+'%;background:'+PBC+'"></i></div><div class="v">'+f.rp(b.v[1])+'<small class="'+cls(b.v[0]?f.gr(b.v[0],b.v[1]):0)+'">'+(b.v[0]?f.sg(f.gr(b.v[0],b.v[1])):'Baru')+'</small></div></div>').join('')+'</div>'+
        (dn.length?'<div class="spot-tag" style="margin-top:12px">Brand PB turun</div>'+dn.map(b=>'<div class="spot" style="padding:8px 12px;margin-bottom:6px"><div class="h"><b>'+f.esc(b.n)+'</b><span>'+f.rp(b.d)+'</span></div><div class="d">'+f.rp(b.v[0])+' → '+f.rp(b.v[1])+' ('+f.sg(f.gr(b.v[0],b.v[1]))+')</div></div>').join(''):'');
      let right='<div class="loading-s">Memuat detail item…</div>';
      if(Yt.IT){const its=[...Yt.itemSum(it=>it[4]===pbI&&(!sc.itemPred||sc.itemPred(it))).entries()].map(([k,v])=>({it:Yt.IT.items[k],v,d:v[1]-v[0]}));
        const up=its.slice().sort((a,b)=>b.v[1]-a.v[1]).slice(0,8),down=its.filter(x=>x.d<0).sort((a,b)=>a.d-b.d).slice(0,4);
        const row=x=>'<tr><td><div class="ell"><b>'+f.esc(x.it[1])+'</b></div><div class="note-s ell" style="margin:0">'+f.esc(M.brands[x.it[3]]||'')+' · '+f.esc(f.title(M.cats[x.it[2]]))+'</div></td><td>'+f.fu(x.v[3])+'<div class="lyv">'+f.fu(x.v[2])+'</div></td><td>'+f.rp(x.v[1])+'<div class="lyv">'+f.rp(x.v[0])+'</div></td><td><b class="'+cls(x.d)+'">'+f.rp(x.d)+'</b></td></tr>';
        const th='<colgroup><col style="width:50%"><col style="width:13%"><col style="width:19%"><col style="width:18%"></colgroup><thead><tr><th>Item</th><th>Qty '+Yt.YC+'<small class="lyh">'+Yt.YL+'</small></th><th>Sales '+Yt.YC+'<small class="lyh">'+Yt.YL+'</small></th><th>Selisih</th></tr></thead>';
        right='<div class="s-h3"><i></i>Item Private Brand terlaris</div><table class="st it">'+th+'<tbody>'+up.map(row).join('')+'</tbody></table>'+(down.length?'<div class="s-h3" style="margin-top:12px"><i></i>Item Private Brand turun terbesar</div><table class="st it">'+th+'<tbody>'+down.map(row).join('')+'</tbody></table>':'')}
      return frame('Brand dan item Private Brand · '+f.esc(sc.name),'<div class="cols" style="grid-template-columns:1fr 1.2fr"><div>'+left+'</div><div>'+right+'</div></div>',i,n)}});
    const top2=pbBr.slice().sort((a,b)=>b.v[1]-a.v[1]).slice(0,2);
    if(top2.length)S.push({t:'Item per brand PB',h:(i,n)=>{
      if(!Yt.IT)return frame('Item andalan brand Private Brand','<div class="loading-s">Memuat detail item…</div>',i,n);
      const box=(b,k)=>{const its=[...Yt.itemSum(it=>it[3]===b.k&&it[4]===pbI&&(!sc.itemPred||sc.itemPred(it))).entries()].map(([kk,v])=>({it:Yt.IT.items[kk],v,d:v[1]-v[0]})).sort((a,c)=>c.v[1]-a.v[1]).slice(0,10);
        return '<div class="ib"><div class="ib-h"><b data-ic="shield">'+f.esc(b.n)+'<span class="tbadge" style="background:'+PBC+'">PB</span></b><span>Sales <b>'+f.rp(b.v[1])+'</b> · <b class="'+cls(b.v[0]?f.gr(b.v[0],b.v[1]):0)+'">'+(b.v[0]?f.sg(f.gr(b.v[0],b.v[1])):'Baru')+'</b><br>'+Yt.YL+': '+f.rp(b.v[0])+' · selisih '+f.rp(b.d)+'</span></div>'+
          '<table class="st"><colgroup><col style="width:50%"><col style="width:13%"><col style="width:19%"><col style="width:18%"></colgroup><thead><tr><th>Item</th><th>Qty '+Yt.YC+'<small class="lyh">'+Yt.YL+'</small></th><th>Sales '+Yt.YC+'<small class="lyh">'+Yt.YL+'</small></th><th>Growth</th></tr></thead><tbody>'+
          its.map(x=>'<tr><td><b>'+f.esc(x.it[1])+'</b><div class="k">'+f.esc(x.it[0])+' · '+f.esc(f.title(M.cats[x.it[2]]))+'</div></td><td>'+f.fu(x.v[3])+'<div class="lyv">'+f.fu(x.v[2])+'</div></td><td>'+f.rp(x.v[1])+'<div class="lyv">'+f.rp(x.v[0])+'</div></td><td>'+pl(x.v[0]?f.gr(x.v[0],x.v[1]):null)+'</td></tr>').join('')+'</tbody></table></div>'};
      return frame('Item andalan brand Private Brand · '+f.esc(sc.name),'<div class="cols" style="grid-template-columns:'+(top2.length>1?'1fr 1fr':'1fr')+';gap:18px">'+top2.map(box).join('')+'</div>',i,n)}});
   }}
  // 4. Detail master brand
  S.push({t:'Master brand',h:(i,n)=>{
    const up=D.brands.filter(b=>b.d>0).sort((a,b)=>b.d-a.d).slice(0,10), dn=D.brands.filter(b=>b.d<0).sort((a,b)=>a.d-b.d).slice(0,10);
    const mx=Math.max(1,...up.map(b=>b.d),...dn.map(b=>-b.d));
    const list=(arr,c)=>arr.length?'<div class="hb">'+arr.map(b=>'<div class="r"><div class="n">'+f.esc(b.n)+'<small>'+f.rp(b.v[0])+' → '+f.rp(b.v[1])+'</small></div><div class="bw"><i style="width:'+Math.max(2,Math.round(100*Math.abs(b.d)/mx))+'%;background:'+c+'"></i></div><div class="v '+cls(b.d)+'">'+f.rp(b.d)+'<small>'+(b.v[0]?f.sg(f.gr(b.v[0],b.v[1])):'Baru')+'</small></div></div>').join('')+'</div>':'<div class="note-s">Tidak ada.</div>';
    const top=D.brands.slice().sort((a,b)=>b.v[1]-a.v[1]).slice(0,5);
    return frame('Brand yang naik dan yang turun · '+f.esc(sc.name),
      '<div class="cols"><div><div class="s-h3"><i></i>Brand yang paling banyak menambah penjualan</div>'+list(up,'#0e6b49')+'</div><div><div class="s-h3"><i></i>Brand yang paling menahan penjualan</div>'+list(dn,'#b4271c')+'</div></div>'+
      '<div class="note-s" style="position:absolute;bottom:-6px;left:0">5 brand terbesar '+Yt.YC+': '+top.map(b=>f.esc(b.n)+' ('+f.rp(b.v[1])+')').join(' · ')+'</div>',i,n)}});
  // 4b. 10 item per master brand (2 brand naik & 2 brand turun terbesar)
  {const ibox=(b,its,k)=>'<div class="ib a zoom" style="--i:'+k+'"><div class="ib-h"><b data-ic="tag">'+f.esc(b.n)+'</b><span>Sales <b>'+f.rp(b.v[1])+'</b> · <b class="'+cls(b.v[0]?f.gr(b.v[0],b.v[1]):0)+'">'+(b.v[0]?f.sg(f.gr(b.v[0],b.v[1])):'Baru')+'</b><br>'+Yt.YL+': '+f.rp(b.v[0])+' · selisih '+f.rp(b.d)+'</span></div>'+
      '<table class="st"><colgroup><col style="width:50%"><col style="width:13%"><col style="width:19%"><col style="width:18%"></colgroup><thead><tr><th>Item</th><th>Qty '+Yt.YC+'<small class="lyh">'+Yt.YL+'</small></th><th>Sales '+Yt.YC+'<small class="lyh">'+Yt.YL+'</small></th><th>Selisih</th></tr></thead><tbody>'+
      (its.length?its.map(x=>'<tr><td><b>'+f.esc(x.it[1])+'</b><div class="k">'+f.esc(x.it[0])+' · '+f.esc(f.title(Yt.M.cats[x.it[2]]))+'</div></td><td>'+f.fu(x.v[3])+'<div class="lyv">'+f.fu(x.v[2])+'</div></td><td>'+f.rp(x.v[1])+'<div class="lyv">'+f.rp(x.v[0])+'</div></td><td><b class="'+cls(x.d)+'">'+f.rp(x.d)+'</b></td></tr>').join(''):'<tr><td colspan="4">Tidak ada item.</td></tr>')+'</tbody></table></div>';
    const itemsOf=(bk,dir)=>{const m=Yt.itemSum(it=>it[3]===bk&&(!sc.itemPred||sc.itemPred(it)));return [...m.entries()].map(([k,v])=>({it:Yt.IT.items[k],v,d:v[1]-v[0]})).sort((a,b)=>dir>0?b.d-a.d:a.d-b.d).slice(0,10)};
    const up=D.brands.filter(b=>b.d>0).sort((a,b)=>b.d-a.d).slice(0,2),dn=D.brands.filter(b=>b.d<0).sort((a,b)=>a.d-b.d).slice(0,2);
    const mk=(arr,dir,ttl)=>(i,n)=>Yt.IT?frame(ttl+' · '+f.esc(sc.name),'<div class="cols" style="grid-template-columns:'+(arr.length>1?'1fr 1fr':'1fr')+';gap:18px">'+arr.map((b,k)=>ibox(b,itemsOf(b.k,dir),k)).join('')+'</div>',i,n):frame(ttl,'<div class="loading-s">Memuat detail item…</div>',i,n);
    if(up.length)S.push({t:'Item brand naik',h:mk(up,1,'Item andalan dari brand yang paling naik')});
    if(dn.length)S.push({t:'Item brand turun',h:mk(dn,-1,'Item di balik brand yang paling turun')});}
  // 5. Detail item
  S.push({t:'Detail item',h:(i,n)=>{
    if(!Yt.IT) return frame('Item yang paling berpengaruh · '+f.esc(sc.name),'<div class="loading-s">Memuat detail item…</div>',i,n);
    const map=Yt.itemSum(sc.itemPred);const arr=[...map.entries()].map(([k,v])=>({it:Yt.IT.items[k],v,d:v[1]-v[0]}));
    const up=arr.filter(x=>x.d>0).sort((a,b)=>b.d-a.d).slice(0,7), dn=arr.filter(x=>x.d<0).sort((a,b)=>a.d-b.d).slice(0,7);
    const tbl=(a)=>'<table class="st it"><colgroup><col style="width:50%"><col style="width:13%"><col style="width:19%"><col style="width:18%"></colgroup><thead><tr><th>Item</th><th>Qty '+Yt.YC+'<small class="lyh">'+Yt.YL+'</small></th><th>Sales '+Yt.YC+'<small class="lyh">'+Yt.YL+'</small></th><th>Selisih</th></tr></thead><tbody>'+
      (a.length?a.map(x=>'<tr><td><div class="ell"><b>'+f.esc(x.it[1])+'</b></div><div class="note-s ell" style="margin:0">'+f.esc(x.it[0])+' · '+f.esc(Yt.M.brands[x.it[3]]||'')+' · '+f.esc(f.title(Yt.M.cats[x.it[2]]))+'</div></td><td>'+f.fu(x.v[3])+'<div class="lyv">'+f.fu(x.v[2])+'</div></td><td>'+f.rp(x.v[1])+'<div class="lyv">'+f.rp(x.v[0])+'</div></td><td class="'+cls(x.d)+'"><b>'+f.rp(x.d)+'</b></td></tr>').join(''):'<tr><td colspan="4">Tidak ada.</td></tr>')+'</tbody></table>';
    return frame('Item yang paling berpengaruh · '+f.esc(sc.name),'<div class="cols"><div><div class="s-h3"><i></i>Item yang paling melonjak</div>'+tbl(up)+'</div><div><div class="s-h3"><i></i>Item yang paling turun</div>'+tbl(dn)+'</div></div>',i,n)}});
  // 6. Plan berikutnya
  S.push({t:'Plan berikutnya',h:(i,n)=>{
    const p=PLAN[sc.key];const lines=(p&&p.text?p.text:autoPlan(sc,D)).split('\n').map(s=>s.replace(/^[-•*]\s*/,'').trim()).filter(Boolean);
    const facts=keyFacts(sc,D);
    return frame('Langkah kita berikutnya · '+f.esc(sc.name),
      '<div class="cols" style="grid-template-columns:1fr 1.35fr"><div class="box"><div class="s-h3"><i></i>Yang kita lihat dari data</div><ul>'+facts.map(x=>'<li>'+x+'</li>').join('')+'</ul></div>'+
      '<div class="box navy plan-col"><div class="s-h3"><i></i>Rencana kita · '+f.esc(sc.name)+(p&&p.text?'':'<span class="draft">Usulan awal</span>')+'</div><ul>'+lines.map(x=>'<li>'+f.esc(x)+'</li>').join('')+'</ul>'+
      (p&&p.text?'<div class="note-s" style="color:#a9b9d3;margin-top:10px">Disimpan oleh '+f.esc(p.by||'-')+(p.at?' · '+f.esc(String(p.at).slice(0,16).replace('T',' ')):'')+'</div>':'')+'</div></div>',i,n)}});
  // 7. Penutup
  S.push({t:'Penutup',fx:'confetti',h:(i,n)=>{const neg=D.cats.filter(c=>c.v[1]<c.v[0]);
    return '<div class="slide s-cover closing"><div class="blob" style="width:460px;height:460px;left:-120px;top:-160px;background:#5a8ee0"></div><div class="blob b2" style="width:340px;height:340px;right:-80px;bottom:-120px;background:#f5a800"></div><canvas class="confetti" width="1280" height="720" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"></canvas>'+
      '<div class="c-in" style="top:80px"><div class="c-badge"><i>PCN</i>Penutup · '+f.esc(sc.key==='Toko'?'Toko':sc.name)+'</div><div class="close-big" style="margin:22px 0 12px">Terima kasih,<br>tim '+f.esc(sc.key==='Toko'?'Toko':sc.name)+'!</div>'+
      '<div class="c-sub">'+(ach!=null&&ach>=100?'Budget periode ini sudah terlampaui. Terima kasih atas kerja kerasnya, ayo pertahankan!':'Kita masih kurang '+f.rp(Math.abs(D.T[1]-D.B.total))+' dari budget. Yuk fokus ke kategori dan brand prioritas di rencana tadi.')+'</div></div>'+
      '<div class="c-stats" style="grid-template-columns:1fr;bottom:80px"><div class="take"><div><b class="'+cls(g)+'">'+cnt(g,'sg',f.sg(g))+'</b>Growth vs '+Yt.YL+'</div><div><b class="'+(ach>=100?'up2':'dn2')+'">'+cnt(ach,'pct',f.pct(ach))+'</b>Achievement budget</div><div><b>'+neg.length+' kategori minus</b>'+(neg.length?f.esc(neg.slice(0,3).map(c=>f.title(c.n)).join(', ')):'Semua kategori tumbuh')+'</div></div></div>'+
      '<div class="s-foot" style="color:#a9b9d3;border:0;bottom:18px"><span></span><span class="pg" style="color:#fff">'+(i+1)+' / '+n+'</span></div></div>'}});
  // Agenda & ringkasan eksekutif
  S.push({t:'Agenda',h:(i,n)=>frame('Yang akan kita bahas · '+f.esc(sc.name),window.DECK?DECK.agendaBody(SLIDES):'',i,n)});
  S.push({t:'Ringkasan eksekutif',h:(i,n)=>{
    const M=Yt.M;const pbI=M.tb.indexOf('Private Brand');const PB=pbI>=0?(Yt.sumBy((x,j)=>x.t[j],sc.rowPred).get(pbI)||[0,0]):[0,0];const gPB=f.gr(PB[0],PB[1]);
    const good=[],bad=[];const cs=D.cats.filter(c=>c.v[0]);
    if(g>=0)good.push('Penjualan naik <b>'+f.sg(g)+'</b> dibanding tahun lalu, sekarang <b>'+f.rp(D.T[1])+'</b> (bertambah '+f.rp(D.T[1]-D.T[0])+').');else bad.push('Penjualan turun <b>'+f.sg(g)+'</b> dibanding tahun lalu (berkurang '+f.rp(Math.abs(D.T[1]-D.T[0]))+').');
    if(ach!=null)(ach>=100?good:bad).push(D.T[1]>=D.B.total?'Budget tercapai <b>'+f.pct(ach)+'</b>, lebih '+f.rp(D.T[1]-D.B.total)+' dari target.':'Budget baru tercapai <b>'+f.pct(ach)+'</b>, masih kurang '+f.rp(D.B.total-D.T[1])+'.');
    const cu=cs.filter(c=>c.v[1]>=c.v[0]).sort((a,b)=>(b.v[1]-b.v[0])-(a.v[1]-a.v[0])).slice(0,2);if(cu.length)good.push('Paling mendorong: '+cu.map(c=>'<b>'+f.esc(f.title(c.n))+'</b> (+'+f.rp(c.v[1]-c.v[0])+')').join(', ')+'.');
    const cd=cs.filter(c=>c.v[1]<c.v[0]).sort((a,b)=>(a.v[1]-a.v[0])-(b.v[1]-b.v[0]));if(cd.length)bad.push('Masih di bawah tahun lalu: '+cd.slice(0,3).map(c=>'<b>'+f.esc(f.title(c.n))+'</b> ('+f.sg(f.gr(c.v[0],c.v[1]))+')').join(', ')+'.');
    const bu=D.brands.filter(b=>b.d>0).sort((a,b)=>b.d-a.d)[0],bd=D.brands.filter(b=>b.d<0).sort((a,b)=>a.d-b.d)[0];
    if(bu)good.push('<b>'+f.esc(bu.n)+'</b> jadi brand dengan kenaikan terbesar (+'+f.rp(bu.d)+').');if(bd)bad.push('<b>'+f.esc(bd.n)+'</b> paling banyak turun ('+f.rp(bd.d)+').');
    if(PB[0]||PB[1])(gPB>=0?good:bad).push('Private Brand '+(gPB>=0?'naik':'turun')+' <b>'+f.sg(gPB)+'</b>, sekarang '+f.rp(PB[1])+'.');
    if(sc.key==='Toko'){const K=Yt.CTX.K;const bs=[Yt.CTX.T[0]/K.inv[0],Yt.CTX.T[1]/K.inv[1]];const gb=f.gr(bs[0],bs[1]),gt=f.gr(K.tr[0],K.tr[1]);(gb>=0?good:bad).push('Belanja per struk '+(gb>=0?'naik ':'turun ')+f.sg(gb)+' ('+f.bsz(bs[1])+'), sementara jumlah pengunjung '+f.sg(gt)+'.')}
    const li=(a,icn)=>a.map(x=>'<li>'+(window.DECK?DECK.ic(icn):'')+'<span>'+x+'</span></li>').join('');
    return frame('Gambaran singkat · '+f.esc(sc.name),'<div class="tiles" style="grid-template-columns:repeat(4,1fr)">'+
      '<div class="tile hl"><div class="l">Sales '+Yt.YC+'</div><div class="v">'+cnt(D.T[1],'rp',f.rp(D.T[1]))+'</div><div class="s">'+Yt.YL+': '+f.rp(D.T[0])+'</div></div>'+
      '<div class="tile"><div class="l">Growth</div><div class="v '+cls(g)+'">'+cnt(g,'sg',f.sg(g))+'</div><div class="s">Selisih '+f.rp(D.T[1]-D.T[0])+'</div></div>'+
      '<div class="tile"><div class="l">Achievement budget</div><div class="v">'+cnt(ach,'pct',f.pct(ach))+'</div><div class="s">Budget '+f.rp(D.B.total)+'</div></div>'+
      '<div class="tile"><div class="l">Kategori tumbuh</div><div class="v">'+cs.filter(c=>c.v[1]>=c.v[0]).length+' / '+cs.length+'</div><div class="s">'+cd.length+' kategori minus</div></div></div>'+
      '<div class="exs"><div class="bx good"><h4>'+(window.DECK?DECK.ic('up'):'')+'Kabar baik</h4><ul>'+li(good,'check')+'</ul></div><div class="bx bad"><h4>'+(window.DECK?DECK.ic('alert'):'')+'Yang perlu kita perbaiki</h4><ul>'+(bad.length?li(bad,'alert'):'<li><span>Tidak ada yang mengkhawatirkan di periode ini.</span></li>')+'</ul></div></div>',i,n)}});
  SLIDES=window.DECK?DECK.organize(S):S;
}
function keyFacts(sc,D){
  const f=F(),Yt=Y();const g=f.gr(D.T[0],D.T[1]),ach=D.B.total?D.T[1]/D.B.total*100:null;
  const out=['Penjualan '+Yt.YC+' mencapai <b>'+f.rp(D.T[1])+'</b>, '+(g>=0?'naik':'turun')+' <b class="'+cls(g)+'">'+f.sg(g)+'</b> dari tahun lalu.'];
  if(ach!=null) out.push('Budget tercapai <b>'+f.pct(ach)+'</b>, '+(D.T[1]>=D.B.total?'lebih ':'masih kurang ')+'<b>'+f.rp(Math.abs(D.T[1]-D.B.total))+'</b>.');
  const neg=D.cats.filter(c=>c.v[1]<c.v[0]);
  out.push(neg.length?'Kategori yang masih turun: '+neg.map(c=>'<b>'+f.esc(f.title(c.n))+'</b> ('+f.sg(f.gr(c.v[0],c.v[1]))+')').join(', ')+'.':'Semua kategori lebih baik dari '+Yt.YL+'.');
  const dn=D.brands.filter(b=>b.d<0).sort((a,b)=>a.d-b.d)[0], up=D.brands.filter(b=>b.d>0).sort((a,b)=>b.d-a.d)[0];
  if(up) out.push('Paling membantu: <b>'+f.esc(up.n)+'</b> (+'+f.rp(up.d)+').');
  if(dn) out.push('Paling menahan: <b>'+f.esc(dn.n)+'</b> ('+f.rp(dn.d)+').');
  return out;
}
function autoPlan(sc,D){
  const f=F(),Yt=Y();const L=[];const ach=D.B.total?D.T[1]/D.B.total*100:null;
  if(ach!=null&&ach<100){const low=D.cats.filter(c=>c.b).sort((a,b)=>a.v[1]/a.b-b.v[1]/b.b).slice(0,2);L.push('Kejar kekurangan budget '+f.rp(D.B.total-D.T[1])+' dengan fokus dulu ke '+low.map(c=>f.title(c.n)+' ('+f.pct(c.v[1]/c.b*100)+')').join(' dan ')+'.')}
  D.cats.filter(c=>c.v[1]<c.v[0]).sort((a,b)=>(a.v[1]-a.v[0])-(b.v[1]-b.v[0])).slice(0,2).forEach(c=>{const bd=brandsInCat(c.ci).filter(b=>b.d<0).sort((a,b)=>a.d-b.d).slice(0,2).map(b=>b.n);
    L.push('Bangkitkan lagi '+f.title(c.n)+' ('+f.sg(f.gr(c.v[0],c.v[1]))+'): cek stok, tampilan display, dan harga brand '+(bd.join(' & ')||'utama')+'.')});
  const up=D.brands.filter(b=>b.d>0).sort((a,b)=>b.d-a.d).slice(0,2).map(b=>b.n);
  if(up.length) L.push('Jaga momentum '+up.join(' dan ')+': pastikan item terlarisnya selalu tersedia dan mudah terlihat.');
  if(Yt.IT){const arr=[...Yt.itemSum(sc.itemPred).entries()].map(([k,v])=>({n:Yt.IT.items[k][1],d:v[1]-v[0]})).filter(x=>x.d<0).sort((a,b)=>a.d-b.d).slice(0,3);
    if(arr.length) L.push('Cek item yang paling turun ('+arr.map(x=>x.n).join('; ')+'): pastikan stoknya ada dan pertimbangkan promo.')}
  L.push('Tentukan penanggung jawab dan target mingguan per kategori, lalu evaluasi bersama setiap Sabtu.');
  return L.join('\n');
}

/* ---------- tampilan ---------- */
function shell(){
  const Yt=Y(),f=F();
  const opts='<option value="Toko">Seluruh toko</option>'+Yt.ZONES.map(z=>'<option value="'+f.esc(z)+'">'+f.esc(z)+'</option>').join('');
  $('ppt').innerHTML='<div class="ppt-bar"><span class="t">Mode presentasi</span><select id="pp-zona" aria-label="Pilih zonasi">'+opts+'</select><span class="per" id="pp-per"></span><span class="sp"></span>'+
    '<button type="button" class="pbtn" id="pp-prev" aria-label="Slide sebelumnya">‹</button><span class="ppt-count" id="pp-count"></span><button type="button" class="pbtn" id="pp-next" aria-label="Slide berikutnya">›</button>'+
    '<span class="fsz"><button type="button" class="pbtn" id="pp-fs-" title="Perkecil teks">A−</button><button type="button" class="pbtn" id="pp-fs+" title="Perbesar teks">A+</button></span><button type="button" class="pbtn" id="pp-anim"></button><button type="button" class="pbtn" id="pp-tedit" hidden title="Ubah judul dan teks langsung di slide">Edit teks</button><button type="button" class="pbtn" id="pp-edit" hidden>Edit plan</button><button type="button" class="pbtn" id="pp-full">Layar penuh</button><button type="button" class="pbtn amber" id="pp-print">Cetak / PDF</button><button type="button" class="pbtn" id="pp-close">Tutup</button></div>'+
    '<div class="ppt-tedit" id="pp-tbar" hidden><b>Mode edit teks</b><span>Klik judul atau teks di slide untuk mengubahnya, tekan Enter kalau sudah. Tersimpan otomatis untuk <span id="pp-tz"></span>.</span><button type="button" class="pbtn" id="pp-treset">Kembalikan teks asli slide ini</button><span id="pp-tmsg"></span></div>'+
    '<div class="ppt-main"><nav class="ppt-thumbs" id="pp-thumbs" aria-label="Daftar slide"></nav><div class="ppt-stage" id="pp-stage"></div></div>'+
    '<div class="ppt-edit" id="pp-editbox" hidden><div class="row"><b style="color:#fff">Plan berikutnya · <span id="pp-ez"></span></b><span>Satu baris = satu poin. Kosongkan lalu simpan untuk kembali ke draf otomatis.</span></div><textarea id="pp-text"></textarea><div class="row"><button type="button" class="pbtn amber" id="pp-save">Simpan plan</button><button type="button" class="pbtn" id="pp-auto">Isi dari draf otomatis</button><button type="button" class="pbtn" id="pp-cancel">Tutup editor</button><span id="pp-emsg"></span></div></div>'+
    '<div class="pprint" id="pp-print-area"></div>';
  $('pp-zona').value=SCOPE;
  $('pp-zona').addEventListener('change',async e=>{if(saveT)await savePlan(SCOPE);if(txtT)await saveTxt(SCOPE);SCOPE=e.target.value;if($('pp-tz'))$('pp-tz').textContent=SCOPE==='Toko'?'seluruh toko':SCOPE;IDX=0;refresh();if(EDIT)openEditor()});
  $('pp-prev').addEventListener('click',()=>go(IDX-1));$('pp-next').addEventListener('click',()=>go(IDX+1));
  $('pp-close').addEventListener('click',close);
  $('pp-full').addEventListener('click',()=>toggleFull($('ppt'),$('pp-full')));
  $('pp-print').addEventListener('click',printDeck);
  const ab=()=>{$('pp-anim').textContent='Animasi: '+(ANIM?'aktif':'mati')};ab();$('pp-anim').addEventListener('click',()=>{ANIM=!ANIM;ab();draw()});
  $('pp-fs-').addEventListener('click',()=>{FS=Math.max(.8,+(FS-.1).toFixed(2));draw.quiet=1;draw();draw.quiet=0});$('pp-fs+').addEventListener('click',()=>{FS=Math.min(1.4,+(FS+.1).toFixed(2));draw.quiet=1;draw();draw.quiet=0});
  $('pp-thumbs').addEventListener('click',e=>{const b=e.target.closest('button[data-i]');if(b)go(+b.dataset.i)});
  $('pp-edit').hidden=!Yt.CAN_WRITE;$('pp-tedit').hidden=!Yt.CAN_WRITE;
  $('pp-tedit').addEventListener('click',async()=>{if(TEDIT&&txtT)await saveTxt(SCOPE);TEDIT=!TEDIT;$('pp-tedit').classList.toggle('on',TEDIT);$('pp-tedit').textContent=TEDIT?'Selesai edit teks':'Edit teks';$('pp-tbar').hidden=!TEDIT;$('pp-tz').textContent=SCOPE==='Toko'?'seluruh toko':SCOPE;$('pp-tmsg').textContent='';draw.quiet=1;draw();draw.quiet=0});
  $('pp-treset').addEventListener('click',()=>{const m=TXT[SCOPE];if(m&&m[skey(IDX)]){delete m[skey(IDX)];queueTxt(true)}draw.quiet=1;draw();draw.quiet=0});
  $('pp-edit').addEventListener('click',()=>{EDIT=!EDIT;openEditor()});
  $('pp-cancel').addEventListener('click',async()=>{if(saveT)await savePlan(SCOPE);EDIT=false;openEditor()});
  $('pp-auto').addEventListener('click',()=>{_sd=scopeDef(SCOPE);$('pp-text').value=autoPlan(_sd,data(_sd))});
  $('pp-save').addEventListener('click',savePlan);
  $('pp-text').addEventListener('input',()=>{const t=$('pp-text').value;PLAN[SCOPE]=Object.assign({},PLAN[SCOPE]||{},{text:t,preview:true});clearTimeout(saveT);$('pp-emsg').textContent='Menyimpan otomatis…';const sc0=SCOPE;saveT=setTimeout(()=>savePlan(sc0),1200);if(SLIDES[IDX]&&SLIDES[IDX].t==='Plan berikutnya'){draw.quiet=1;draw();draw.quiet=0}});
  new ResizeObserver(()=>fit()).observe($('pp-stage'));
}
function openEditor(){
  const box=$('pp-editbox');box.hidden=!EDIT;$('pp-edit').textContent=EDIT?'Tutup editor':'Edit plan';
  if(EDIT){$('pp-ez').textContent=SCOPE==='Toko'?'Seluruh toko':SCOPE;_sd=scopeDef(SCOPE);const p=PLAN[SCOPE];$('pp-text').value=p&&p.text?p.text:autoPlan(_sd,data(_sd));$('pp-emsg').textContent='';go(SLIDES.findIndex(x=>x.t==='Plan berikutnya'))}
  else{const p=PLAN[SCOPE];if(p&&p.preview){if(p.saved!=null)PLAN[SCOPE]={text:p.saved,by:p.by,at:p.at};else delete PLAN[SCOPE]}draw()}
  fit();
}
async function savePlan(scArg){
  clearTimeout(saveT);saveT=null;if(typeof scArg==='string'&&scArg!==SCOPE)return;
  const Yt=Y();const t=$('pp-text').value.trim();$('pp-emsg').textContent='Menyimpan…';
  try{
    const row={store_code:Yt.STORE,dataset:'plan:'+SCOPE,rows:[{text:t,by:Yt.ME,at:new Date().toISOString()}],period:Yt.periodLabel()+' '+Yt.YC};
    const r=t?await Yt.SB.from('store_ytd_review').upsert(row,{onConflict:'store_code,dataset'}):await Yt.SB.from('store_ytd_review').delete().eq('store_code',Yt.STORE).eq('dataset','plan:'+SCOPE);
    if(r.error) throw r.error;
    if(t) PLAN[SCOPE]={text:t,by:Yt.ME,at:row.rows[0].at,saved:t}; else delete PLAN[SCOPE];
    $('pp-emsg').textContent='Tersimpan otomatis '+new Date().toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'})+'.';draw.quiet=1;draw();draw.quiet=0;
  }catch(e){$('pp-emsg').textContent='Gagal menyimpan: '+((e&&e.message)||e)}
}
/* ---------- edit teks langsung di slide (disimpan per zonasi: dataset 'txt:<zona>') ---------- */
let TXT={},TEDIT=false,txtT=null;
function planClick(sl){const pc=sl.querySelector('.plan-col');if(!pc||!Y().CAN_WRITE)return;pc.classList.add('plan-click');pc.title='Klik untuk menulis atau mengubah plan';pc.addEventListener('click',()=>{if(!EDIT){EDIT=true;openEditor()}setTimeout(()=>{const t=$('pp-text');if(t)t.focus()},50)})}
function skey(i){const t=SLIDES[i].t;let k=0;for(let j=0;j<i;j++)if(SLIDES[j].t===t)k++;return t+(k?'#'+k:'')}
function txtChange(key,ek,v,commit,sl){
  const m=TXT[SCOPE]||(TXT[SCOPE]={});const x=m[key]||(m[key]={});
  if(v)x[ek]=v;else delete x[ek];if(!Object.keys(x).length)delete m[key];
  queueTxt(commit);if(commit&&sl&&sl.isConnected)DECK.fit(sl,FS);
}
function queueTxt(now){clearTimeout(txtT);const sc0=SCOPE;$('pp-tmsg').textContent='Menyimpan otomatis…';txtT=setTimeout(()=>saveTxt(sc0),now?150:1200)}
async function saveTxt(sc){
  clearTimeout(txtT);txtT=null;sc=typeof sc==='string'?sc:SCOPE;const Yt=Y(),m=TXT[sc]||{},ds='txt:'+sc;
  try{const r=Object.keys(m).length?await Yt.SB.from('store_ytd_review').upsert({store_code:Yt.STORE,dataset:ds,rows:[{map:m,by:Yt.ME,at:new Date().toISOString()}],period:'teks presentasi'},{onConflict:'store_code,dataset'}):await Yt.SB.from('store_ytd_review').delete().eq('store_code',Yt.STORE).eq('dataset',ds);
    if(r.error)throw r.error;if($('pp-tmsg'))$('pp-tmsg').textContent='Tersimpan '+new Date().toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'})+'.'}
  catch(e){if($('pp-tmsg'))$('pp-tmsg').textContent='Gagal menyimpan: '+((e&&e.message)||e)}
}
async function loadTxt(){
  const Yt=Y();TXT={};try{const {data}=await Yt.SB.from('store_ytd_review').select('dataset,rows').eq('store_code',Yt.STORE).like('dataset','txt:%');
    (data||[]).forEach(r=>{const x=Array.isArray(r.rows)?r.rows[0]:null;if(x&&x.map)TXT[r.dataset.slice(4)]=x.map})}catch(e){}
}
async function loadPlans(){
  const Yt=Y();try{const {data}=await Yt.SB.from('store_ytd_review').select('dataset,rows').eq('store_code',Yt.STORE).like('dataset','plan:%');
    (data||[]).forEach(r=>{const k=r.dataset.slice(5);const x=Array.isArray(r.rows)?r.rows[0]:null;if(x&&x.text)PLAN[k]={text:x.text,by:x.by,at:x.at,saved:x.text}})}catch(e){}
}
function draw(){
  if(!SLIDES.length) return;
  IDX=Math.max(0,Math.min(IDX,SLIDES.length-1));
  $('pp-stage').innerHTML=SLIDES[IDX].h(IDX,SLIDES.length);
  const sl=$('pp-stage').querySelector('.slide');
  if(window.DECK){DECK.decorate(sl);DECK.meta(sl,SLIDES[IDX].sec,IDX,SLIDES.length);DECK.ed.apply(sl,(TXT[SCOPE]||{})[skey(IDX)]);planClick(sl);if(TEDIT){const k=skey(IDX);DECK.ed.on(sl,(ek,v,c)=>txtChange(k,ek,v,c,sl))}DECK.fit(sl,FS);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{if(sl.isConnected)DECK.fit(sl,FS)});if(ANIM&&!draw.quiet&&!TEDIT){sl.classList.add('anim','enter');DECK.tag(sl);const f=F();DECK.countUp(sl,{rp:f.rp,pct:f.pct,sg:v=>f.sg(v),fu:f.fu,bsz:f.bsz});if(SLIDES[IDX].fx==='confetti')setTimeout(()=>DECK.confetti(sl),900)}}
  $('pp-count').textContent=(IDX+1)+' / '+SLIDES.length;
  $('pp-prev').disabled=IDX===0;$('pp-next').disabled=IDX===SLIDES.length-1;
  $('pp-thumbs').innerHTML=SLIDES.map((s,i)=>'<button type="button" data-i="'+i+'" aria-current="'+(i===IDX)+'"><b>'+(i+1)+'. '+s.t+'</b>'+F().esc(s.sec||'')+'</button>').join('');
  $('pp-per').textContent=Y().periodLabel()+' '+Y().YC+' vs '+Y().YL;
  fit();
}
function fit(){const st=$('pp-stage');if(!st)return;const sl=st.querySelector('.slide');if(!sl)return;const k=Math.min((st.clientWidth-32)/1280,(st.clientHeight-32)/720);sl.style.transform='translate(-50%,-50%) scale('+Math.max(.1,k)+')'}
function go(i){IDX=i;draw()}
function refresh(){build();draw();ensureItems()}
function ensureItems(){if(Y().IT){ITEMS_READY=true;return}Y().loadItems().then(()=>{ITEMS_READY=true;if(OPEN){build();draw()}}).catch(()=>{})}
async function open(){
  if(!Y()||!Y().M) return;
  OPEN=true;document.body.classList.add('noscroll');$('ppt').hidden=false;shell();await Promise.all([loadPlans(),loadTxt()]);refresh();
}
function close(){if(txtT)saveTxt(SCOPE);OPEN=false;EDIT=false;TEDIT=false;if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});{const el=$('ppt');el.classList.remove('focus');const h=el.querySelector('.focus-hint');if(h)h.remove()}$('ppt').hidden=true;document.body.classList.remove('noscroll')}
async function printDeck(){
  const btn=$('pp-print');btn.disabled=true;btn.textContent='Menyiapkan…';
  try{await Y().loadItems();build()}catch(e){}
  $('pp-print-area').innerHTML=SLIDES.map((s,i)=>s.h(i,SLIDES.length)).join('');
  if(window.DECK){const pa=$('pp-print-area');pa.style.cssText='display:block;position:fixed;left:-30000px;top:0';pa.querySelectorAll('.slide').forEach((x,j)=>{DECK.decorate(x);DECK.meta(x,SLIDES[j]&&SLIDES[j].sec,j,SLIDES.length);if(SLIDES[j])DECK.ed.apply(x,(TXT[SCOPE]||{})[skey(j)]);DECK.fit(x,FS)});pa.style.cssText=''}
  document.body.classList.add('printing-ppt');let ps=document.getElementById('pp-page');if(!ps){ps=document.createElement('style');ps.id='pp-page';document.head.appendChild(ps)}ps.textContent='@page{size:1280px 720px;margin:0}';
  const done=()=>{document.body.classList.remove('printing-ppt');const ps2=document.getElementById('pp-page');if(ps2)ps2.textContent='';btn.disabled=false;btn.textContent='Cetak / PDF';window.removeEventListener('afterprint',done)};
  window.addEventListener('afterprint',done);
  setTimeout(()=>{window.print();setTimeout(done,1500)},300);
}
document.addEventListener('keydown',e=>{if(!OPEN||e.target.closest('textarea,input,select,[contenteditable]'))return;
  if(e.key==='ArrowRight'||e.key==='PageDown'||e.key===' '){e.preventDefault();if(IDX<SLIDES.length-1)go(IDX+1)}
  else if(e.key==='ArrowLeft'||e.key==='PageUp'){e.preventDefault();if(IDX>0)go(IDX-1)}
  else if(e.key==='Escape'&&!document.fullscreenElement){const el=$('ppt');if(el.classList.contains('focus')){el._exitFocus?el._exitFocus():el.classList.remove('focus')}else close()}});
$('open-ppt').addEventListener('click',open);
window.YTD_PPT={isOpen:()=>OPEN,refresh:()=>{if(OPEN)refresh()}};
})();
