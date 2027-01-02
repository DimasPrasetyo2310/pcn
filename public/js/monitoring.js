// Monitoring Sales Bulanan, MITRA10 Percetakan Negara (10005). Membaca dan menulis tabel store_daily dan store_day_category di Supabase.
(function(){
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const STORE='10005';
const nf=new Intl.NumberFormat('id-ID');
const dec=(n,d)=>n.toFixed(d).replace('.',',');
const rp=n=>n>=1e9?'Rp '+dec(n/1e9,2)+' M':'Rp '+dec(n/1e6,1)+' jt';
const jt=n=>dec(n/1e6,1)+' jt';
const fu=n=>Math.round(n).toLocaleString('id-ID');
const sel=n=>Math.round(n)<0?'<span class="negbox">−'+fu(Math.abs(n))+'</span>':fu(n);
const lyp=(a,l)=>{const v=(a/l-1)*100;return Math.round(v*10)/10<0?'<span class="negbox">−'+dec(Math.abs(v),1)+'%</span>':'<span class="posbox">▲ '+dec(v,1)+'%</span>'};
const sum=a=>a.reduce((x,y)=>x+y,0);
const pad=n=>String(n).padStart(2,'0');
const MON=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const fd=iso=>{const p=iso.split('-');return (+p[2])+' '+MON[+p[1]-1]};
const fdy=iso=>fd(iso)+' '+iso.slice(0,4);
const CUTOFF_JAM=2;
/* Khusus event Late Nite Sales 28-29 Nov 2026: sampai 29 Nov jam 05.00 WIB, penjualan tanggal 29 digabung ke 28 (total kemarin + hari ini) dan tanggal 29 dihitung dari 0 lagi mulai jam 05.00 */
const EVT_FROM=Date.UTC(2026,10,28,17,0), EVT_TO=Date.UTC(2026,10,28,22,0);
const evtActive=()=>{const n=Date.now();return n>=EVT_FROM&&n<EVT_TO};
const reportDay=()=>{const d=new Date(Date.now()-(evtActive()?5:CUTOFF_JAM)*36e5);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const todayISO=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const addDays=(iso,n)=>new Date(Date.parse(iso+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const title=s=>s.toLowerCase().replace(/(^|\s)\S/g,c=>c.toUpperCase());

let DATA={D:[],C:[],B:[]};
let KB=new Map(), LYD=new Map(), LYC=new Map(), PH=new Map(), BM=new Map();
let skipPartial=false; let BRD=null, LASTTG=null, LASTK=[];
let from='',to='';

const allDates=()=>DATA.D.map(x=>x.d).sort();
function presetRange(p){
  const ds=allDates(); if(!ds.length) return ['',''];
  const mn=ds[0], mx=ds[ds.length-1];
  if(p==='7') return [addDays(mx,-6)<mn?mn:addDays(mx,-6),mx];
  if(p==='month') return [mx.slice(0,7)+'-01'<mn?mn:mx.slice(0,7)+'-01',mx];
  return [mn,mx];
}
function setRange(a,b){from=a;to=b;$('from').value=a;$('to').value=b;render()}
function showMsg(text,kind){const m=$('msg');m.hidden=!text;m.className='msg '+kind;m.textContent=text}

/* ---------- Ikon, sparkline, ring ---------- */
const ICON={
  traffic:'<circle cx="9" cy="8" r="3.2"/><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><circle cx="17" cy="9" r="2.4"/><path d="M17.5 14c2.2.3 3.5 2 3.5 4.5"/>',
  invoice:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  target:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>',
  basket:'<path d="M3 9h18l-2 11H5z"/><path d="M8 9l3-5M16 9l-3-5"/>',
  sales:'<path d="M4 18l5-6 4 3 7-9"/><path d="M15 6h5v5"/>'
};
const ic=k=>`<span class="ic"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg></span>`;
function spark(vals){
  if(vals.length<2) return '';
  const w=200,h=44,p=6,mn=Math.min(...vals),mx=Math.max(...vals),n=vals.length;
  const x=i=>p+i*(w-2*p)/(n-1), y=v=>h-p-((v-mn)/((mx-mn)||1))*(h-2*p);
  const pts=vals.map((v,i)=>x(i).toFixed(1)+','+y(v).toFixed(1)).join(' ');
  const lx=x(n-1),ly=y(vals[n-1]);
  return `<div class="sp"><svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><polygon points="${p},${h} ${pts} ${lx},${h}" fill="var(--spark)" opacity=".14"/><polyline points="${pts}" fill="none" stroke="var(--spark)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg><i class="dot" style="left:${(lx/w*100).toFixed(2)}%;top:${(ly/h*100).toFixed(2)}%"></i></div>`;
}
function ring(pct){
  const r=20,c=2*Math.PI*r,o=c*(1-Math.max(0,Math.min(pct,1)));
  return `<svg class="ring" viewBox="0 0 52 52" width="52" height="52" aria-hidden="true"><circle cx="26" cy="26" r="${r}" fill="none" stroke="var(--grid)" stroke-width="6"/><circle cx="26" cy="26" r="${r}" fill="none" stroke="var(--accent)" stroke-width="6" stroke-linecap="round" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${o.toFixed(2)}" transform="rotate(-90 26 26)"/></svg>`;
}
const CKBLN=m=>['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'][m-1];
const kpiHTML=k=>`<div class="kpi${k.hero?' hero':''}${k.be?' be':''}" data-kpi="${k.key}" tabindex="0" title="Klik untuk rincian per hari"><div class="kh">${ic(k.i)}<span class="l">${k.l}</span></div><div class="vrow"><span class="v">${k.v}</span>${k.extra||''}</div><span class="s">${k.s}</span>${k.sp?spark(k.sp):''}${k.ly||''}<div class="pk">${k.pk}</div></div>`;

/* ---------- Budget dan pembanding tahun lalu ---------- */
const lyDate=d=>(+d.slice(0,4)-1)+d.slice(4);
const dim=(y,m)=>new Date(Date.UTC(y,m,0)).getUTCDate();
const monthBudget=(y,m,cat)=>{let t=0;BM.forEach((v,k)=>{const p=k.split('|');if(+p[0]===y&&+p[1]===m&&(!cat||p[2]===cat))t+=v});return t};
function dayShare(d){
  const p=PH.get(d); if(p!=null) return p;
  const pre=d.slice(0,7); for(const k of PH.keys()) if(k.slice(0,7)===pre) return 0;
  return 1/dim(+d.slice(0,4),+d.slice(5,7));
}
const budgetDay=(d,cat)=>monthBudget(+d.slice(0,4),+d.slice(5,7),cat)*dayShare(d);
function dlt(c,l,o){
  if(!l) return '';
  o=o||{};
  const v=o.pts?(c-l)*100:(c/l-1)*100, up=v>=0;
  return `<div class="ly"><b class="${up?'up':'dn'}">${up?'▲':'▼'} ${dec(Math.abs(v),1)}${o.pts?' poin':'%'}</b> <span>vs ${lyYear(o.d)} · ${o.txt}</span></div>`;
}
const lyYear=d=>d?(+d.slice(0,4)-1):'';
const ZONA={'FLOORING AND WALL':1,'APPLIANCES':3,'BATHROOM':2,'ELECTRICAL AND LIGHTING':3,'HOUSEWARE & HOBBIES':3,'KITCHEN':3,'MISCELLANEOUS':3,'BUILDING MATERIAL':4,'DOORS AND WINDOWS':4,'HARDWARE':4,'PAINT AND SUNDRIES':5,'PLUMBING':2,'TOOLS':5};
const zn=c=>ZONA[String(c).toUpperCase()]||99;
const peakOf=(rows,f)=>rows.reduce((b,r)=>f(r)>f(b)?r:b,rows[0]);
const eff=r=>r.cin?r.tr/r.cin:0, bsk=r=>r.tr?r.sx/r.tr:0;

function niceMax(v){const st=[10,20,25,50,100,200,250,500,1000].map(x=>x*1e6);for(const s of st){if(v<=s*5)return [Math.ceil(v/s)*s,s]}return [Math.ceil(v/1e9)*1e9,1e9]}
function niceCount(v){for(const s of [10,20,50,100,200,500,1000,2000,5000,10000]){if(v/s<=5)return [Math.ceil(v/s)*s,s]}return [Math.ceil(v/10000)*10000,10000]}
const roundTop=(x,y,w,h,r)=>{r=Math.min(r,h/2,w/2);return `M${x},${y+h}V${y+r}Q${x},${y} ${x+r},${y}H${x+w-r}Q${x+w},${y} ${x+w},${y+r}V${y+h}Z`};

function renderKpis(rows){
  LASTK=rows;
  const n=rows.length, cin=sum(rows.map(d=>d.cin)), trn=sum(rows.map(d=>d.tr)), nav=sum(rows.map(d=>d.sx));
  const pc=peakOf(rows,r=>r.cin), pt=peakOf(rows,r=>r.tr), pe=peakOf(rows,eff), pb=peakOf(rows,bsk), ps=peakOf(rows,r=>r.sx);
  const e=cin?trn/cin:0;
  const pr=rows.map(r=>[r,LYD.get(lyDate(r.d))]).filter(x=>x[1]);
  let L=null;
  if(pr.length){const c=pr.map(x=>x[0]),l=pr.map(x=>x[1]);
    L={cin:[sum(c.map(x=>x.cin)),sum(l.map(x=>x.cin))],tr:[sum(c.map(x=>x.tr)),sum(l.map(x=>x.tr))],nav:[sum(c.map(x=>x.sx)),sum(l.map(x=>x.sx))],d:rows[0].d,full:pr.length===rows.length};
    L.e=[L.cin[0]?L.tr[0]/L.cin[0]:0,L.cin[1]?L.tr[1]/L.cin[1]:0];L.b=[L.tr[0]?L.nav[0]/L.tr[0]:0,L.tr[1]?L.nav[1]/L.tr[1]:0];}
  const D=(k,f,o)=>L?dlt(L[k][0],L[k][1],Object.assign({d:L.d,txt:f(L[k][1])},o||{})):'';
  // Best estimate (BE): sales exclude MTD ÷ hari berjalan × jumlah hari dalam bulan (bulan mengikuti tanggal akhir rentang)
  const lastD=rows[rows.length-1].d, ym=lastD.slice(0,7), dayN=+lastD.slice(8,10), dim=new Date(+ym.slice(0,4),+ym.slice(5,7),0).getDate();
  const mtdRows=DATA.D.filter(x=>x.d.slice(0,7)===ym&&x.d<=lastD).sort((x,y)=>x.d<y.d?-1:1);
  const mtd=sum(mtdRows.map(x=>x.sx)), beV=dayN?mtd/dayN*dim:0;
  let cum=0; const beSp=mtdRows.map(x=>{cum+=x.sx;return cum/(+x.d.slice(8,10))*dim});
  $('kpis').innerHTML=[
    {key:'cin',i:'traffic',l:'Traffic',v:nf.format(cin),s:'pengunjung masuk · rata-rata '+nf.format(Math.round(cin/n))+' per hari',sp:rows.map(d=>d.cin),ly:D('cin',nf.format),pk:'Tertinggi '+fd(pc.d)+' · '+nf.format(pc.cin)},
    {key:'tr',i:'invoice',l:'Invoice',v:nf.format(trn),s:'rata-rata '+nf.format(Math.round(trn/n))+' per hari',sp:rows.map(d=>d.tr),ly:D('tr',nf.format),pk:'Tertinggi '+fd(pt.d)+' · '+nf.format(pt.tr)},
    {key:'e',i:'target',l:'Efektivitas traffic',v:cin?dec(e*100,1)+'%':'–',extra:ring(e),s:'invoice ÷ traffic',sp:rows.map(eff),ly:D('e',v=>dec(v*100,1)+'%',{pts:1}),pk:'Tertinggi '+fd(pe.d)+' · '+dec(eff(pe)*100,1)+'%'},
    {key:'b',i:'basket',l:'Basket size',v:trn?rp(nav/trn):'–',s:'sales ÷ invoice',sp:rows.map(bsk),ly:D('b',rp),pk:'Tertinggi '+fd(pb.d)+' · '+rp(bsk(pb))},
    {key:'nav',hero:1,i:'sales',l:'Sales',v:rp(nav),s:'exclude tax · '+rp(nav/n)+' per hari',sp:rows.map(d=>d.sx),ly:D('nav',rp),pk:'Tertinggi '+fd(ps.d)+' · '+rp(ps.sx)},
    {key:'be',be:1,i:'target',l:'BE (Best estimate)',v:rp(beV),s:'sales MTD '+rp(mtd)+' ÷ '+dayN+' hari × '+dim+' hari',sp:beSp.length>1?beSp:null,pk:'Proyeksi akhir '+CKBLN(+ym.slice(5,7))+' '+ym.slice(0,4)}
  ].map(kpiHTML).join('');
  $('lyNote').hidden=!(L&&!L.full);
  if(L&&!L.full)$('lyNote').textContent='Pembanding tahun lalu hanya tersedia untuk '+pr.length+' dari '+rows.length+' hari pada rentang ini; selisih dihitung untuk hari yang ada pembandingnya saja.';
}
const DIMS=[['source','dimSrc','Source Type Name'],['typebrand','dimTb','Master Type Brand']];
let DIMD=[];
function renderDims(rows){
  const set=new Set(rows.map(r=>r.d)), lyset=new Set(rows.map(r=>lyDate(r.d)));
  DIMS.forEach(([dim,id,label])=>{
    const cur={},ly={};
    DIMD.forEach(r=>{if(r.dim!==dim)return;if(set.has(r.d))cur[r.v]=(cur[r.v]||0)+r.s;else if(lyset.has(r.d))ly[r.v]=(ly[r.v]||0)+r.s});
    const ks=[...new Set([...Object.keys(cur),...Object.keys(ly)])].map(k=>({k,a:cur[k]||0,l:ly[k]||0})).filter(x=>Math.round(x.a)||Math.round(x.l)).sort((x,y)=>y.a-x.a||y.l-x.l);
    if(!ks.length){$(id).innerHTML='<div class="empty">Belum ada data. Unggah laporan detail penjualan (periode ini dan tahun lalu) lewat tombol Unggah.</div>';return}
    const A=sum(ks.map(x=>x.a)),L=sum(ks.map(x=>x.l));
    const gr=(x,y)=>y?lyp(x,y):(x?'<span class="posbox">Baru</span>':'–');
    const trs=ks.map(x=>`<tr><td>${esc(x.k)}</td><td class="r num">${fu(x.a)}</td><td class="r num">${A?dec(x.a/A*100,1)+'%':'–'}</td><td class="r num">${x.l?fu(x.l):'–'}</td><td class="r num">${L?dec(x.l/L*100,1)+'%':'–'}</td><td class="r num">${sel(x.a-x.l)}</td><td class="r num">${gr(x.a,x.l)}</td></tr>`).join('');
    $(id).innerHTML=`<div class="tbl"><table class="tgt dimt"><thead><tr><th>${label}</th><th class="r">Actual</th><th class="r">Kontribusi</th><th class="r">Tahun lalu</th><th class="r">Kontribusi LY</th><th class="r">Selisih</th><th class="r">Growth</th></tr></thead><tbody>${trs}</tbody><tfoot><tr><td>Total</td><td class="r num">${fu(A)}</td><td class="r num">100%</td><td class="r num">${L?fu(L):'–'}</td><td class="r num">${L?'100%':'–'}</td><td class="r num">${L?sel(A-L):'–'}</td><td class="r num">${L?lyp(A,L):'–'}</td></tr></tfoot></table></div>`;
  });
}

let TGS={k:-1,dir:1},TGROWS=null;
function renderTarget(rows){
  TGROWS=rows;
  const box=$('tg');
  if(!rows.length){$('tgPeriod').textContent='';box.innerHTML='<div class="empty">Tidak ada data pada rentang tanggal ini.</div>';return}
  $('tgPeriod').textContent=fdy(rows[0].d)+' – '+fdy(rows[rows.length-1].d)+' · '+rows.length+' hari';
  const dates=rows.map(r=>r.d), set=new Set(dates);
  const cats=[...new Set([...[...BM.keys()].map(k=>k.split('|')[2]),...DATA.C.filter(c=>set.has(c[0])).map(c=>c[1])])];
  const bud={},act={},lyc={};
  cats.forEach(c=>{bud[c]=0;act[c]=0;lyc[c]=0});
  dates.forEach(d=>cats.forEach(c=>{bud[c]+=budgetDay(d,c)}));
  DATA.C.forEach(c=>{if(set.has(c[0]))act[c[1]]=(act[c[1]]||0)+c[2]});
  dates.forEach(d=>cats.forEach(c=>{lyc[c]+=LYC.get(lyDate(d)+'|'+c)||0}));
  const bTot=sum(Object.values(bud));
  LASTTG={set,dates,bud,act,lyc};
  if(!bTot){box.innerHTML='<div class="empty">Belum ada budget untuk bulan pada rentang ini. Unggah file Budget (sheet "budget 1 tahun" dan "budget daily").</div>';return}
  const nav=sum(rows.map(r=>r.sx));
  const last=dates[dates.length-1], y=+last.slice(0,4), m=+last.slice(5,7), mk=last.slice(0,7);
  const mTarget=monthBudget(y,m);
  const mtd=sum(DATA.D.filter(r=>r.d.slice(0,7)===mk&&r.d<=last).map(r=>r.sx));
  const done=Math.max(...DATA.D.filter(r=>r.d.slice(0,7)===mk).map(r=>+r.d.slice(8)));
  const left=dim(y,m)-done;
  const mdates=[];for(let i=1;i<=+last.slice(8);i++)mdates.push(mk+'-'+pad2(i));
  const mset=new Set(mdates), budM={},actM={},lycM={};
  cats.forEach(c=>{budM[c]=0;actM[c]=0;lycM[c]=0});
  mdates.forEach(d=>cats.forEach(c=>{budM[c]+=budgetDay(d,c);lycM[c]+=LYC.get(lyDate(d)+'|'+c)||0}));
  DATA.C.forEach(c=>{if(mset.has(c[0]))actM[c[1]]=(actM[c[1]]||0)+c[2]});
  const ach=nav/bTot, cls=ach>=1?'good':ach>=.9?'warn':'crit';
  const need=left>0&&mTarget>mtd?(mTarget-mtd)/left:0;
  const lySum=sum(dates.map(d=>(LYD.get(lyDate(d))||{sx:0}).sx));
  const tile=(l,v,s,k)=>`<div class="tg-t${k?' sum':''}"${k?` data-sum="${k}" tabindex="0" role="button" title="Klik untuk rincian per hari"`:''}><span class="l">${l}</span><span class="v">${v}</span><span class="s">${s}</span></div>`;
  const base=(a,b)=>(bud[b]||act[b])-(bud[a]||act[a]);
  const flat=TGS.k>=1;
  let list=cats.filter(c=>zn(c)<99&&(bud[c]>0||act[c]>0)).sort((a,b)=>(zn(a)-zn(b))*(TGS.k===0?TGS.dir:1)||base(a,b));
  if(flat){
    const V=c=>{const a=act[c]||0,b=bud[c]||0,l=lyc[c]||0,aM=actM[c]||0,bM=budM[c]||0,lM=lycM[c]||0;
      return [zn(c),title(c),b||null,a,b?a/b:null,b?a-b:null,l||null,l?a/l:null,bM||null,aM,bM?aM/bM:null,bM?aM-bM:null,lM||null,lM?aM/lM:null,lM?aM-lM:null][TGS.k]};
    list=list.map(c=>[c,V(c)]).sort((x,y)=>{const p=x[1],q=y[1];if(p==null||q==null)return p==null&&q==null?base(x[0],y[0]):p==null?1:-1;
      const r=typeof p==='string'?p.localeCompare(q,'id'):p-q;return r*TGS.dir||base(x[0],y[0])}).map(x=>x[0]);
  }
  const zcount={};list.forEach(c=>{zcount[zn(c)]=(zcount[zn(c)]||0)+1});let zprev=null;
  const cell=(a,b,l,z)=>{const pc=b?a/b:null,cl=pc==null?'':pc>=1?'good':pc>=.9?'warn':'crit';return `<td class="r num">${b?fu(b):'–'}</td><td class="r num">${fu(a)}</td><td class="c num">${pc==null?'–':`<span class="pill ${cl}">${dec(pc*100,1)}%</span>`}</td>${z||''}<td class="r num">${b?sel(a-b):'–'}</td><td class="r num">${l?fu(l):'–'}</td><td class="r num">${l?lyp(a,l):'–'}</td>`};
  const mcell=(a,b,l,z)=>cell(a,b,l,z).replace('<td class="r num">','<td class="r num msep">')+`<td class="r num">${l?sel(a-l):'–'}</td>`;
  const zA=(x,sm)=>{const zs=list.filter(c=>zn(c)===x),a=sum(zs.map(c=>(sm?actM:act)[c]||0)),b=sum(zs.map(c=>(sm?budM:bud)[c]||0)),pc=b?a/b:null,cl=pc==null?'':pc>=1?'good':pc>=.9?'warn':'crit';return pc==null?'–':`<span class="pill ${cl}">${dec(pc*100,1)}%</span>`};
  const mx=(x,z)=>mcell(actM[x]||0,budM[x]||0,lycM[x]||0,z), msum=zs=>mcell(sum(zs.map(x=>actM[x]||0)),sum(zs.map(x=>budM[x]||0)),sum(zs.map(x=>lycM[x]||0)));
  const trs=list.map((c,i)=>{
    const first=flat||zn(c)!==zprev;zprev=zn(c);
    const last=!flat&&(i===list.length-1||zn(list[i+1])!==zn(c));
    const zs=list.filter(x=>zn(x)===zn(c));
    const sub=last?`<tr class="zt"><td>Total ${zn(c)<99?'Zona '+zn(c):'lainnya'}</td>${cell(sum(zs.map(x=>act[x]||0)),sum(zs.map(x=>bud[x]||0)),sum(zs.map(x=>lyc[x]||0)))}${msum(zs)}</tr>`:'';
    const a=act[c]||0,b=bud[c]||0,pc=b?a/b:null,cl=pc==null?'':pc>=1?'good':pc>=.9?'warn':'crit',l=lyc[c];
    return `<tr data-cat="${esc(c)}" tabindex="0" title="Klik untuk rincian master brand"${first&&!flat?' class="zs"':''}>${first?`<td class="zona z${zn(c)}" rowspan="${flat?1:zcount[zn(c)]+1}">${zn(c)<99?'Zona '+zn(c):'–'}</td>`:''}<td class="cat">${esc(title(c))}</td><td class="r num">${b?fu(b):'–'}</td><td class="r num">${fu(a)}</td><td class="c num">${pc==null?'–':`<span class="pill ${cl}">${dec(pc*100,1)}%</span>`}</td>${first?`<td class="zach z${zn(c)}" rowspan="${flat?1:zcount[zn(c)]+1}">${zA(zn(c),0)}</td>`:''}<td class="r num">${b?sel(a-b):'–'}</td><td class="r num">${l?fu(l):'–'}</td><td class="r num">${l?lyp(a,l):'–'}</td>${mx(c,first?`<td class="zach z${zn(c)}" rowspan="${flat?1:zcount[zn(c)]+1}">${zA(zn(c),1)}</td>`:'')}</tr>${sub}`}).join('');
  const aT=sum(list.map(c=>act[c]||0)), bT=sum(list.map(c=>bud[c]||0)), lT=sum(list.map(c=>lyc[c]||0));
  const dsum=(dim,val,ds)=>sum(DIMD.filter(z=>z.dim===dim&&z.v===val&&ds.has(z.d)).map(z=>z.s));
  const lyset=new Set(dates.map(lyDate)), hasDim=DIMD.some(z=>set.has(z.d)&&z.dim==='source');
  const pjA=dsum('source','Sales Project',set), pjB=sum(dates.map(d=>(KB.get(d)||{}).pj||0));
  const pbA=dsum('typebrand','Private Brand',set), pbL=dsum('typebrand','Private Brand',lyset);
  const pjCard=hasDim?tile('Sales Project · kontribusi',(nav?dec(pjA/nav*100,1):'0,0')+'%',rp(pjA)+(pjB?' vs budget '+rp(pjB)+' ('+dec(pjA/pjB*100,1)+'%)':' · budget belum ada'),'pj'):tile('Sales Project','–','Unggah laporan detail penjualan','pj');
  const pbCard=hasDim?(pbL?tile('Private Brand vs '+lyYear(dates[0]),(pbA/pbL-1>=0?'▲ ':'▼ ')+dec(Math.abs(pbA/pbL-1)*100,1)+'%',rp(pbA)+' vs '+rp(pbL)+' tahun lalu · kontribusi '+(nav?dec(pbA/nav*100,1):'0,0')+'%','pb'):tile('Private Brand',rp(pbA),'kontribusi '+(nav?dec(pbA/nav*100,1):'0,0')+'% · data tahun lalu belum ada','pb')):tile('Private Brand','–','Unggah laporan detail penjualan','pb');
  box.innerHTML=`<div class="tbl"><table class="tgt"><thead><tr class="grp"><th colspan="2"></th><th colspan="7" class="r">Periode terpilih</th><th colspan="8" class="r msep">MTD · 1 – ${fd(last)}</th></tr><tr><th data-tg="0">Zonasi</th><th data-tg="1">Kategori</th><th data-tg="2" class="r">Budget periode</th><th data-tg="3" class="r">Actual</th><th data-tg="4" class="c">Achievement</th><th class="c">Ach zona</th><th data-tg="5" class="r">Selisih</th><th data-tg="6" class="r">Tahun lalu</th><th data-tg="7" class="r">vs tahun lalu</th><th data-tg="8" class="r msep">Budget MTD</th><th data-tg="9" class="r">Actual MTD</th><th data-tg="10" class="c">Achievement MTD</th><th class="c">Ach zona MTD</th><th data-tg="11" class="r">Selisih MTD</th><th data-tg="12" class="r">MTD tahun lalu</th><th data-tg="13" class="r">vs tahun lalu</th><th data-tg="14" class="r">Selisih vs tahun lalu MTD</th></tr></thead><tbody>${trs}</tbody>
  <tfoot><tr><td colspan="2">Total</td><td class="r num">${fu(bT)}</td><td class="r num">${fu(aT)}</td><td class="r num">${bT?dec(aT/bT*100,1)+'%':'–'}</td><td class="r num"></td><td class="r num">${sel(aT-bT)}</td><td class="r num">${lT?fu(lT):'–'}</td><td class="r num">${lT?lyp(aT,lT):'–'}</td>${mcell(sum(list.map(c=>actM[c]||0)),sum(list.map(c=>budM[c]||0)),sum(list.map(c=>lycM[c]||0)),'<td class="r num"></td>')}</tr></tfoot></table></div>`;
  tgMark();
}
function tgMark(){
  const box=$('tg');box.querySelectorAll('th[data-tg]').forEach(th=>{const i=+th.dataset.tg;th.tabIndex=0;th.title='Klik untuk mengurutkan';
    if(i===TGS.k)th.setAttribute('aria-sort',TGS.dir>0?'ascending':'descending');else th.removeAttribute('aria-sort')});
}
function tgSort(i){
  const txt=i<=1; // kolom teks: naik dulu; kolom angka: terbesar dulu
  const first=txt?1:-1;
  if(TGS.k!==i)TGS={k:i,dir:first};else if(TGS.dir===first)TGS={k:i,dir:-first};else TGS={k:-1,dir:1};
  const sc=box=>box&&box.scrollLeft, tb=$('tg').querySelector('.tbl'), l=tb?tb.scrollLeft:0;
  renderTarget(TGROWS);
  const nb=$('tg').querySelector('.tbl');if(nb)nb.scrollLeft=l;
  const th=$('tg').querySelector('th[data-tg="'+i+'"]');if(th&&TGS.k===i)th.focus({preventScroll:true});
}
function renderRows(rows){
  $('rows').innerHTML=rows.map(d=>{
    return `<tr><td class="num">${fdy(d.d)}</td><td class="r num">${nf.format(d.cin)}</td><td class="r num">${nf.format(d.cout)}</td><td class="r num">${nf.format(d.tr)}</td><td class="r num">${d.cin?dec(d.tr/d.cin*100,1)+'%':'–'}</td><td class="r num">${d.tr?jt(d.nav/d.tr):'–'}</td></tr>`}).join('');
  const cin=sum(rows.map(d=>d.cin)),trn=sum(rows.map(d=>d.tr)),nav=sum(rows.map(d=>d.nav));
  $('foot').innerHTML=`<tr><td>Total</td><td class="r num">${nf.format(cin)}</td><td class="r num">${nf.format(sum(rows.map(d=>d.cout)))}</td><td class="r num">${nf.format(trn)}</td><td class="r num">${cin?dec(trn/cin*100,1)+'%':'–'}</td><td class="r num">${trn?jt(nav/trn):'–'}</td></tr>`;
}
let tgR={from:null,to:null};
function tgRows(base){
  if(!tgR.from&&!tgR.to) return base;
  let r=DATA.D.filter(x=>(!tgR.from||x.d>=tgR.from)&&(!tgR.to||x.d<=tgR.to)).sort((a,b)=>a.d<b.d?-1:1);
  return r;
}
function render(){
  try{renderCk()}catch(e){}
  let rows=DATA.D.filter(x=>x.d>=from&&x.d<=to).sort((a,b)=>a.d<b.d?-1:1);
  document.querySelectorAll('.chip').forEach(c=>{const r=presetRange(c.dataset.p);c.setAttribute('aria-pressed',String(r[0]===from&&r[1]===to))});
  const ds=allDates();
  if(ds.length){$('from').min=$('to').min=$('tgFrom').min=$('tgTo').min=ds[0];$('from').max=$('to').max=$('tgFrom').max=$('tgTo').max=ds[ds.length-1]}
  {const td=todayISO();if(td>$('tgTo').max)$('tgFrom').max=$('tgTo').max=td}
  $('tgFrom').value=tgR.from||from;$('tgTo').value=tgR.to||to;
  $('tgToday').setAttribute('aria-pressed',String($('tgFrom').value===todayISO()&&$('tgTo').value===todayISO()));$('tgSync').hidden=!(tgR.from||tgR.to);
  renderTarget(tgRows(rows));
  if(!rows.length){
    $('period').textContent='Tidak ada data pada rentang ini';
    $('kpis').innerHTML='<div class="card empty">Tidak ada data pada rentang tanggal ini. Ubah tanggal atau unggah database.</div>';
    ['dimSrc','dimTb','rows','foot'].forEach(i=>$(i).innerHTML='');
    return;
  }
  $('period').textContent=`${fdy(rows[0].d)} – ${fdy(rows[rows.length-1].d)} · ${rows.length} hari`;
  renderKpis(rows);renderDims(rows);renderWa();renderRows(rows);
}

/* ---------- Unggah database ke Supabase ---------- */
function serialToISO(n){return new Date(Math.round((n-25569)*864e5)).toISOString().slice(0,10)}
function toISO(v){
  if(typeof v==='number') return serialToISO(v);
  if(v instanceof Date) return v.toISOString().slice(0,10);
  if(typeof v==='string'){
    let m=v.match(/^(\d{4})-(\d{2})-(\d{2})/); if(m) return m[1]+'-'+m[2]+'-'+m[3];
    m=v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/); if(m){const y=+m[3]<100?2000+ +m[3]:+m[3];return y+'-'+pad(+m[2])+'-'+pad(+m[1])}
  }
  return null;
}
window.__parseSheet=(f,sh,sn)=>parseSheet(f,sh,sn); // untuk tes otomatis
function parseSheet(f,sh,sn){
  const rows=XLSX.utils.sheet_to_json(sh,{header:1,raw:true,defval:null});
  const src=f.name+' / '+sn;
  const ph=rows.slice(0,5).findIndex(r=>r&&r.some(x=>/^is\s*pareto\s*$/i.test(String(x==null?'':x).trim())));
  if(ph>=0){
    const ip=rows[ph].findIndex(x=>/^is\s*pareto\s*$/i.test(String(x==null?'':x).trim())), seen=new Map();
    rows.slice(ph+1).forEach(r=>{if(!r)return;const mn=String(r[0]==null?'':r[0]).trim().replace(/\.0+$/,'');if(!/^\d{8,16}$/.test(mn))return;
      const fl=String(r[ip]==null?'':r[ip]).trim(); if(!/pareto/i.test(fl)||/^(non|bukan|tidak)/i.test(fl))return;
      seen.set(mn,typeof r[1]==='number'?Math.round(r[1]):null)});
    if(!seen.size) throw new Error('tidak ada member pareto yang terbaca (kolom pertama nomor member, kolom IS PARETO terisi PARETO)');
    return {kind:'pareto',name:src,rows:[...seen].map(([mn,a])=>({store_code:STORE,member_no:mn,ref_amount:a}))};
  }
  let h=rows.findIndex(r=>r&&r[0]==='Date'&&r.some(x=>String(x).trim()==='Sales Exclude Tax (NAV)'));
  if(h>=0){
    const hd=rows[h].map(x=>String(x==null?'':x).trim());
    const ix=n=>{const i=hd.indexOf(n);if(i<0)throw new Error('kolom "'+n+'" tidak ada');return i};
    const c={nav:ix('Sales Exclude Tax (NAV)'),tr:ix('Total Transaction (NAV)'),ffc:ix('Sales Exclude Tax (FFC)'),ffct:ix('Total Transaction (FFC)'),cin:ix('Total Counter In'),cout:ix('Total Counter Out')};
    const is=hd.indexOf('Store No (NAV)'), out=[]; let other=0;
    rows.slice(h+1).forEach(r=>{const d=toISO(r[0]);if(!d||typeof r[c.nav]!=='number')return;
      if(is>=0&&r[is]!=null&&String(r[is]).trim()!==STORE){other++;return}
      out.push({store_code:STORE,sale_date:d,nav_sales:Math.round(r[c.nav]),nav_trx:+r[c.tr]||0,ffc_sales:Math.round(+r[c.ffc]||0),ffc_trx:+r[c.ffct]||0,counter_in:+r[c.cin]||0,counter_out:+r[c.cout]||0,source:src})});
    if(!out.length) throw new Error(other?'file ini bukan untuk toko '+STORE:'tidak ada baris tanggal yang terbaca');
    return {kind:'nav',name:src,rows:out};
  }
  h=rows.findIndex(r=>r&&r[0]==='Receipt Date');
  if(h>=0){
    const hd=rows[h].map(x=>String(x==null?'':x).trim());
    const ic=hd.indexOf('Category'), ia=hd.indexOf('Amount Exclude Sales'), is=hd.indexOf('Store No'), ib=hd.indexOf('Master Brand'), isr=hd.indexOf('Source Type Name'), itb=hd.indexOf('Master Type Brand');
    {const need=[['Store No',is],['Category',ic],['Master Brand',ib],['Source Type Name',isr],['Master Type Brand',itb],['Amount Exclude Sales',ia]].filter(x=>x[1]<0).map(x=>x[0]);
      if(need.length) throw new Error('DITOLAK: tidak sesuai template Sales Detail Report. Kolom wajib tidak ada: '+need.join(', ')+'. Unduh template dari tombol Checklist database')}
    const m=new Map(), bm=new Map(), dmap=new Map(), cube=new Map();
    const hx=(...ns)=>{for(const n of ns){const i=hd.indexOf(n);if(i>=0)return i}return -1};
    const iSub=hx('Sub Category'), iFn=hx('Function'), iSf=hx('Sub Function'), iBr=hx('Brand'), iQty=hx('Qty','Quantity'), iInc=hx('Amount Include Sales','Amount Inculde Sales');
    /* File CSV: angka bisa terbaca sebagai teks berformat ribuan ("220,720.72"); ubah ke angka agar baris tidak terbuang */
    {const nn=v=>typeof v==='string'&&/^\s*-?[\d,]*\.?\d+\s*$/.test(v)?parseFloat(v.replace(/,/g,'')):v;for(let i=h+1;i<rows.length;i++){const r=rows[i];if(!r)continue;for(const c of [ia,iQty,iInc]){if(c>=0)r[c]=nn(r[c])}}}
    const tx=(r,i)=>i<0||r[i]==null?'':String(r[i]).trim(); let n=0,other=0;
    const iNo=hx('Item No'), iNm=hx('Item Name'), items=new Map();
    // Kategori kadang bergeser kolom (angka masuk ke kolom Category): ambil nama kategori valid dari kolom di sebelahnya
    const VALIDCAT=new Set(Object.keys(ZONA)), numLike=v=>/^-?[\d.,]+$/.test(String(v==null?'':v).trim());
    const catOf=r=>{const v=r[ic]==null?'':String(r[ic]).trim(); if(!v||!numLike(v)) return r[ic]; for(const i of [iSub,iFn,iSf]){if(i>=0&&r[i]!=null&&VALIDCAT.has(String(r[i]).trim().toUpperCase()))return String(r[i]).trim()} return r[ic]};
    const DIMOK={source:['stationary','whatsapp','sales project'],typebrand:['non private brand','private brand','exclusive brand']};
    const irc=hx('Receipt No','Receipt No.','Receipt Number','No Receipt','Invoice No'), rcp=new Map(), imc=hx('Membercard No','Membercard No.','Member No','Member Card No'), mag=new Map();
    let badRows=0, allRows=0;
    rows.slice(h+1).forEach(r=>{const d=toISO(r[0]);if(!d||typeof r[ia]!=='number'||!catOf(r))return;
      if(is>=0&&r[is]!=null&&String(r[is]).trim()!==STORE){other++;return}
      allRows++;
      if(irc>=0&&r[irc]!=null&&String(r[irc]).trim()!==''){const sv2=String(r[isr]).trim();const kk=d+'|rcpt|'+sv2;let st=rcp.get(kk);if(!st){st=new Set();rcp.set(kk,st)}st.add(String(r[irc]).trim())}
      {const sv=String(r[isr]==null?'':r[isr]).trim().toLowerCase(), tv=String(r[itb]==null?'':r[itb]).trim().toLowerCase();
        const mb=tx(r,ib).toUpperCase(), nm=x=>{const v=tx(r,x).toUpperCase();return v&&v!=='-'?v:null};
        /* Master Brand harus nama merek: bukan angka, dan bukan isi kolom Sub Category/Function/Sub Function (tanda kolom bergeser) */
        if(!VALIDCAT.has(String(catOf(r)).trim().toUpperCase())||!DIMOK.source.includes(sv)||!DIMOK.typebrand.includes(tv)||numLike(mb)||(mb&&(mb===nm(iSub)||mb===nm(iFn)||mb===nm(iSf)))){badRows++;return}}
      const k=d+'|'+catOf(r);m.set(k,(m.get(k)||0)+r[ia]);n++;
      if(imc>=0&&r[imc]!=null){const mn=String(r[imc]).trim().replace(/\.0+$/,'');if(/^\d{8,16}$/.test(mn)){const mk=d+'|'+mn;let e=mag.get(mk);if(!e){e={r:new Set(),s:0};mag.set(mk,e)}e.s+=r[ia];if(irc>=0&&r[irc]!=null&&String(r[irc]).trim()!=='')e.r.add(String(r[irc]).trim())}}
      if(iNo>=0&&tx(r,iNo)){const ik=JSON.stringify([d,catOf(r),(tx(r,ib).toUpperCase()||'LAINNYA'),tx(r,iNo).replace(/^0+(?=\d)/,'')]);let e=items.get(ik);if(!e){e={nm:tx(r,iNm),s:0,q:0,n:0};items.set(ik,e)}e.s+=r[ia];e.q+=(iQty>=0&&typeof r[iQty]==='number')?r[iQty]:0;e.n++}
      {const ck=JSON.stringify([d,catOf(r),tx(r,iSub),tx(r,iFn),tx(r,iSf),tx(r,ib),tx(r,iBr),tx(r,isr),tx(r,itb)]);let e=cube.get(ck);if(!e){e={s:0,i:0,q:0,n:0};cube.set(ck,e)}e.s+=r[ia];e.i+=(iInc>=0&&typeof r[iInc]==='number')?r[iInc]:0;e.q+=(iQty>=0&&typeof r[iQty]==='number')?r[iQty]:0;e.n++}
      const addD=(dim,ix)=>{if(ix<0)return;const dv=(String(r[ix]==null?'':r[ix]).trim()||'Lainnya');if(!DIMOK[dim].includes(dv.toLowerCase()))return;const dk=d+'|'+dim+'|'+dv;dmap.set(dk,(dmap.get(dk)||0)+r[ia])};addD('source',isr);addD('typebrand',itb);
      if(ib>=0){const bk=k+'|'+(String(r[ib]==null?'':r[ib]).trim().toUpperCase()||'LAINNYA');{let e=bm.get(bk);if(!e){e={s:0,q:0};bm.set(bk,e)}e.s+=r[ia];e.q+=(iQty>=0&&typeof r[iQty]==='number')?r[iQty]:0}}});
    if(!n) throw new Error(other?'file ini bukan untuk toko '+STORE:'tidak ada baris penjualan yang terbaca');
    if(allRows&&badRows/allRows>0.01) throw new Error('DITOLAK: '+nf.format(badRows)+' dari '+nf.format(allRows)+' baris ('+dec(badRows/allRows*100,1)+'%) tidak sesuai template (Category, Source Type Name, atau Master Type Brand tidak dikenal). Perbaiki file lalu unggah ulang');
    if(badRows) badRowsNote(src,badRows,allRows);
    rcp.forEach((st,k)=>dmap.set(k,st.size));
    if(irc<0) BADNOTE.push(src+': tanpa kolom Receipt No, jumlah invoice per source type (WhatsApp) dan invoice member pareto tidak bisa dihitung otomatis');
    if(imc<0) BADNOTE.push(src+': tanpa kolom Membercard No, sales dan invoice member pareto tidak bisa dihitung');
    const members=[...mag].map(([k,e])=>{const p=k.split('|');return {store_code:STORE,sale_date:p[0],member_no:p[1],receipts:e.r.size||(irc<0?1:0),sales:Math.round(e.s),source:src}});
    return {kind:'detail',name:src,n,members,items:[...items].map(([k,e])=>{const a=JSON.parse(k);return {store_code:STORE,sale_date:a[0],category:a[1],master_brand:a[2],item_no:a[3],item_name:e.nm,qty:Math.round(e.q*100)/100,sales:Math.round(e.s),lines:e.n,source:src}}),cube:[...cube].map(([k,e])=>{const a=JSON.parse(k);return {store_code:STORE,sale_date:a[0],category:a[1],sub_category:a[2],func:a[3],sub_func:a[4],master_brand:a[5],brand:a[6],source_type:a[7],master_type_brand:a[8],sales:Math.round(e.s),sales_incl:Math.round(e.i),qty:Math.round(e.q*100)/100,lines:e.n,source:src}}),dims:[...dmap].map(([k,v])=>{const p=k.split('|');return {store_code:STORE,sale_date:p[0],dim:p[1],dim_value:p[2],sales:Math.round(v),source:src}}),brands:[...bm].map(([k,v])=>{const p=k.split('|');return {store_code:STORE,sale_date:p[0],category:p[1],master_brand:p[2],sales:Math.round(v.s),qty:Math.round(v.q*100)/100,source:src}}),rows:[...m].map(([k,v])=>{const p=k.split('|');return {store_code:STORE,sale_date:p[0],category:p[1],sales:Math.round(v),source:src}})};
  }
  // tahun dari nama sheet, kalau tidak ada dari nama file; JANGAN menebak tahun berjalan (dulu budget 2027 tersimpan sebagai 2026)
  const yr=(String(sn).match(/20\d\d/)||String(f.name).match(/20\d\d/)||[''])[0];
  const MI=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'], ALT={MEI:'MAY',AGU:'AUG',AGS:'AUG',OKT:'OCT',DES:'DEC'};
  const mon=v=>{const k=String(v==null?'':v).trim().toUpperCase().slice(0,3);return MI.indexOf(ALT[k]||k)};
  // Target Private Brand: Item Category | ZONASI | (cont%) | JAN..DEC. Tahun dari judul kolom (mis. "TOTAL 2027"), lalu nama sheet/file
  h=rows.findIndex(r=>r&&/^item category$/i.test(String(r[0]||'').trim())&&/^zonasi$/i.test(String(r[1]||'').trim()));
  if(h>=0){
    const hd=rows[h], j0=hd.findIndex(c=>mon(c)===0), y=(hd.map(String).join(' ').match(/20\d\d/)||[yr])[0], out=[];
    if(j0<0) throw new Error('kolom JAN tidak ditemukan di target private brand');
    if(!y) throw new Error('tahun target private brand tidak terbaca. Tulis tahunnya di judul kolom, misalnya "TOTAL 2027"');
    rows.slice(h+1).forEach(r=>{const cat=String(r&&r[0]||'').trim().toUpperCase(), z=String(r&&r[1]||'').trim().toUpperCase();if(!cat||/TOTAL|JUMLAH/.test(cat)||!/^ZONA\s*\d/.test(z))return;
      for(let m=0;m<12;m++){const v=r[j0+m];if(typeof v==='number'&&v>=0)out.push({ym:y+'-'+String(m+1).padStart(2,'0'),cat,zona:z.replace(/\s+/g,' '),target:Math.round(v)})}});
    if(!out.length) throw new Error('tidak ada angka target private brand yang terbaca');
    return {kind:'pbtarget',name:src,rows:out,year:+y};
  }
  // Sheet EXCLUSIVE (opsional, menyertai target PB): ID sales | Nama | Zona | Target PB (YA = ikut target tanpa membagi, TIDAK = penanda saja)
  if(/exclusive/i.test(String(sn))){
    const hx=rows.findIndex(r=>r&&r.some(c=>/^(salesperson )?id/i.test(String(c||'').trim())));
    if(hx>=0){ const hd=rows[hx].map(c=>String(c||'').trim().toLowerCase()), ii=hd.findIndex(c=>/^(salesperson )?id/.test(c)), inm=hd.findIndex(c=>/nama|name/.test(c)), iz=hd.findIndex(c=>/zona/.test(c)), it=hd.findIndex(c=>/target/.test(c));
      const out=rows.slice(hx+1).filter(r=>r&&/^S\d{5}-\d{10}$/i.test(String(r[ii]||'').trim())).map(r=>({id:String(r[ii]).trim().toUpperCase(),name:inm>=0?String(r[inm]||'').trim():'',zona:iz>=0?String(r[iz]||'').trim().toUpperCase():'',follow:it<0||!/^(tidak|no|n|0)$/i.test(String(r[it]||'').trim())}));
      return {kind:'pbexcl',name:src,rows:out}; }
  }
  // Budget bulanan: Category | (TAHUN) | JAN..DEC. Kolom TAHUN (bila ada) diutamakan, lalu nama sheet, lalu nama file
  h=rows.findIndex(r=>r&&String(r[0]||'').trim().toLowerCase()==='category'&&(mon(r[1])===0||(/^tahun|^year/i.test(String(r[1]||'').trim())&&mon(r[2])===0)));
  if(h>=0){
    const iy=mon(rows[h][1])===0?-1:1, c0=iy<0?1:2, out=[];
    rows.slice(h+1).forEach(r=>{const cat=String(r&&r[0]||'').trim().toUpperCase();if(!cat||/TOTAL|JUMLAH/.test(cat))return; /* baris Total / Grand Total / Sub Total / Jumlah tidak ikut dihitung */
      const ry=iy>=0&&/^20\d\d$/.test(String(r[iy]==null?'':r[iy]).trim())?+String(r[iy]).trim():+yr;
      if(!ry) throw new Error('tahun budget tidak terbaca untuk '+cat+'. Isi kolom TAHUN, misalnya 2027');
      for(let m=0;m<12;m++){const v=r[c0+m];if(typeof v==='number'&&v>0)out.push({store_code:STORE,year:ry,month:m+1,category:cat,budget:Math.round(v),source:src})}});
    if(!out.length) throw new Error('tidak ada angka budget yang terbaca');
    const ys=[...new Set(out.map(x=>x.year))].sort();
    return {kind:'budget',name:src,rows:out,year:ys.length===1?ys[0]:ys.join(', '),years:ys};
  }
  h=rows.findIndex(r=>r&&String(r[0]||'').trim().toUpperCase()==='CATEGORY'&&String(r[1]||'').trim().toLowerCase()==='tanggal');
  if(h>=1&&mon(rows[h-1][0])>=0){
    const m=mon(rows[h-1][0])+1, pr=rows.slice(h+1).find(r=>r&&String(r[1]||'').trim().toLowerCase()==='cont %');
    if(!pr) throw new Error('baris "cont %" tidak ada');
    const out=[];
    rows[h].forEach((dv,i)=>{if(i>=2&&typeof dv==='number'&&typeof pr[i]==='number')out.push({store_code:STORE,phase_date:yr+'-'+pad(m)+'-'+pad(dv),pct:pr[i],source:src})});
    if(!out.length) throw new Error('tidak ada persentase harian yang terbaca');
    if(!yr) throw new Error('tahun budget harian tidak terbaca. Tulis tahunnya di nama sheet, misalnya "Budget Des 2026"');
    return {kind:'phasing',name:src,rows:out,month:MON[m-1]+' '+yr};
  }
  /* Format standar baru: PERSENTASE | TANGGAL | TRAFFIC | INVOICE | EFFECTIVE TRAFFIC | BASKET SIZE | MITRA10 PROTEKSI (baris 2 = BUDGET, data mulai baris 3) */
  h=rows.findIndex(r=>r&&String(r[0]||'').trim().toUpperCase()==='PERSENTASE'&&String(r[1]||'').trim().toUpperCase()==='TANGGAL'&&String(r[2]||'').trim().toUpperCase()==='TRAFFIC');
  if(h>=0){
    const out=[], phase=[], num=x=>typeof x==='number'&&isFinite(x)?x:null;
    rows.slice(h+1).forEach(r=>{const d=r&&toISO(r[1]);if(!d)return;
      const o={store_code:STORE,budget_date:d,traffic:num(r[2]),invoice:num(r[3]),effect:num(r[4]),basket:num(r[5]),prot_qty:num(r[6]),source:src};
      if(d>='2000'&&(o.traffic||o.invoice||o.basket||o.prot_qty))out.push(o);
      if(d>='2000'&&typeof r[0]==='number'&&isFinite(r[0]))phase.push({store_code:STORE,phase_date:d,pct:r[0],source:src})});
    if(!out.length) throw new Error('tidak ada budget traffic/invoice yang terbaca');
    return {kind:'kpibudget',name:src,rows:out,phase,month:out[0].budget_date.slice(0,7)};
  }
  h=rows.findIndex(r=>r&&String(r[0]||'').trim().toUpperCase()==='LY'&&String(r[1]||'').trim().toUpperCase()==='PERSENTASE'&&String(r[2]||'').trim().toUpperCase()==='TANGGAL');
  if(h>=0){
    const out=[], num=x=>typeof x==='number'&&isFinite(x)?x:null;
    rows.slice(h+3).forEach(r=>{const d=r&&toISO(r[2]);if(!d)return;
      const o={store_code:STORE,budget_date:d,traffic:num(r[3]),invoice:num(r[11]),effect:num(r[16]),basket:num(r[21]),prot_qty:num(r[27]),project:num(r[34]),pb:num(r[40]),source:src};
      if(d>='2000'&&(o.traffic||o.invoice||o.basket||o.prot_qty))out.push(o)});
    if(!out.length) throw new Error('tidak ada budget traffic/invoice yang terbaca');
    return {kind:'kpibudget',name:src,rows:out,month:out[0].budget_date.slice(0,7)};
  }
  throw new Error('format tidak dikenali');
}
const BADNOTE=[];
function badRowsNote(src,b,a){BADNOTE.push(src+': '+nf.format(b)+' dari '+nf.format(a)+' baris tidak sesuai template dan dilewati')}
// CSV/TXT: baca apa adanya (raw) supaya tanggal "02/01/26" tidak dibaca gaya Amerika (1 Feb), lalu angka teks dijadikan angka
function csvFix(wb){
  Object.values(wb.Sheets).forEach(ws=>Object.keys(ws).forEach(k=>{const c=ws[k];if(k[0]==='!'||!c||c.t!=='s')return;
    const t=String(c.v).trim().replace(/^Rp\s*/i,'');let v=null;
    if(/^-?\d+(\.\d+)?$/.test(t)) v=+t;                          // 571736 / 515077.48
    else if(/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) v=+t.replace(/\./g,'').replace(',','.'); // 571.736 / 515.077,48
    else if(/^-?\d+,\d+$/.test(t)) v=+t.replace(',','.');            // 515077,48
    else if(/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) v=+t.replace(/,/g,''); // 571,736.00
    if(v!=null&&isFinite(v)){c.t='n';c.v=v}}));
  return wb;
}
window.__csvFix=csvFix; // untuk tes otomatis
async function parseFile(f){
  const csv=/\.(csv|txt)$/i.test(f.name);
  const wb=csv?csvFix(XLSX.read(await f.arrayBuffer(),{type:'array',raw:true})):XLSX.read(await f.arrayBuffer(),{type:'array',cellDates:false});
  const ok=[],bad=[];
  wb.SheetNames.filter(sn=>!/^petunjuk$/i.test(String(sn).trim())).forEach(sn=>{try{ok.push(parseSheet(f,wb.Sheets[sn],sn))}catch(err){bad.push(sn+': '+explain(err))}});
  if(!ok.length) throw new Error(bad.length===1?bad[0]:'tidak ada sheet yang dikenali ('+bad.join('; ')+')');
  ok.skipped=bad;
  return ok;
}
/* Lewati tanggal yang isinya sama persis dengan database (total kategori, brand, source, jumlah item dan arsip) agar unggahan harian cepat */
async function unchangedDates(r){
  const dates=[...new Set(r.rows.map(x=>x.sale_date))];
  const sm=(a,k)=>a.reduce((t,x)=>t+(+x[k]||0),0), by=(a)=>{const m={};a.forEach(x=>{(m[x.sale_date]=m[x.sale_date]||[]).push(x)});return m};
  const fc=by(r.rows), fi=by(r.items||[]), fb=by(r.brands||[]), fdm=by(r.dims||[]), fx=by(r.cube||[]), fm=by(r.members||[]);
  const same=new Set();
  let nx=0;
  const one=async d=>{
    try{
      const q=(t,c)=>SB.from(t).select(c).eq('store_code',STORE).eq('sale_date',d).limit(1000);
      const cnt=t=>SB.from(t).select('sale_date',{count:'exact',head:true}).eq('store_code',STORE).eq('sale_date',d);
      const [c,b,m,ci,cx,cm]=await Promise.all([q('store_day_category','sales'),q('store_day_brand','sales'),q('store_day_dim','dim,sales'),cnt('store_day_item'),cnt('store_day_detail'),cnt('store_day_member')]);
      if(c.error||b.error||m.error||ci.error||cx.error||cm.error) return;
      const ds=(m.data||[]).filter(x=>x.dim==='source'), fds=(fdm[d]||[]).filter(x=>x.dim==='source');
      const ok=Math.abs(sm(c.data,'sales')-sm(fc[d]||[],'sales'))<2 && Math.abs(sm(b.data,'sales')-sm(fb[d]||[],'sales'))<2 && Math.abs(sm(ds,'sales')-sm(fds,'sales'))<2 && (ci.count||0)===(fi[d]||[]).length && (cx.count||0)===(fx[d]||[]).length && (cm.count||0)===(fm[d]||[]).length && c.data.length===(fc[d]||[]).length;
      if(ok) same.add(d);
    }catch(e){}
  };
  const q2=[...dates]; await Promise.all(Array.from({length:5},async()=>{while(q2.length) await one(q2.shift())}));
  return same;
}
/* Unggah per potongan: 3 jalur paralel, otomatis coba ulang bila koneksi putus ("Failed to fetch") */
/* Kategori budget tahun y yang tersimpan tetapi tidak ada di file baru: harus dihapus, kalau tidak ikut menambah total */
const budGone=(bm,rows,y)=>{const ada=new Set(rows.filter(x=>x.year===+y).map(x=>x.category));return [...new Set([...bm.keys()].map(k=>k.split('|')).filter(p=>+p[0]===+y).map(p=>p.slice(2).join('|')))].filter(c=>!ada.has(c)).sort()};
window.__budGone=budGone; // untuk tes otomatis
async function upsertChunks(table,rows,conflict){
  const SZ=1000, chunks=[]; for(let i=0;i<rows.length;i+=SZ) chunks.push(rows.slice(i,i+SZ));
  let next=0;
  const worker=async()=>{
    while(next<chunks.length){
      const part=chunks[next++];
      for(let t=0;;t++){
        let error=null;
        try{({error}=await SB.from(table).upsert(part,{onConflict:conflict}))}catch(e){error=e}
        if(!error) break;
        const m=(error&&error.message)||String(error);
        const net=/failed to fetch|network|load failed|timeout|fetch/i.test(m)||(error&&error.status>=500);
        if(!net||t>=4) throw error;
        await new Promise(r=>setTimeout(r,1500*(t+1)));
      }
    }
  };
  await Promise.all(Array.from({length:Math.min(4,chunks.length)},worker));
}
function explain(err){
  const m=(err&&err.message)||String(err);
  if(/row-level security|permission denied/i.test(m)) return 'peran Anda tidak boleh mengubah data (hanya admin dan editor)';
  if(/failed to fetch|network|load failed/i.test(m)) return 'koneksi ke server terputus berkali-kali. Periksa internet lalu unggah ulang file ini (jangan tutup atau pindah tab saat mengunggah)';
  return m;
}

/* Checklist database wajib unggah + template standar */
const CKOPEN={};
let CKSEL=null, UPMON=null;
const MONFULL=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
/* Periode checklist: selalu bulan kalender berjalan (bulan lama otomatis lepas tiap tanggal 1); bulan berikutnya bisa dipilih pada 7 hari terakhir untuk unggah lebih awal. */
function ckPeriod(){
  const t=new Date(), today=t.getFullYear()+'-'+pad2(t.getMonth()+1)+'-'+pad2(t.getDate()), tm=today.slice(0,7), sel=CKSEL||tm;
  let ref; if(sel>tm) ref=sel+'-01'; else { const md=DATA.D.map(r=>r.d).filter(d=>d.slice(0,7)===sel).sort(); ref=md.length?md[md.length-1]:(sel===tm?today:sel+'-01'); }
  return {y:+ref.slice(0,4),m:+ref.slice(5,7),day:+ref.slice(8,10),ref};
}
function ckMonRender(){
  const box=$('ckMon'); if(!box) return;
  const n=new Date(), ym=(y,m)=>y+'-'+pad2(m), cur=ym(n.getFullYear(),n.getMonth()+1), nx=n.getMonth()===11?ym(n.getFullYear()+1,1):ym(n.getFullYear(),n.getMonth()+2), sel=CKSEL||cur;
  const ms=(n.getDate()>new Date(n.getFullYear(),n.getMonth()+1,0).getDate()-7)?[cur,nx]:[cur];
  box.innerHTML='<span class="hint2">Pilih bulan:</span> '+ms.map(m=>'<button type="button" class="chip" data-ckmon="'+m+'" aria-pressed="'+(m===sel)+'">'+MONFULL[+m.slice(5,7)-1]+' '+m.slice(0,4)+'</button>').join(' ');
}
const dlab=d=>(+d.slice(8))+' '+MON[+d.slice(5,7)-1];
const dlist=a=>a.length?a.slice(0,12).map(dlab).join(', ')+(a.length>12?' dan '+(a.length-12)+' tanggal lain':''):'';
function ckItems(){
  const P=ckPeriod(), mm=pad2(P.m), ym=P.y+'-'+mm, dim=new Date(P.y,P.m,0).getDate();
  const exp=[],all=[]; for(let i=1;i<=dim;i++){const d=ym+'-'+pad2(i);all.push(d);if(i<=P.day)exp.push(d)}
  const Dm=new Map(DATA.D.map(r=>[r.d,r])), cs=new Map(); DATA.C.forEach(c=>cs.set(c[0],(cs.get(c[0])||0)+c[2]));
  const lyc=new Set(); LYC.forEach((v,k)=>lyc.add(k.slice(0,10)));
  const out=[], mk=(id,title,file,bad,warn,okTxt,badTxt,lines,tpl)=>out.push({id,title,file,state:bad.length?'bad':(warn&&warn.length?'warn':'ok'),summary:bad.length?badTxt:(warn&&warn.length?warn[0]:okTxt),lines,tpl});
  // shortcut: hanya 1 Januari (libur nasional, toko tutup); tambahkan tanggal lain di sini bila toko juga tutup
  const tutup=d=>String(d).slice(5,10)==='01-01', tt=exp.filter(tutup), ttNote=tt.length?dlist(tt)+': libur nasional, toko tutup (tidak perlu data).':'';
  const miss=exp.filter(d=>!Dm.has(d)&&!tutup(d));
  mk('nav','Report Compare FFC dan NAV (harian)','File: Report Compare FFC And Nav',miss,null,'Lengkap sampai '+dlab(P.ref),miss.length+' tanggal belum ada',
    [miss.length?'Belum ada: '+dlist(miss):'Semua tanggal 1 sampai '+dlab(P.ref)+' sudah ada.',ttNote,'Isi: transaksi (invoice) dari kolom NAV, traffic masuk dan keluar. Kolom FFC diabaikan.'].filter(Boolean),['nav']);
  const dm=[],inc=[]; exp.forEach(d=>{const r=Dm.get(d);if(!r||tutup(d))return;if(!cs.has(d))dm.push(d);});
  const bad2=dm.concat(inc);
  mk('detail','Sales Detail Report (per transaksi)','File: Sales Detail Report (kolom Receipt Date)',bad2,null,'Lengkap',bad2.length+' tanggal belum ada atau belum lengkap',
    [dm.length?'Belum ada: '+dlist(dm):'',inc.length?'Total lebih kecil dari NAV (laporan ditarik sebelum hari selesai): '+inc.slice(0,12).join(', '):'',!bad2.length?'Semua tanggal ada dan totalnya sesuai NAV.':'','Isi: sales per kategori, master brand, item, source type, master type brand, dan qty. Tarik setelah hari selesai.'].filter(Boolean),['detail']);
  const nb=[...BM.keys()].filter(k=>k.startsWith(P.y+'|'+P.m+'|')).length;
  mk('budget','Budget bulanan per kategori','File: Budget (sheet berisi baris Category dan kolom JAN sampai DEC)',nb?[]:['x'],null,nb+' kategori terisi','Belum ada untuk '+MON[P.m-1]+' '+P.y,
    [nb?'Budget '+MON[P.m-1]+' '+P.y+' tersedia untuk '+nb+' kategori.':'Budget '+MON[P.m-1]+' '+P.y+' belum ada.','Isi: target sales bulanan tiap kategori. Satu file untuk satu tahun.'],['budget']);
  const mp=all.filter(d=>!PH.has(d));
  mk('phasing','Budget harian (phasing %)','File: sheet "budget daily" (baris Tanggal dan cont %)',mp,null,'Lengkap '+dim+' hari',mp.length+' tanggal belum ada',
    [mp.length?'Belum ada: '+dlist(mp):'Semua '+dim+' hari sudah ada.','Isi: persentase kontribusi target tiap tanggal. Jumlah sebulan = 100%.'],['phasing']);
  const mk2=all.filter(d=>!KB.has(d));
  mk('kpi','Budget traffic, invoice, basket size, dan Protection BCA','File: budget traffic dan invoice (kolom Tanggal, Traffic, Invoice, Effective Traffic, Basket Size, Mitra10 Proteksi)',mk2,null,'Lengkap '+dim+' hari',mk2.length+' tanggal belum ada',
    [mk2.length?'Belum ada: '+dlist(mk2):'Semua '+dim+' hari sudah ada.','Isi: target harian traffic, invoice, efektivitas, basket size, dan QTY Protection. Dipakai di kartu laporan WhatsApp dan Report Closing.'],['kpi']);
  const ml=exp.filter(d=>{const l=lyDate(d);return !tutup(d)&&!tutup(l)&&(!LYD.has(l)||!lyc.has(l))});
  mk('ly','Data tahun lalu (pembanding LY)','File: Compare FFC and NAV dan Sales Detail tahun '+(P.y-1),ml,null,'Lengkap sampai '+dlab(P.ref),ml.length+' tanggal belum ada',
    [ml.length?'Belum ada untuk tanggal: '+dlist(ml.map(d=>lyDate(d)))+' ('+(P.y-1)+')':'Pembanding tahun lalu lengkap.',ttNote,'Isi: file yang sama dengan nomor 1 dan 2, tetapi untuk tahun '+(P.y-1)+'.'].filter(Boolean),['nav','detail']);
  return out;
}
const TPL={nav:'Compare FFC NAV',detail:'Sales Detail',budget:'Budget Bulanan',phasing:'Budget Harian',kpi:'Budget KPI'};
function tplSheets(kind,y,m){
  // Template terisi data yang sudah diunggah (bila ada), supaya bisa dicek/diperbaiki lalu diunggah ulang.
  const mm=pad2(m), dim=new Date(y,m,0).getDate(), days=[...Array(dim)].map((_,i)=>y+'-'+mm+'-'+pad2(i+1)), v=x=>(x===0||x)&&isFinite(x)?x:null;
  if(kind==='nav'){ const Dm=new Map(DATA.D.map(r=>[r.d,r])); LYD.forEach((r,d)=>{ if(!Dm.has(d)) Dm.set(d,r); });
    return {name:'Compare FFC NAV',rows:[['Date','Store No (NAV)','Sales Exclude Tax (NAV)','Total Transaction (NAV)','Sales Exclude Tax (FFC)','Total Transaction (FFC)','Total Counter In','Total Counter Out'],...days.map(d=>{ const r=Dm.get(d); return r?[d,STORE,v(r.navr),v(r.tr),v(r.ffc),v(r.ffct),v(r.cin),v(r.cout)]:[d,STORE,null,null,null,null,null,null]; })]}; }
  if(kind==='detail') return {name:'Sales Detail',rows:[['Receipt Date','Store No','Category','Sub Category','Function','Sub Function','Master Brand','Brand','Item No','Item Name','Source Type Name','Master Type Brand','Quantity','Amount Include Sales','Amount Exclude Sales','Receipt No']]};
  if(kind==='budget'){ const cs=new Set(DATA.C.map(c=>c[1])); BM.forEach((_,k)=>{ const p=k.split('|'); if(+p[0]===y) cs.add(p.slice(2).join('|')); }); const cats=[...cs].sort();
    return {name:'Budget '+y,rows:[['Category','TAHUN','JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'],...(cats.length?cats:['KATEGORI 1']).map(c=>[c,y,...[...Array(12)].map((_,i)=>{ const b=BM.get(y+'|'+(i+1)+'|'+c); return b==null?null:b; })])]}; }
  if(kind==='phasing') return {name:'Budget daily '+MON[m-1]+' '+y,rows:[[MON[m-1].toUpperCase()],['CATEGORY','Tanggal',...days.map((_,i)=>i+1)],['','cont %',...days.map(d=>PH.has(d)?PH.get(d):null)]]};
  const R=[['LY','PERSENTASE','TANGGAL','TRAFFIC',null,null,null,null,'MTD',null,null,'INVOICE',null,null,null,null,'EFFECTIVE TRAFFIC',null,null,null,null,'BASKET SIZE',null,null,null,null,'MITRA10 PROTEKSI',null,null,null,null,null,null,null,'PROJECT',null,null,null,null,null,'PRIVATE BRAND'],[],[]];
  days.forEach(d=>{ const r=Array(41).fill(null), k=KB.get(d); r[2]=d; if(PH.has(d)) r[1]=PH.get(d);
    if(k){ r[3]=k.tr; r[11]=k.iv; r[16]=k.ef; r[21]=k.bs; r[27]=k.pq; r[34]=k.pj; r[40]=k.pb; } R.push(r); });
  R[1][3]='BUDGET';R[1][11]='BUDGET';R[1][16]='BUDGET';R[1][21]='BUDGET';R[1][27]='BUDGET';R[1][34]='BUDGET';R[1][40]='BUDGET';
  return {name:'Budget KPI '+MON[m-1]+' '+y,rows:R};
}
function tplGuide(y,m){return {name:'Petunjuk',rows:[['PETUNJUK TEMPLATE UNGGAH DASHBOARD MONITORING'],[''],['1. Isi hanya sheet data. Jangan ubah nama kolom di baris judul.'],['2. Sheet Petunjuk ini otomatis dilewati saat diunggah.'],['   Template sudah terisi data yang pernah diunggah (Compare FFC NAV, Budget, Budget Harian, Budget KPI). Ubah yang perlu saja lalu unggah ulang. Sales Detail tetap kosong karena rincian per transaksi tidak disimpan; tempel ulang dari laporan sistem.'],['3. Compare FFC NAV: satu baris per tanggal, isi sales dan transaksi NAV dan FFC, serta Total Counter In dan Out.'],['4. Sales Detail: tempel data laporan Sales Detail dari sistem di bawah baris judul. Kolom wajib: Receipt Date, Category, Amount Exclude Sales. Kolom lain (Master Brand, Item No, Item Name, Source Type Name, Master Type Brand, Quantity) mengisi popup dan tabel.'],['5. Budget Bulanan: satu baris per kategori, isi kolom TAHUN (misalnya 2027) lalu target tiap bulan. Budget tahun yang sudah ada hanya diganti setelah Anda konfirmasi.'],['6. Budget Harian: isi baris cont % dengan persentase kontribusi tiap tanggal (jumlah 100%). Nama bulan di baris pertama, tahun dari nama sheet.'],['7. Budget KPI: isi Traffic (kolom D), Invoice (L), Effective Traffic (Q), Basket Size (V), Mitra10 Proteksi (AB) per tanggal.'],['8. Unggah lewat tombol Unggah database. Data tanggal yang sama akan diganti. Satu file boleh berisi beberapa sheet.'],['Periode template ini: '+MON[m-1]+' '+y]]}}
function dlTpl(kinds){
  if(typeof XLSX==='undefined'){showMsg('Pustaka Excel belum termuat. Coba lagi sebentar.','err');return}
  const P=ckPeriod(), wb=XLSX.utils.book_new();
  kinds.forEach(k=>{const y=(k==='nav'||k==='detail')&&kinds.ly?P.y-1:P.y;const t=tplSheets(k,y,P.m);XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(t.rows),t.name)});
  const g=tplGuide(P.y,P.m);XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(g.rows),g.name);
  XLSX.writeFile(wb,'template-'+(kinds.length>1?'semua':kinds[0])+'-'+P.y+'-'+pad2(P.m)+'.xlsx');
}
function renderCk(){
  if(!$('ckBtn')) return;
  ckMonRender();
  const it=ckItems(), nOk=it.filter(x=>x.state==='ok').length, P=ckPeriod();
  const worst=it.some(x=>x.state==='bad')?'bad':it.some(x=>x.state==='warn')?'warn':'ok';
  $('ckBtn').className='ckbtn '+worst; $('ckBtn').innerHTML='<span class="ckdot"></span>Checklist database <b>'+nOk+'/'+it.length+'</b>';
  const ic={ok:'✓',warn:'!',bad:'✕'};
  $('ckList').innerHTML=it.map((x,i)=>'<li class="ckrow '+x.state+(CKOPEN[x.id]?' open':'')+'"><button type="button" class="ckhead" data-ck="'+x.id+'" aria-expanded="'+!!CKOPEN[x.id]+'"><span class="ckic">'+ic[x.state]+'</span><span class="cktx"><b>'+(i+1)+'. '+x.title+'</b><small>'+x.summary+'</small></span><span class="ckch">▾</span></button>'
    +'<div class="ckdet"><p>'+x.lines.map(l=>l.replace(/&/g,'&amp;').replace(/</g,'&lt;')).join('</p><p>')+'</p><p class="ckf">'+x.file+'</p><div class="ckacts">'+(canWrite?'<button type="button" class="ckchip" data-up="1">Unggah file</button>':'')+'<button type="button" class="ckchip" data-tpl="'+x.id+'">Unduh template</button></div></div></li>').join('');
  $('ckSub').textContent='Periode '+MON[P.m-1]+' '+P.y+', sampai '+dlab(P.ref);
}
document.addEventListener('click',e=>{
  const b=e.target.closest('#ckBtn'); if(b){const o=$('ckPanel').hidden;$('ckPanel').hidden=!o;b.setAttribute('aria-expanded',String(o));return}
  const h=e.target.closest('.ckhead'); if(h){CKOPEN[h.dataset.ck]=!CKOPEN[h.dataset.ck];renderCk();return}
  const cm=e.target.closest('[data-ckmon]'); if(cm){const n=new Date(),cur=n.getFullYear()+'-'+pad2(n.getMonth()+1);CKSEL=cm.dataset.ckmon===cur?null:cm.dataset.ckmon;renderCk();return}
  const u=e.target.closest('[data-up]'); if(u){const P=ckPeriod();UPMON=P.y+'-'+pad2(P.m);$('file').click();return}
  const t=e.target.closest('[data-tpl]'); if(t){const it=ckItems().find(x=>x.id===t.dataset.tpl);const k=it.tpl.slice();if(it.id==='ly')k.ly=true;dlTpl(k);return}
  if(e.target.closest('#ckAll')){dlTpl(['nav','detail','budget','phasing','kpi']);return}
  if(!e.target.closest('#ckPanel')&&$('ckPanel')&&!$('ckPanel').hidden){$('ckPanel').hidden=true;$('ckBtn').setAttribute('aria-expanded','false')}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('ckPanel')&&!$('ckPanel').hidden){$('ckPanel').hidden=true;$('ckBtn').focus()}});

$('upBtn').addEventListener('click',()=>{UPMON=null;$('file').click()});
if($('ckPanel')&&window.MutationObserver) new MutationObserver(()=>{if($('ckPanel').hidden&&CKSEL){CKSEL=null;renderCk()}}).observe($('ckPanel'),{attributes:true,attributeFilter:['hidden']});
/* Penanda sedang diunggah: satu orang per waktu, kunci berlaku 10 menit dan diperpanjang selama proses */
let ME='', LOCKBUSY=null, lockTimer=null, UPLOADING=false;
const LOCKMIN=10, tmx=iso=>new Date(iso).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'}).replace('.',':');
function showLock(l){
  LOCKBUSY=l&&l.user_email!==ME?l:null;
  const bar=$('lockBar'); if(!bar) return;
  const mine=l&&l.user_email===ME;
  bar.hidden=!l; bar.className=mine?'lock mine':'lock';
  if(l) bar.textContent=mine?'Anda sedang mengunggah data…':'Sedang diunggah oleh '+l.user_email+' sejak '+tmx(l.started_at)+'. Tunggu selesai agar data tidak bentrok, lalu muat ulang halaman.';
  $('upBtn').disabled=!!LOCKBUSY; $('upBtn').title=LOCKBUSY?'Sedang diunggah oleh '+LOCKBUSY.user_email:'';
}
async function readLock(){
  if(!SB||window.__DEMO) return null;
  try{const {data}=await SB.from('store_upload_lock').select('user_email,started_at,expires_at').eq('store_code',STORE).maybeSingle();
    return data&&new Date(data.expires_at)>new Date()?data:null}catch(e){return null}
}
async function acquireLock(){
  if(!SB||window.__DEMO||!ME) return {ok:true};
  const exp=()=>new Date(Date.now()+LOCKMIN*60000).toISOString();
  try{
    await SB.from('store_upload_lock').delete().eq('store_code',STORE).lt('expires_at',new Date().toISOString());
    const {error}=await SB.from('store_upload_lock').insert({store_code:STORE,user_email:ME,expires_at:exp()});
    if(!error) return {ok:true};
    if(error.code==='23505'){
      const cur=await readLock();
      if(cur&&cur.user_email!==ME) return {ok:false,lock:cur};
      await SB.from('store_upload_lock').upsert({store_code:STORE,user_email:ME,started_at:new Date().toISOString(),expires_at:exp()},{onConflict:'store_code'});
    }
    return {ok:true};
  }catch(e){return {ok:true}}
}
const extendLock=async()=>{try{await SB.from('store_upload_lock').update({expires_at:new Date(Date.now()+LOCKMIN*60000).toISOString()}).eq('store_code',STORE).eq('user_email',ME)}catch(e){}};
async function releaseLock(){try{clearInterval(lockTimer);if(SB&&!window.__DEMO&&ME)await SB.from('store_upload_lock').delete().eq('store_code',STORE).eq('user_email',ME)}catch(e){}}
async function pollLock(){
  const l=await readLock();
  /* Kunci milik sendiri tetapi tidak ada unggahan berjalan di halaman ini = sisa unggahan yang terputus, bersihkan */
  if(l&&l.user_email===ME&&!UPLOADING){await releaseLock();showLock(null);return}
  showLock(l)}
setInterval(()=>{if(!document.hidden&&ME)pollLock()},15000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&ME)pollLock()});
$('file').addEventListener('change',e=>{const f=[...e.target.files]; e.target.value=''; handleFiles(f)});
/* Seret dan lepas banyak file sekaligus ke halaman; jenis file dikenali otomatis */
let dragN=0;
document.addEventListener('dragenter',e=>{if(canWrite&&e.dataTransfer&&[...e.dataTransfer.types].includes('Files')){dragN++;document.body.classList.add('dropping')}});
document.addEventListener('dragleave',()=>{dragN=Math.max(0,dragN-1);if(!dragN)document.body.classList.remove('dropping')});
document.addEventListener('dragover',e=>{if(canWrite&&e.dataTransfer&&[...e.dataTransfer.types].includes('Files'))e.preventDefault()});
document.addEventListener('drop',e=>{if(!e.dataTransfer||!e.dataTransfer.files.length)return;e.preventDefault();dragN=0;document.body.classList.remove('dropping');
  const f=[...e.dataTransfer.files].filter(x=>/\.(xlsx|xlsm|xlsb|xls|ods|fods|csv|txt)$/i.test(x.name)); if(f.length)handleFiles(f); else showMsg('Hanya file Excel, LibreOffice atau CSV (.xlsx, .xls, .xlsb, .ods, .csv) yang bisa diunggah.','err')});
async function handleFiles(files){
  if(!files.length||!canWrite) return;
  if(SB&&!window.__DEMO&&!(await SB.auth.getSession()).data.session){toLogin();return} // sesi hilang: jangan unggah sebagai anonim
  if(!window.XLSX){showMsg('Pembaca Excel belum termuat. Muat ulang halaman lalu coba lagi.','err');return}
  const lk=await acquireLock();
  if(!lk.ok){showLock(lk.lock);showMsg('Sedang diunggah oleh '+lk.lock.user_email+' sejak '+tmx(lk.lock.started_at)+'. Tunggu selesai lalu coba lagi.','err');return}
  UPLOADING=true; showLock({user_email:ME,started_at:new Date().toISOString()});
  lockTimer=setInterval(extendLock,60000);
  try{await doUpload(files)}finally{UPLOADING=false;await releaseLock();showLock(null);pollLock()}
}
async function doUpload(files){
  showMsg('Membaca '+files.length+' file…','info');
  const ok=[],bad=[];
  const spFiles=[];
  for(const f of files){try{const r=await parseFile(f);ok.push(...r);r.skipped.forEach(x=>bad.push(f.name+' / '+x));
    /* Sales Detail yang memuat Salesperson ID/Name: sekaligus memperbarui dashboard salesperson (satu kali unggah) */
    if(window.SalesSync&&r.some(x=>x.kind==='detail'||!x.kind)){try{const b=await f.arrayBuffer();if(window.SalesSync.hasSalesperson(XLSX,b))spFiles.push({f,b})}catch(e){}}
  }catch(err){bad.push(f.name+': '+explain(err))}}
  const parts=[];
  if(UPMON){ // batasi ke bulan yang dipilih (atau bulan yang sama tahun lalu, untuk data pembanding LY)
    const okM=d=>{const m=String(d||'').slice(0,7);return m===UPMON||m===(+UPMON.slice(0,4)-1)+UPMON.slice(4)}, ml=MONFULL[+UPMON.slice(5,7)-1]+' '+UPMON.slice(0,4);
    for(const r of ok){
      const fl=(a,k)=>Array.isArray(a)?a.filter(x=>okM(x[k])):a;
      if(r.kind==='nav'||r.kind==='phasing'||r.kind==='kpibudget'){const k=r.kind==='nav'?'sale_date':r.kind==='phasing'?'phase_date':'budget_date',n0=r.rows.length;r.rows=fl(r.rows,k);if(r.phase)r.phase=fl(r.phase,'phase_date');if(n0-r.rows.length)bad.push(r.name+': '+(n0-r.rows.length)+' hari di luar '+ml+' diabaikan')}
      else if(r.kind==='detail'||!r.kind){const n0=new Set((r.rows||[]).map(x=>x.sale_date)).size;['rows','items','cube','dims','brands','members'].forEach(a=>{if(r[a])r[a]=fl(r[a],'sale_date')});const n1=new Set((r.rows||[]).map(x=>x.sale_date)).size;if(n0-n1)bad.push(r.name+': '+(n0-n1)+' hari di luar '+ml+' diabaikan')}
    }
    for(let i=ok.length-1;i>=0;i--){const r=ok[i];if((r.kind==='nav'||r.kind==='phasing'||r.kind==='kpibudget'||r.kind==='detail')&&!(r.rows||[]).length)ok.splice(i,1)}
  }
  const LOWD=new Set();
  /* Penjagaan: total Sales Detail per hari tidak boleh jauh di bawah Sales NAV hari itu (file terpotong/salah filter akan menimpa data benar dengan angka kecil) */
  for(const r of ok){
    if(r.kind!=='detail'||!Array.isArray(r.rows)) continue;
    const tot={}; r.rows.forEach(x=>{tot[x.sale_date]=(tot[x.sale_date]||0)+(+x.sales||0)});
    const nav=new Map([...LYD,...DATA.D.map(q=>[q.d,q])]), low=[];
    Object.keys(tot).forEach(d=>{const q=nav.get(d); if(q&&q.navr>0&&tot[d]<q.navr*0.7) low.push(d)});
    if(low.length){
      low.forEach(d=>LOWD.add(d));
      const lowSet=new Set(low), n0=Object.keys(tot).length;
      ['rows','items','cube','dims','brands','members'].forEach(k=>{if(Array.isArray(r[k]))r[k]=r[k].filter(x=>!lowSet.has(x.sale_date))});
      bad.push('DITOLAK '+r.name+': '+low.length+' dari '+n0+' hari tidak disimpan karena total Sales Detail jauh di bawah Sales NAV hari itu (kurang dari 70%), mis. '+low.slice(0,3).map(d=>d+' '+en(tot[d])+' vs NAV '+en(nav.get(d).navr)).join('; ')+(low.length>3?', ...':'')+'. File kemungkinan terpotong atau salah filter; data lama dibiarkan. Unggah ulang laporan Sales Detail lengkap (Excel).');
    }
  }
  for(let i=ok.length-1;i>=0;i--){const r=ok[i];if(r.kind==='detail'&&!(r.rows||[]).length)ok.splice(i,1)}
  for(const r of ok){
    try{
      if(r.kind==='nav'){await upsertChunks('store_daily',r.rows,'store_code,sale_date');parts.push('Report Compare FFC dan NAV: '+r.rows.length+' hari')}
      else if(r.kind==='pareto'){
        const stamp=new Date().toISOString(); r.rows.forEach(x=>x.uploaded_at=stamp);
        await upsertChunks('store_pareto_member',r.rows,'store_code,member_no');
        const {error:e1}=await SB.from('store_pareto_member').delete().eq('store_code',STORE).lt('uploaded_at',stamp);if(e1)throw e1;
        parts.push('Database member pareto: '+nf.format(r.rows.length)+' member (daftar lama diganti)');PARC.clear()}
      else if(r.kind==='pbexcl'){ if(!ok.some(x=>x.kind==='pbtarget')) bad.push(r.name+': sheet EXCLUSIVE hanya disimpan bersama sheet target private brand'); }
      else if(r.kind==='pbtarget'){
        const ex=ok.find(x=>x.kind==='pbexcl'), tot=r.rows.reduce((a,x)=>a+x.target,0);
        if(!confirm('Target Private Brand tahun '+r.year+' (total Rp '+nf.format(tot)+') akan MENGGANTI target PB tahun itu yang sudah tersimpan.'+(ex?'\nDaftar exclusive juga diganti ('+ex.rows.length+' orang).':'')+'\nFile: '+r.name+'\n\nLanjutkan?')){bad.push('Dibatalkan: '+r.name);continue}
        const {data,error}=await SB.rpc('pb_target_save',{p_store:STORE,p_rows:r.rows,p_excl:ex?ex.rows:null,p_source:r.name});
        if(error)throw error; if(!data||!data.ok)throw new Error(data&&data.err==='role'?'hanya admin yang bisa menyimpan target private brand':'target private brand tidak tersimpan');
        parts.push('Target Private Brand '+r.year+': '+nf.format(data.rows)+' baris'+(ex?' · exclusive '+ex.rows.length+' orang':'')); }
      else if(r.kind==='budget'){
        const chg=(r.years||[r.year]).map(y=>[y,[...BM].filter(([k])=>+k.split('|')[0]===+y).reduce((a,[,v])=>a+v,0),r.rows.filter(x=>x.year===+y).reduce((a,x)=>a+x.budget,0),budGone(BM,r.rows,y)]).filter(([,o,n,g])=>o&&(Math.abs(o-n)>1||g.length));
        if(chg.length&&!confirm(chg.map(([y,o,n,g])=>'Budget tahun '+y+' sudah ada (total Rp '+nf.format(o)+'), akan DIGANTI menjadi Rp '+nf.format(n)+'.'+(g.length?'\nKategori yang tidak ada di file akan DIHAPUS untuk tahun '+y+': '+g.join(', ')+'.':'')).join('\n')+'\nFile: '+r.name+'\n\nPastikan kolom TAHUN benar. Lanjutkan?')){bad.push('Dibatalkan: '+r.name+' (budget '+r.year+' tidak diganti)');continue}
        await upsertChunks('store_budget_monthly',r.rows,'store_code,year,month,category');
        for(const [y,,,g] of chg) if(g.length){const {error:e1}=await SB.from('store_budget_monthly').delete().eq('store_code',STORE).eq('year',+y).in('category',g);if(e1)throw e1}
        parts.push('Budget '+r.year+': '+r.rows.length+' angka bulanan')}
      else if(r.kind==='kpibudget'){await upsertChunks('store_budget_kpi_daily',r.rows,'store_code,budget_date');if(r.phase&&r.phase.length){await upsertChunks('store_budget_phasing',r.phase,'store_code,phase_date');parts.push('Budget harian (persentase) '+r.month+': '+r.phase.length+' hari, ikut dari file budget KPI')}parts.push('Budget traffic, invoice, basket, protection '+r.month+': '+r.rows.length+' hari')}
      else if(r.kind==='phasing'){await upsertChunks('store_budget_phasing',r.rows,'store_code,phase_date');parts.push('Budget harian '+r.month+': '+r.rows.length+' hari')}
      else{
        const same=await unchangedDates(r), keep=x=>!same.has(x.sale_date), total=new Set(r.rows.map(x=>x.sale_date)).size;
        if(same.size) {r.rows=r.rows.filter(keep);r.items=(r.items||[]).filter(keep);r.cube=(r.cube||[]).filter(keep);r.dims=(r.dims||[]).filter(keep);r.brands=(r.brands||[]).filter(keep);r.members=(r.members||[]).filter(keep)}
        if(!r.rows.length){parts.push('Detail penjualan: semua '+total+' hari sudah sama dengan database, tidak ada yang perlu disimpan');continue}
        await upsertChunks('store_day_category',r.rows,'store_code,sale_date,category');parts.push('Detail penjualan: '+nf.format(r.n)+' baris, '+total+' hari'+(same.size?' ('+same.size+' hari tidak berubah dilewati, '+new Set(r.rows.map(x=>x.sale_date)).size+' hari diperbarui)':''));
        if(r.items&&r.items.length){await upsertChunks('store_day_item',r.items,'store_code,sale_date,category,master_brand,item_no');parts.push('Detail item: '+nf.format(r.items.length)+' data')}
        if(r.cube&&r.cube.length){await upsertChunks('store_day_detail',r.cube,'store_code,sale_date,category,sub_category,func,sub_func,master_brand,brand,source_type,master_type_brand');parts.push('Arsip detail lengkap: '+nf.format(r.cube.length)+' data')}
        if(r.dims&&r.dims.length){await upsertChunks('store_day_dim',r.dims,'store_code,sale_date,dim,dim_value');parts.push('Source type dan master type brand: '+nf.format(r.dims.length)+' data')}
        if(r.brands&&r.brands.length){await upsertChunks('store_day_brand',r.brands,'store_code,sale_date,category,master_brand');parts.push('Master brand: '+nf.format(r.brands.length)+' data')}
        if(r.members&&r.members.length){await upsertChunks('store_day_member',r.members,'store_code,sale_date,member_no');parts.push('Data member per hari: '+nf.format(r.members.length)+' data');PARC.clear()}
        /* Ganti total: sisa data lama pada tanggal yang sama (dari file/unggahan sebelumnya) dihapus agar database tidak menumpuk */
        try{const ds=[...new Set(r.rows.map(x=>x.sale_date))];let gone=0;
          for(const t of ['store_day_category','store_day_brand','store_day_item','store_day_detail','store_day_dim','store_day_member']){
            const {data}=await SB.from(t).delete().eq('store_code',STORE).in('sale_date',ds).neq('source',r.name).select('sale_date');gone+=(data||[]).length}
          if(gone) parts.push('Data lama yang digantikan dibersihkan: '+nf.format(gone)+' baris')}catch(e){}}
    }catch(err){bad.push(r.name+': '+explain(err))}
  }
  for(const sf of spFiles){
    try{
      const pr=window.SalesSync.parseReport(XLSX,sf.b,STORE), days=pr.days;
      const fileMon=[...new Set(Object.keys(days).map(d=>d.slice(0,7)))].sort();
      /* Hanya bulan berjalan & bulan sebelumnya yang masuk dashboard salesperson; data historis (mis. tahun lalu) cukup di Monitoring */
      { const t=new Date(Date.now()+7*3600e3), y=t.getUTCFullYear(), m=t.getUTCMonth(), pm=new Date(Date.UTC(y,m-1,1)).toISOString().slice(0,10);
        const old=Object.keys(days).filter(d=>d<pm); old.forEach(d=>{ delete days[d]; });
        if(old.length&&!Object.keys(days).length){ parts.push('Dashboard salesperson tidak diubah: '+sf.f.name+' berisi data lama ('+old[0].slice(0,7)+'), hanya disimpan di Monitoring'); continue; } }
      // filter bulan pilihan SETELAH cek data lama, agar file historis dapat pesan "hanya disimpan di Monitoring", bukan gagal
      if(UPMON) Object.keys(days).forEach(d=>{if(d.slice(0,7)!==UPMON)delete days[d]});
      Object.keys(days).forEach(d=>{if(LOWD.has(d))delete days[d]});
      const nd=Object.keys(days).length;
      if(!nd){bad.push('Dashboard salesperson dari '+sf.f.name+': isi file bulan '+(fileMon.join(', ')||'–')+(UPMON?', tidak sama dengan bulan yang dipilih ('+UPMON+')':'')+'. Data Monitoring tetap tersimpan');continue}
      const rs=await window.SalesSync.save(SB,STORE,days,sf.f.name);
      if(rs.error) bad.push('Dashboard salesperson dari '+sf.f.name+': '+explain(rs.error)+' ('+rs.saved+' dari '+nd+' hari tersimpan)');
      else parts.push('Dashboard salesperson ikut diperbarui: '+nd+' hari, '+nf.format(pr.used)+' baris');
    }catch(err){bad.push('Dashboard salesperson dari '+sf.f.name+': '+explain(err))}
  }
  UPMON=null;
  if(parts.length){await loadData();const r=presetRange('all');setRange(r[0],r[1])}
  const qc=parts.length?qcIssues():[]; BADNOTE.splice(0).forEach(x=>qc.push(x));
  if(parts.length&&!bad.length&&qc.length) showMsg('Tersimpan, tetapi ada data yang perlu dicek: '+qc.slice(0,5).join(' · ')+(qc.length>5?' · +'+(qc.length-5)+' lainnya':'')+'. '+parts.join(' · '),'err');
  else if(parts.length&&!bad.length) showMsg('Berhasil disimpan dan lolos pengecekan otomatis. '+parts.join(' · ')+'. Data tanggal yang sama diganti dengan yang baru.','ok');
  else if(parts.length) showMsg('Sebagian disimpan. '+parts.join(' · ')+'. Gagal: '+bad.join('; '),'err');
  else showMsg('Tidak ada yang tersimpan. '+bad.join('; ')+'. Gunakan file Report Compare FFC and Nav, Sales Detail Report, atau file Budget.','err');
}

/* ---------- Filter tanggal ---------- */
$('from').addEventListener('change',e=>{let a=e.target.value,b=$('to').value;if(!a)return;if(b&&a>b)b=a;setRange(a,b)});
$('to').addEventListener('change',e=>{let b=e.target.value,a=$('from').value;if(!b)return;if(a&&b<a)a=b;setRange(a,b)});
$('tgToday').addEventListener('click',()=>{const td=todayISO();tgR.from=tgR.to=td;render()});
$('tgFrom').addEventListener('change',e=>{tgR.from=e.target.value||null;if(!tgR.to)tgR.to=$('tgTo').value||null;render()});
$('tgTo').addEventListener('change',e=>{tgR.to=e.target.value||null;if(!tgR.from)tgR.from=$('tgFrom').value||null;render()});
$('tgSync').addEventListener('click',()=>{tgR={from:null,to:null};render()});
/* Gambar kartu: tanpa pustaka luar. Kartu disalin ke SVG lalu digambar ke canvas. */
async function cardToPng(el){
  const w=Math.ceil(Math.max(el.scrollWidth,el.getBoundingClientRect().width)), h=Math.ceil(el.scrollHeight);
  const clone=el.cloneNode(true);
  clone.querySelectorAll('.no-shot').forEach(n=>n.remove());
  const src=[el,...el.querySelectorAll('*')], dst=[clone,...clone.querySelectorAll('*')];
  const keep=new Set([...el.querySelectorAll('.no-shot')].flatMap(n=>[n,...n.querySelectorAll('*')]));
  const srcKeep=src.filter(n=>!keep.has(n));
  srcKeep.forEach((o,i)=>{
    const d=dst[i]; if(!d||!d.style) return;
    const cs=getComputedStyle(o);
    let css=''; for(const p of cs) css+=p+':'+cs.getPropertyValue(p)+';';
    d.style.cssText=css+'font-family:"Segoe UI",system-ui,-apple-system,Arial,sans-serif;';
  });
  clone.style.width=w+'px';clone.style.height='auto';clone.style.boxShadow='none';
  clone.querySelectorAll('.tbl,.br-body').forEach(t=>{t.style.overflow='visible';t.style.maxHeight='none'});
  const xhtml=new XMLSerializer().serializeToString(clone);
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'"><foreignObject x="0" y="0" width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml">'+xhtml+'</div></foreignObject></svg>';
  const img=new Image();
  await new Promise((ok,no)=>{img.onload=ok;img.onerror=()=>no(new Error('gagal membuat gambar'));img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)});
  const mobile=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent), budget=mobile?16e6:40e6;
  let sc=Math.max(1,Math.min(4,15000/h,15000/w,Math.sqrt(budget/(w*h))));
  for(;;){
    const cv=document.createElement('canvas'); cv.width=Math.round(w*sc); cv.height=Math.round(h*sc);
    const cx=cv.getContext('2d');
    if(cx){ cx.fillStyle='#ffffff'; cx.fillRect(0,0,cv.width,cv.height); cx.scale(sc,sc); cx.imageSmoothingQuality='high'; cx.drawImage(img,0,0);
      const blob=await new Promise(ok=>cv.toBlob(b=>ok(b),'image/png'));
      if(blob) return blob; }
    if(sc<=1) throw new Error('gagal membuat PNG');
    sc=Math.max(1,sc*0.7);
  }
}
/* Salin/bagikan gambar: elemen digandakan ke wadah tersembunyi selebar layar PC, jadi hasilnya selalu utuh (tidak terpotong) di HP maupun PC. */
async function shotImage(el,width,name,prep){
  const host=document.createElement('div'); host.className='shot-host'; host.style.width=width+'px';
  const c=el.cloneNode(true); c.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id')); c.removeAttribute('id'); c.classList.add('shot');
  host.appendChild(c); document.body.appendChild(host); if(prep) prep(c);
  try{ await new Promise(r=>requestAnimationFrame(()=>r())); return await cardToPng(c) } finally { host.remove() }
}
async function deliverImage(pngP,name){
  try{ await navigator.clipboard.write([new ClipboardItem({'image/png':pngP})]); return 'Tersalin. Tempel di WhatsApp' }catch(e){}
  const blob=await pngP, file=new File([blob],name,{type:'image/png'});
  try{ if(navigator.canShare&&navigator.canShare({files:[file]})){ await navigator.share({files:[file]}); return 'Gambar dibagikan' } }catch(e){ if(e&&e.name==='AbortError') return 'Dibatalkan' }
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); a.remove();
  return 'Gambar diunduh ke galeri/unduhan';
}
async function runShot(btn,el,width,name,prep){
  const old=btn.textContent; btn.disabled=true; btn.textContent='Memproses…';
  try{ btn.textContent=await deliverImage(shotImage(el,width,name,prep),name) }catch(err){ btn.textContent='Gagal membuat gambar' }
  setTimeout(()=>{btn.textContent=old;btn.disabled=false},2800);
}
$('tgShot').addEventListener('click',()=>runShot($('tgShot'),$('tgCard'),3400,'target-vs-actual-'+new Date().toISOString().slice(0,10)+'.png',c=>c.classList.add('tgbig')));

/* Popup rincian master brand per kategori */
/* Hanya mengambil satu kategori dan rentang tanggal yang dipilih (+ tahun lalu), bukan seluruh tabel; hasil disimpan sementara */
const BRC=new Map();
async function loadBrands(cat,dates){
  const all=[...dates,...dates.map(lyDate)].sort(), lo=all[0], hi=all[all.length-1], key=cat+'|'+lo+'|'+hi;
  if(BRC.has(key)) return BRC.get(key);
  const p=(async()=>{
    const out=[];
    for(let f=0;;f+=1000){
      const {data,error}=await SB.from('store_day_brand').select('sale_date,category,master_brand,sales').eq('store_code',STORE).eq('category',cat).gte('sale_date',lo).lte('sale_date',hi).order('sale_date').order('master_brand').range(f,f+999);
      if(error) throw error; out.push(...data); if(data.length<1000) break;
    }
    return out.map(x=>({d:x.sale_date,c:x.category,b:x.master_brand,s:+x.sales}));
  })();
  BRC.set(key,p); p.catch(()=>BRC.delete(key));
  return p;
}
let brCat=null, BRCTX=null;
async function openBrand(cat){
  if(!LASTTG) return;
  brCat=cat; BRCTX=null;
  const ov=$('brOv'), body=$('brBody'); ov.hidden=false; document.body.style.overflow='hidden';
  $('brTitle').textContent=title(cat)+(zn(cat)<99?' · Zona '+zn(cat):'');
  const {set,dates,bud,act,lyc}=LASTTG;
  $('brPeriod').textContent=fdy(dates[0])+' – '+fdy(dates[dates.length-1])+' · '+dates.length+' hari · dibanding '+lyYear(dates[0])+' (tanggal yang sama)';
  const a=act[cat]||0,b=bud[cat]||0,l=lyc[cat]||0,pc=b?a/b:null,cl=pc==null?'':pc>=1?'good':pc>=.9?'warn':'crit';
  const t=(k,v)=>`<div class="tg-t"><span class="l">${k}</span><span class="v">${v}</span></div>`;
  $('brKpi').innerHTML=t('Budget periode',b?fu(b):'–')+t('Actual',fu(a))+t('Achievement',pc==null?'–':`<span class="pill ${cl}">${dec(pc*100,1)}%</span>`)+t('Selisih vs budget',b?sel(a-b):'–')+t('Tahun lalu',l?fu(l):'–')+t('Growth vs tahun lalu',l?lyp(a,l):'–');
  body.innerHTML='<div class="empty">Memuat rincian master brand…</div>';
  let rows;
  try{rows=await loadBrands(cat,dates)}catch(e){if(brCat===cat)body.innerHTML='<div class="empty">Gagal memuat data master brand.</div>';return}
  if(brCat!==cat) return;
  BRCTX={cat,dates};
  const lyset=new Set(dates.map(lyDate)), cur={}, ly={};
  rows.forEach(r=>{if(r.c!==cat)return;if(set.has(r.d))cur[r.b]=(cur[r.b]||0)+r.s;else if(lyset.has(r.d))ly[r.b]=(ly[r.b]||0)+r.s});
  const brs=[...new Set([...Object.keys(cur),...Object.keys(ly)])].map(k=>({k,a:cur[k]||0,l:ly[k]||0}))
    .filter(x=>Math.round(x.a)||Math.round(x.l)).sort((x,y)=>y.a-x.a||y.l-x.l);
  if(!brs.length){body.innerHTML='<div class="empty">Rincian master brand belum tersedia untuk kategori dan rentang ini. Unggah laporan detail penjualan (periode ini dan tahun lalu) lewat tombol Unggah.</div>';return}
  const A=sum(brs.map(x=>x.a)),L=sum(brs.map(x=>x.l));
  const gr=(x,y)=>y?lyp(x,y):(x?'<span class="posbox">Baru</span>':'–');
  const trs=brs.map((x,i)=>`<tr data-b="${esc(x.k)}" tabindex="0" title="Klik untuk detail item"><td class="r num">${i+1}</td><td>${esc(title(x.k))}</td><td class="r num">${fu(x.a)}</td><td class="r num">${A?dec(x.a/A*100,1)+'%':'–'}</td><td class="r num">${x.l?fu(x.l):'–'}</td><td class="r num">${sel(x.a-x.l)}</td><td class="r num">${gr(x.a,x.l)}</td></tr>`).join('');
  body.innerHTML=`<div class="tbl brtbl"><table class="tgt"><thead><tr><th class="r">#</th><th>Master brand</th><th class="r">Actual</th><th class="r">Kontribusi</th><th class="r">Tahun lalu</th><th class="r">Selisih</th><th class="r">Growth</th></tr></thead><tbody>${trs}</tbody>
  <tfoot><tr><td></td><td>Total (${brs.length} brand)</td><td class="r num">${fu(A)}</td><td class="r num">${A?'100%':'–'}</td><td class="r num">${L?fu(L):'–'}</td><td class="r num">${sel(A-L)}</td><td class="r num">${L?lyp(A,L):'–'}</td></tr></tfoot></table></div>`;
}
function closeBrand(){closeItems();$('brOv').hidden=true;document.body.style.overflow='';brCat=null}
$('tg').addEventListener('click',e=>{const h=e.target.closest('th[data-tg]');if(h){tgSort(+h.dataset.tg);return}const r=e.target.closest('tr[data-cat]');if(r)openBrand(r.dataset.cat)});
$('tg').addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const h=e.target.closest('th[data-tg]');if(h){e.preventDefault();tgSort(+h.dataset.tg);return}const r=e.target.closest('tr[data-cat]');if(r){e.preventDefault();openBrand(r.dataset.cat)}});

/* Popup rincian per hari untuk kartu KPI */
const KM={
  cin:{l:'Traffic',f:r=>r.cin,agg:a=>sum(a.map(r=>r.cin)),fmt:v=>nf.format(Math.round(v)),per:'Total'},
  tr:{l:'Invoice',f:r=>r.tr,agg:a=>sum(a.map(r=>r.tr)),fmt:v=>nf.format(Math.round(v)),per:'Total'},
  e:{l:'Efektivitas traffic',f:r=>r.cin?r.tr/r.cin:0,agg:a=>{const c=sum(a.map(r=>r.cin));return c?sum(a.map(r=>r.tr))/c:0},fmt:v=>dec(v*100,1)+'%',pts:1,per:'Periode'},
  b:{l:'Basket size',f:r=>r.tr?r.sx/r.tr:0,agg:a=>{const t=sum(a.map(r=>r.tr));return t?sum(a.map(r=>r.sx))/t:0},fmt:v=>fu(v),per:'Periode'},
  nav:{l:'Sales (exclude tax)',f:r=>r.sx,agg:a=>sum(a.map(r=>r.sx)),fmt:v=>fu(v),per:'Total'}
};
const HARI=['Min','Sen','Sel','Rab','Kam','Jum','Sab'];
const hari=d=>HARI[new Date(d+'T00:00:00Z').getUTCDay()];
const pil=(v,t)=>Math.round(v*10)/10<0?'<span class="negbox">−'+t+'</span>':Math.round(v*10)/10>0?'<span class="posbox">▲ '+t+'</span>':t;
function openKpi(key){
  const m=KM[key], rows=LASTK; if(!m||!rows.length) return;
  brCat='kpi-'+key; $('brOv').hidden=false; document.body.style.overflow='hidden';
  $('brTitle').textContent=m.l+' per hari';
  $('brPeriod').textContent=fdy(rows[0].d)+' – '+fdy(rows[rows.length-1].d)+' · '+rows.length+' hari · dibanding '+lyYear(rows[0].d)+' (tanggal yang sama)';
  const pr=rows.filter(r=>LYD.get(lyDate(r.d))), cur=m.agg(pr.length?pr:rows), ly=pr.length?m.agg(pr.map(r=>LYD.get(lyDate(r.d)))):0;
  const all=m.agg(rows), hi=peakOf(rows,m.f), lo=rows.reduce((q,r)=>m.f(r)<m.f(q)?r:q,rows[0]);
  const gv=ly?(m.pts?(cur-ly)*100:(cur/ly-1)*100):0, gt=m.pts?dec(Math.abs(gv),1)+' poin':dec(Math.abs(gv),1)+'%';
  const t=(k,v)=>`<div class="tg-t"><span class="l">${k}</span><span class="v">${v}</span></div>`;
  $('brKpi').innerHTML=t(m.per==='Total'?'Total periode':'Periode',m.fmt(all))+t('Tahun lalu',ly?m.fmt(ly):'–')+t(m.pts?'Selisih':'Growth',ly?pil(gv,gt):'–')+t('Tertinggi',m.fmt(m.f(hi))+'<span class="s">'+fd(hi.d)+'</span>')+t('Terendah',m.fmt(m.f(lo))+'<span class="s">'+fd(lo.d)+'</span>')+t('Rata-rata per hari',m.fmt(key==='cin'||key==='tr'||key==='nav'?all/rows.length:all));
  const trs=rows.map(r=>{
    const v=m.f(r), q=LYD.get(lyDate(r.d)), l=q?m.f(q):0, has=!!q&&l>0;
    const dv=has?(m.pts?(v-l)*100:v-l):0, gr=has?(m.pts?dv:(v/l-1)*100):0;
    const selTxt=has?(m.pts?dec(Math.abs(dv),1)+' poin':fu(Math.abs(dv))):'';
    const grTxt=has?(m.pts?'':dec(Math.abs(gr),1)+'%'):'';
    return `<tr><td>${hari(r.d)}, ${fdy(r.d)}</td><td class="r num">${m.fmt(v)}</td><td class="r num">${has?m.fmt(l)+' <span class="mut">('+fd(lyDate(r.d))+')</span>':'–'}</td><td class="r num">${has?pil(dv,selTxt):'–'}</td>${m.pts?'':`<td class="r num">${has?pil(gr,grTxt):'–'}</td>`}</tr>`}).join('');
  const tfoot=`<tr><td>${m.per}</td><td class="r num">${m.fmt(all)}</td><td class="r num">${ly?m.fmt(ly):'–'}</td><td class="r num">${ly?pil(m.pts?(cur-ly)*100:cur-ly,m.pts?dec(Math.abs(gv),1)+' poin':fu(Math.abs(cur-ly))):'–'}</td>${m.pts?'':`<td class="r num">${ly?pil(gv,gt):'–'}</td>`}</tr>`;
  const note=key==='nav'?'<p class="hint">Sales dihitung dari laporan detail penjualan yang diunggah (kolom Amount Exclude Sales), sama dengan tabel Target vs actual. Hari yang belum punya laporan detail memakai Sales Exclude Tax (NAV).</p>':'';
  $('brBody').innerHTML=note+`<div class="tbl brtbl"><table class="tgt"><thead><tr><th>Tanggal</th><th class="r">${m.l}</th><th class="r">Tahun lalu</th><th class="r">Selisih</th>${m.pts?'':'<th class="r">Growth</th>'}</tr></thead><tbody>${trs}</tbody><tfoot>${tfoot}</tfoot></table></div>`;
}

/* Kartu ringkasan interaktif: klik untuk rincian per hari */
function openSum(key){
  if(key==='ly'){openKpi('nav');return}
  const ctx=LASTTG; if(!ctx||!ctx.dates.length) return;
  const dates=ctx.dates.slice().sort(), first=dates[0], last=dates[dates.length-1], mk=last.slice(0,7);
  const Dm=new Map(DATA.D.map(r=>[r.d,r])), sx=d=>(Dm.get(d)||{sx:0}).sx, lysx=d=>(LYD.get(lyDate(d))||{sx:0}).sx;
  const dsum=(dim,val,d)=>sum(DIMD.filter(z=>z.d===d&&z.dim===dim&&z.v===val).map(z=>z.s));
  const t=(k,v)=>`<div class="tg-t"><span class="l">${k}</span><span class="v">${v}</span></div>`;
  const pct=(a,b)=>b?dec(a/b*100,1)+'%':'–', sel=v=>pil(v,fu(Math.abs(v))), gr=(a,l)=>l?pil((a/l-1)*100,dec(Math.abs(a/l-1)*100,1)+'%'):'–';
  const tbl=(head,rows,foot)=>`<div class="tbl brtbl"><table class="tgt"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody>${foot?`<tfoot>${foot}</tfoot>`:''}</table></div>`;
  const H=(a)=>a.map((x,i)=>`<th${i?' class="r"':''}>${x}</th>`).join(''), R=(d,c)=>`<tr><td>${hari(d)}, ${fdy(d)}</td>${c.map(x=>`<td class="r num">${x}</td>`).join('')}</tr>`, F=(l,c)=>`<tr><td>${l}</td>${c.map(x=>`<td class="r num">${x}</td>`).join('')}</tr>`;
  brCat='sum-'+key; $('brOv').hidden=false; document.body.style.overflow='hidden';
  let title='',period=fdy(first)+' – '+fdy(last)+' · '+dates.length+' hari',kpi='',body='';
  if(key==='ach'){
    title='Pencapaian vs budget periode';
    const B=sum(dates.map(d=>budgetDay(d))), A=sum(dates.map(sx)), L=sum(dates.map(lysx));
    kpi=t('Budget periode',fu(B))+t('Actual',fu(A))+t('Achievement',pct(A,B))+t(A>=B?'Lebih':'Kurang',fu(Math.abs(A-B)))+t('Tahun lalu',L?fu(L):'–')+t('Growth',gr(A,L));
    body=tbl(H(['Tanggal','Budget','Actual','Achievement','Selisih','Tahun lalu','Growth']),dates.map(d=>{const b=budgetDay(d),a=sx(d),l=lysx(d);return R(d,[fu(b),fu(a),pct(a,b),sel(a-b),l?fu(l):'–',gr(a,l)])}).join(''),F('Total',[fu(B),fu(A),pct(A,B),sel(A-B),L?fu(L):'–',gr(A,L)]));
  } else if(key==='tgt'){
    const y=+mk.slice(0,4), m=+mk.slice(5), dim=new Date(y,m,0).getDate(), all=[...Array(dim)].map((_,i)=>mk+'-'+pad2(i+1));
    title='Target '+MON[m-1]+' '+y+' per hari'; period=MON[m-1]+' '+y+' · '+dim+' hari · sales sampai '+fdy(last);
    const T=sum(all.map(d=>budgetDay(d))), M=sum(all.filter(d=>d<=last).map(sx)), left=all.filter(d=>d>last).length, need=left?Math.max(T-M,0)/left:0;
    kpi=t('Target bulan penuh',fu(T))+t('Tercapai s/d '+fd(last),fu(M))+t('Achievement bulan',pct(M,T))+t('Sisa target',M>=T?'Tercapai':fu(T-M))+t('Hari tersisa',left)+t('Butuh per hari',left&&M<T?fu(need):'–');
    let cb=0,ca=0;
    body=tbl(H(['Tanggal','Budget harian','Budget kumulatif','Actual','Actual kumulatif','Achievement kumulatif']),all.map(d=>{const b=budgetDay(d);cb+=b;const has=d<=last;if(has)ca+=sx(d);return R(d,[fu(b),fu(cb),has?fu(sx(d)):'–',has?fu(ca):'–',has?pct(ca,cb):'–'])}).join(''),F('Total',[fu(T),fu(T),fu(M),fu(M),pct(M,T)]));
  } else if(key==='pj'){
    title='Sales Project per hari';
    const A=sum(dates.map(d=>dsum('source','Sales Project',d))), N=sum(dates.map(sx)), B=sum(dates.map(d=>(KB.get(d)||{}).pj||0));
    kpi=t('Actual project',fu(A))+t('Kontribusi',pct(A,N))+t('Budget project',B?fu(B):'–')+t('Achievement',pct(A,B))+t(A>=B?'Lebih':'Kurang',B?fu(Math.abs(A-B)):'–')+t('Total sales',fu(N));
    body=tbl(H(['Tanggal','Actual project','Kontribusi','Budget project','Achievement','Selisih']),dates.map(d=>{const a=dsum('source','Sales Project',d),b=(KB.get(d)||{}).pj||0;return R(d,[fu(a),pct(a,sx(d)),b?fu(b):'–',pct(a,b),b?sel(a-b):'–'])}).join(''),F('Total',[fu(A),pct(A,N),B?fu(B):'–',pct(A,B),B?sel(A-B):'–']));
  } else if(key==='pb'){
    title='Private Brand per hari';
    const lyd=d=>dsum('typebrand','Private Brand',lyDate(d)), A=sum(dates.map(d=>dsum('typebrand','Private Brand',d))), L=sum(dates.map(lyd)), N=sum(dates.map(sx)), B=sum(dates.map(d=>(KB.get(d)||{}).pb||0));
    kpi=t('Actual Private Brand',fu(A))+t('Tahun lalu',L?fu(L):'–')+t('Growth',gr(A,L))+t('Kontribusi',pct(A,N))+t('Budget (file budget)',B?fu(B):'–')+t('Achievement budget',pct(A,B));
    body=tbl(H(['Tanggal','Actual','Tahun lalu','Selisih','Growth','Kontribusi','Budget','Achievement']),dates.map(d=>{const a=dsum('typebrand','Private Brand',d),l=lyd(d),b=(KB.get(d)||{}).pb||0;return R(d,[fu(a),l?fu(l):'–',l?sel(a-l):'–',gr(a,l),pct(a,sx(d)),b?fu(b):'–',pct(a,b)])}).join(''),F('Total',[fu(A),L?fu(L):'–',L?sel(A-L):'–',gr(A,L),pct(A,N),B?fu(B):'–',pct(A,B)]));
  } else return;
  $('brTitle').textContent=title; $('brPeriod').textContent=period; $('brKpi').innerHTML=kpi; $('brBody').innerHTML=body;
}
$('tg').addEventListener('click',e=>{const k=e.target.closest('[data-sum]');if(k)openSum(k.dataset.sum)});
$('tg').addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const k=e.target.closest('[data-sum]');if(k){e.preventDefault();openSum(k.dataset.sum)}});
$('kpis').addEventListener('click',e=>{const k=e.target.closest('.kpi[data-kpi]');if(k)openKpi(k.dataset.kpi)});
$('kpis').addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const k=e.target.closest('.kpi[data-kpi]');if(k){e.preventDefault();openKpi(k.dataset.kpi)}});

/* Ekspor Excel per zona (susunan tabel ada di mon_export.js) */
let EXZ=0;
function exRender(){
  const r=monExport.monExportRange(from,to);
  $('exZ').innerHTML=[0,1,2,3,4,5].map(z=>'<button type="button" class="chip" data-z="'+z+'" aria-pressed="'+(z===EXZ)+'">'+(z?'Zona '+z:'Semua zona')+'</button>').join('');
  $('exSub').textContent='Kolom harian '+fdy(r.from)+' – '+fdy(r.to)+' · MTD '+fdy(r.m1)+' – '+fdy(r.to)+(from<r.m1?' (rentang lintas bulan: dipakai bulan dari tanggal akhir)':'');
}
const exClose=()=>{$('exOv').hidden=true};
const exLib=()=>new Promise((ok,no)=>{if(window.ExcelJS)return ok();const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js';s.onload=()=>ok();s.onerror=()=>no(new Error('pustaka Excel gagal dimuat, periksa koneksi'));document.head.appendChild(s)});
$('bkBtn').addEventListener('click',()=>{if(!from||!to)return;$('exNote').textContent='';exRender();$('exOv').hidden=false});
$('exZ').addEventListener('click',e=>{const b=e.target.closest('[data-z]');if(b){EXZ=+b.dataset.z;exRender()}});
$('exClose').addEventListener('click',exClose);
$('exOv').addEventListener('click',e=>{if(e.target===$('exOv'))exClose()});
$('exGo').addEventListener('click',async()=>{
  const b=$('exGo'), note=$('exNote'), R=monExport.monExportRange(from,to), z=EXZ; b.disabled=true; note.textContent='Mengambil data…';
  try{
    const [pk]=await Promise.all([SB.rpc('mtd_pack',{p_store:STORE,p_from:R.m1,p_to:R.to}),exLib()]);
    if(pk.error)throw pk.error;
    if(!pk.data||!pk.data.catd.some(x=>x[0]>=R.m1))throw new Error('belum ada data penjualan pada bulan ini');
    const days=pk.data.day.map(x=>x[0]).filter(d=>d>=R.m1&&d<=R.to), sp=await kcSalper(days);
    note.textContent='Menyusun Excel…';
    const sh=monExport.monExportSheets({zona:z,from,to,pack:pk.data,people:sp?sp.list:[],zn,budgetDay,budCats:[...new Set([...BM.keys()].map(k=>k.split('|').slice(2).join('|')))]});
    const url=URL.createObjectURL(await monExport.monExportBlob(sh,'MITRA10 Percetakan Negara')), a=document.createElement('a');
    a.href=url;a.download='Pencapaian '+(z?'Zona '+z:'Semua Zona')+' MTD '+R.to+'.xlsx';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
    note.textContent='Excel terunduh: '+a.download;
  }catch(err){note.textContent='Gagal mengekspor: '+((err&&err.message)||err)}
  b.disabled=false;
});
/* Cadangan lengkap: seluruh tabel monitoring dalam satu file JSON */
$('exJson').addEventListener('click',async()=>{
  const b=$('exJson'), old=b.textContent; b.disabled=true; b.textContent='Mengekspor…';
  const T=[['store_daily',['sale_date']],['store_day_category',['sale_date','category']],['store_day_brand',['sale_date','category','master_brand']],['store_day_dim',['sale_date','dim','dim_value']],['store_day_detail',['sale_date','category','sub_category','func','sub_func','master_brand','brand','source_type','master_type_brand']],['store_budget_monthly',['year','month','category']],['store_budget_phasing',['phase_date']]];
  try{
    const out={dibuat:new Date().toISOString(),toko:STORE,tabel:{}};
    for(const [t,o] of T){b.textContent='Mengekspor '+t.replace('store_','')+'…';out.tabel[t]=await fetchAll(t,'*',o)}
    const blob=new Blob([JSON.stringify(out)],{type:'application/json'}), a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download='cadangan-monitoring-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(a);a.click();a.remove();
    b.textContent='Cadangan diunduh';
  }catch(err){b.textContent='Gagal mengekspor'}
  setTimeout(()=>{b.textContent=old;b.disabled=false},3000);
});


/* Urut kolom untuk tabel di popup dan tabel rincian: klik header (naik/turun/semula) */
const SVN=s=>{s=s.replace(/\s+/g,' ').trim();if(!s||s==='–'||s==='Baru'||s==='-')return null;
  if(/^[A-Za-z]{3}, \d/.test(s))return 'D';
  const m=s.replace(/^▲\s*/,'').replace(/^Rp\s*/,'').match(/^(−|-)?\s*(\d[\d.]*)(,\d+)?/);
  if(!m)return 'T';return (m[1]?-1:1)*parseFloat(m[2].replace(/\./g,'')+(m[3]?m[3].replace(',','.'):''))};
function sortTable(th){
  const tb=th.closest('table').tBodies[0];if(!tb)return;
  const ci=[...th.parentElement.children].indexOf(th), rows=[...tb.rows];
  rows.forEach((r,i)=>{if(r.dataset.oi==null)r.dataset.oi=i});
  const raw=rows.map(r=>r.cells[ci]?SVN(r.cells[ci].textContent):null);
  const date=raw.includes('D'), text=!date&&raw.includes('T');
  const first=text?1:(date?1:-1), cur=th.getAttribute('aria-sort');
  let dir=0;
  if(!cur)dir=first;else if((cur==='ascending')===(first===1))dir=-first;
  th.parentElement.querySelectorAll('th').forEach(x=>x.removeAttribute('aria-sort'));
  let arr;
  if(!dir)arr=rows.map(r=>[r,+r.dataset.oi]).sort((a,b)=>a[1]-b[1]);
  else{
    th.setAttribute('aria-sort',dir>0?'ascending':'descending');
    const key=rows.map((r,i)=>date?+r.dataset.oi:text?(r.cells[ci].textContent.trim()||null):(typeof raw[i]==='number'?raw[i]:null));
    arr=rows.map((r,i)=>[r,key[i]]).sort((a,b)=>{const p=a[1],q=b[1];
      if(p==null||q==null)return p==null&&q==null?a[0].dataset.oi-b[0].dataset.oi:p==null?1:-1;
      const c=text?p.localeCompare(q,'id',{numeric:true}):p-q;return c*dir||a[0].dataset.oi-b[0].dataset.oi});
  }
  arr.forEach(x=>tb.appendChild(x[0]));
}
document.addEventListener('click',e=>{const th=e.target.closest&&e.target.closest('table.tgt thead tr:not(.grp) th');if(th&&!th.dataset.tg)sortTable(th)});
document.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const th=e.target.closest&&e.target.closest('table.tgt thead tr:not(.grp) th');if(th&&!th.dataset.tg){e.preventDefault();sortTable(th)}});
let sortArm=false;
new MutationObserver(()=>{if(sortArm)return;sortArm=true;requestAnimationFrame(()=>{sortArm=false;
  document.querySelectorAll('table.tgt thead tr:not(.grp) th:not([data-tg]):not([tabindex])').forEach(th=>{th.tabIndex=0;th.title='Klik untuk mengurutkan'})})}).observe(document.body,{childList:true,subtree:true});

/* Popup detail item per master brand */
const itN=n=>Math.round(n*100)/100===Math.round(n)?nf.format(Math.round(n)):dec(n,2);
let itKey=null;
async function openItems(brandKey){
  if(!BRCTX) return;
  const {cat,dates}=BRCTX; itKey=cat+'|'+brandKey;
  $('itOv').hidden=false;
  $('itTitle').textContent=title(brandKey)+' · '+title(cat);
  $('itPeriod').textContent=fdy(dates[0])+' – '+fdy(dates[dates.length-1])+' · '+dates.length+' hari · dibanding '+lyYear(dates[0])+' (tanggal yang sama)';
  $('itKpi').innerHTML=''; $('itBody').innerHTML='<div class="empty">Memuat detail item…</div>';
  const set=new Set(dates), lyd=dates.map(lyDate), lyset=new Set(lyd), lo=[...lyd,...dates].sort()[0], hi=[...lyd,...dates].sort().slice(-1)[0];
  let rows=[];
  try{
    for(let from0=0;;from0+=1000){
      const {data,error}=await SB.from('store_day_item').select('sale_date,item_no,item_name,qty,sales').eq('store_code',STORE).eq('category',cat).eq('master_brand',brandKey).gte('sale_date',lo).lte('sale_date',hi).order('sale_date').order('item_no').range(from0,from0+999);
      if(error) throw error; rows=rows.concat(data); if(data.length<1000) break;
    }
  }catch(e){if(itKey===cat+'|'+brandKey)$('itBody').innerHTML='<div class="empty">Gagal memuat detail item.</div>';return}
  if(itKey!==cat+'|'+brandKey) return;
  const M=new Map();
  rows.forEach(r=>{const cu=set.has(r.sale_date), l=!cu&&lyset.has(r.sale_date); if(!cu&&!l)return;
    let e=M.get(r.item_no); if(!e){e={no:r.item_no,nm:r.item_name||'',a:0,q:0,l:0,lq:0};M.set(r.item_no,e)}
    if(cu){e.a+=+r.sales;e.q+=+r.qty;if(r.item_name)e.nm=r.item_name}else{e.l+=+r.sales;e.lq+=+r.qty;if(!e.nm)e.nm=r.item_name||''}});
  const its=[...M.values()].filter(x=>Math.round(x.a)||Math.round(x.l)).sort((x,y)=>y.a-x.a||y.l-x.l);
  if(!its.length){$('itBody').innerHTML='<div class="empty">Detail item belum tersedia untuk brand dan rentang ini. Unggah laporan detail penjualan (periode ini dan tahun lalu) lewat tombol Unggah.</div>';return}
  const A=sum(its.map(x=>x.a)),L=sum(its.map(x=>x.l)),Q=sum(its.map(x=>x.q));
  const t=(k,v)=>`<div class="tg-t"><span class="l">${k}</span><span class="v">${v}</span></div>`;
  const gr=(x,y)=>y?lyp(x,y):(x?'<span class="posbox">Baru</span>':'–');
  $('itKpi').innerHTML=t('Actual',fu(A))+t('Tahun lalu',L?fu(L):'–')+t('Growth vs tahun lalu',L?lyp(A,L):'–')+t('Selisih',L?sel(A-L):'–')+t('Jumlah item',nf.format(its.filter(x=>x.a>0).length)+'<span class="s">dari '+nf.format(its.length)+' item</span>')+t('Qty terjual',itN(Q));
  const trs=its.map((x,i)=>`<tr><td class="r num">${i+1}</td><td class="num">${esc(x.no)}</td><td>${esc(x.nm)}</td><td class="r num">${x.q?itN(x.q):'–'}</td><td class="r num">${x.a?fu(x.a):'0'}</td><td class="r num">${A?dec(x.a/A*100,1)+'%':'–'}</td><td class="r num">${x.l?fu(x.l):'–'}</td><td class="r num">${sel(x.a-x.l)}</td><td class="r num">${gr(x.a,x.l)}</td></tr>`).join('');
  $('itBody').innerHTML=`<div class="tbl brtbl"><table class="tgt itm"><thead><tr><th class="r">#</th><th>Item No</th><th>Nama item</th><th class="r">Qty</th><th class="r">Actual</th><th class="r">Kontribusi</th><th class="r">Tahun lalu</th><th class="r">Selisih</th><th class="r">Growth</th></tr></thead><tbody>${trs}</tbody><tfoot><tr><td></td><td></td><td>Total (${nf.format(its.length)} item)</td><td class="r num">${itN(Q)}</td><td class="r num">${fu(A)}</td><td class="r num">100%</td><td class="r num">${L?fu(L):'–'}</td><td class="r num">${L?sel(A-L):'–'}</td><td class="r num">${L?lyp(A,L):'–'}</td></tr></tfoot></table></div>`;
}
function closeItems(){$('itOv').hidden=true;itKey=null}
$('brBody').addEventListener('click',e=>{const r=e.target.closest('tr[data-b]');if(r)openItems(r.dataset.b)});
$('brBody').addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const r=e.target.closest('tr[data-b]');if(r){e.preventDefault();openItems(r.dataset.b)}});
$('itClose').addEventListener('click',closeItems);
$('itOv').addEventListener('click',e=>{if(e.target===$('itOv'))closeItems()});
$('itShot').addEventListener('click',()=>runShot($('itShot'),$('itPanel'),1240,'item-'+String(itKey||'brand').toLowerCase().replace(/\W+/g,'-')+'.png',c=>{
  const rs=[...c.querySelectorAll('tbody tr')]; if(rs.length>30){rs.slice(30).forEach(r=>r.remove());const n=document.createElement('p');n.className='hint';n.style.margin='8px 0 0';n.textContent='30 item teratas dari '+rs.length+' item (urut dari penjualan tertinggi).';c.querySelector('.tbl').after(n)}}));

/* Laporan WhatsApp harian */
const BULAN=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const en=n=>Math.round(n).toLocaleString('en-US');
const pc2=x=>(x*100).toFixed(2)+'%';
const gp2=(a,l)=>{if(!l)return '-';const g=(a/l-1)*100;return (g>=0?'+':'')+g.toFixed(2)+'%'};
const pad2=n=>String(n).padStart(2,'0');
let WAQ=null, WAM=0, WSP=null;
// Value inventory Class A: angka tetap (permanen)
const RGVAL={AP:853112424.18,BT:1777219291.35,BM:476637964.89,DW:250966869.14,EL:906010979.28,FW:1212636161.43,HW:95061808.9,HS:17249138.36,KC:283096061.84,PS:3792603075.41,PL:902919696.79,TL:311040361.83};
const RGK=['rgMr', 'rgMn', 'rgWt', 'rgDr', 'rgW10', 'rgP2', 'rgO2', 'rgRi', 'rgRt', 'rgRk', 'rgRd', 'rgRs', 'rgRl', 'rgSa', 'rgS2', 'rgDmPd', 'rgDmOt', 'rgDmLate', 'rgGw', 'rgGd', 'rgG10', 'rgMd', 'rgM10'], RGINV=[["AP", "Appliances"], ["BT", "Bathroom"], ["BM", "Building Material"], ["DW", "Doors And Windows"], ["EL", "Electrical And Lighting"], ["FW", "Flooring And Wall"], ["HW", "Hardware"], ["HS", "Houseware & Hobbies"], ["KC", "Kitchen"], ["PS", "Paint And Sundries"], ["PL", "Plumbing"], ["TL", "Tools"]];
const CLK=['clTt','clIt','clBt','clSm','clWi','clPdd','clOt','clD0','clD1','clD2','clD3','clLate',...RGK];
const clVal=id=>{const e=$(id);if(id==='clLate'||id==='rgWt'||id==='rgGw')return e.value.trim();return e.value===''?null:+e.value};
const WAK=[['waFfc','traffic_manual'],['waQt','prot_qty_t'],['waQa','prot_qty_a'],['waMt','member_t'],['waMa','member_a']];
let WAD=null, WAT=null;
function waVal(id){const v=$(id).value;return v===''?null:+v}
function buildWa(){
  const d=$('waDate').value, D=DATA.D, r=D.find(x=>x.d===d), kb=KB.get(d)||{};
  if(!d||!r){$('waText').value=$('clText').value='Belum ada data untuk tanggal ini. Unggah laporan lewat tombol Unggah.';return}
  const y=+d.slice(0,4), m=+d.slice(5,7), day=+d.slice(8);
  const tgt=budgetDay(d), act=r.sx, ly=LYD.get(lyDate(d)), lyS=ly?ly.sx:0;
  let mt=0; for(let i=1;i<=day;i++) mt+=budgetDay(y+'-'+pad2(m)+'-'+pad2(i));
  const mr=D.filter(x=>x.d.slice(0,7)===d.slice(0,7)&&x.d<=d), ma=sum(mr.map(x=>x.sx)), lm=sum(mr.map(x=>{const q=LYD.get(lyDate(x.d));return q?q.sx:0}));
  const man=waVal('waFfc'), v=x=>x==null?'-':en(x);
  const eF=r.cin?r.tr/r.cin:null, eM=man?r.tr/man:null;
  const L=[
    'Mitra10 Percetakan Negara',
    pad2(day)+' '+BULAN[m-1]+' '+y+' : '+($('waTime').value||'--:--'),
    '',
    'T/A : '+en(tgt)+' / '+en(act)+' / '+(tgt?pc2(act/tgt):'-'),
    'LY/ Growth : '+(lyS?en(lyS):'-')+' ( '+gp2(act,lyS)+' )',
    '',
    'MTD : '+en(mt)+' / '+en(ma)+' / '+(mt?pc2(ma/mt):'-'),
    'LY/Growth : '+(lm?en(lm):'-')+' ( '+gp2(ma,lm)+' )',
    '',
    'Bs Size : '+(r.tr?en(r.sx/r.tr):'-'),
    'Traffic Man/FFC : '+v(man)+' / '+en(r.cin),
    'Invoice : '+en(r.tr),
    'Effect. FFC : '+(eF==null?'-':pc2(eF)),
    'Effect. Manual : '+(eM==null?'-':pc2(eM)),
    '',
    'Mitra10 Protection',
    '・QTY T / A : '+v(kb.pq)+' / '+v(waVal('waQa')),
    '・Member T / A : '+v(waVal('waMt'))+' / '+v(waVal('waMa')),
    '',
    'Alhamdulillah ya Allah',
    'Terimakasih Atas Nikmatmu Hari ini'
  ];
  $('waText').value=L.join('\n');
  buildCl();
}

function buildCl(){
  const d=$('waDate').value, D=DATA.D, r=D.find(x=>x.d===d); if(!d||!r) return;
  const y=+d.slice(0,4), m=+d.slice(5,7), day=+d.slice(8);
  const tgt=budgetDay(d), act=r.sx, ly=LYD.get(lyDate(d))||null, lyS=ly?ly.sx:0;
  let mt=0; for(let i=1;i<=day;i++) mt+=budgetDay(y+'-'+pad2(m)+'-'+pad2(i));
  const mr=D.filter(x=>x.d.slice(0,7)===d.slice(0,7)&&x.d<=d), ma=sum(mr.map(x=>x.sx)), lm=sum(mr.map(x=>{const q=LYD.get(lyDate(x.d));return q?q.sx:0}));
  const v=x=>x==null?'-':en(x), pr=x=>x==null?'-':pc2(x);
  const man=waVal('waFfc'), eF=r.cin?r.tr/r.cin:null, eM=man?r.tr/man:null;
  const dm=(dim,val)=>sum(DIMD.filter(z=>z.d===d&&z.dim===dim&&z.v===val).map(z=>z.s));
  const cont=x=>act?pc2(x/act):'-';
  const sm=clVal('clSm'), pb=dm('typebrand','Private Brand'), wa=dm('source','WhatsApp'), pj=dm('source','Sales Project');
  const pdd=clVal('clPdd'), ot=clVal('clOt'), ds=[clVal('clD0'),clVal('clD1'),clVal('clD2'),clVal('clD3')];
  const dsp=x=>x==null||!ot?'-':pc2(x/ot);
  const late=clVal('clLate');
  const wiR=DIMD.filter(z=>z.d===d&&z.dim==='rcpt'), wiA=wiR.length?sum(wiR.filter(z=>z.v==='WhatsApp').map(z=>z.s)):null;
  {const lb=$('clWi').closest('label'); if(lb) lb.hidden=wiA!=null}
  const kb=KB.get(d)||{}, lc=ly?ly.cin:0, lt=ly?ly.tr:0, mtt=clVal('clTt'), mit=clVal('clIt'), tt=mtt!=null?mtt:kb.tr, it=mit!=null?mit:kb.iv, bt=clVal('clBt')!=null?clVal('clBt'):kb.bs, pqt=kb.pq;
  const eT=(mtt!=null||mit!=null)?(tt&&it!=null?it/tt:null):(kb.ef!=null?kb.ef:(tt&&it!=null?it/tt:null));
  const L=[
    'REPORT CLOSING','Mitra10 Percetakan Negara',
    pad2(day)+' '+BULAN[m-1]+' '+y+' : '+($('clTime').value||'--:--'),'',
    'T/A : '+en(tgt)+' / '+en(act)+' / '+(tgt?pc2(act/tgt):'-'),
    'LY/ Growth : '+(lyS?en(lyS):'-')+' ( '+gp2(act,lyS)+' )','',
    'MTD : '+en(mt)+' / '+en(ma)+' / '+(mt?pc2(ma/mt):'-'),
    'LY/Growth : '+(lm?en(lm):'-')+' ( '+gp2(ma,lm)+' )','',
    'Bs Size : '+(r.tr?en(act/r.tr):'-'),
    'Traffic Man/FFC : '+v(man)+' / '+en(r.cin),
    'Invoice : '+en(r.tr),
    'Effect. FFC : '+pr(eF),'Effect. Manual : '+pr(eM),'',
    'NEMS','New Member T/A : '+v(waVal('waMt'))+' / '+v(waVal('waMa')),
    'Sales Member : '+v(sm),'Sales Member Contr : '+(sm==null?'-':cont(sm)),'',
    'Sales PB','Actual ( Contribusi) : '+en(pb)+' ( '+cont(pb)+' )','',
    'Sales WhatsApp','Actual ( Contribusi) : '+en(wa)+' / '+cont(wa),'Total Invoice : '+v(wiA!=null?wiA:clVal('clWi')),'',
    'Sales Project','Actual ( Contribusi) : '+en(pj)+' ( '+cont(pj)+' )','',
    'Report DSL','','PDD : '+v(pdd),'OT : '+v(ot)+' ( '+(pdd&&ot!=null?Math.round(ot/pdd*100)+'%':'-')+' )',
    'KETERANGAN LATE : '+(late?'\n'+late:''),'',
    'Contribusi :',
    'Sameday : '+v(ds[0])+' ( '+dsp(ds[0])+' )','Next day : '+v(ds[1])+' ( '+dsp(ds[1])+' )',
    '2 Days : '+v(ds[2])+' ( '+dsp(ds[2])+' )','>2 Days : '+v(ds[3])+' ( '+dsp(ds[3])+' )','',
    'Mitra10 Protection','QTY T/A/MTD : '+v(pqt)+' / '+v(waVal('waQa'))+' / '+(WAM>0?en(WAM):'-'),'',
    'Traffic','T/A/LY : '+v(tt)+' / '+en(r.cin)+' / '+(lc?en(lc):'-'),
    'Invoice','T/A/LY : '+v(it)+' / '+en(r.tr)+' / '+(lt?en(lt):'-'),
    'Effectivitas Traffic','T/A/LY : '+pr(eT)+' / '+pr(eF)+' / '+(lc?pc2(lt/lc):'-'),
    'Basket Size','T/A/LY : '+v(bt)+' / '+(r.tr?en(act/r.tr):'-')+' / '+(lt&&ly?en(lyS/lt):'-'),'',
    'Terima Kasih yaallah atas nikmatmu ya diberikan pada hari ini','Semoga Omset dihari berikut selalu tercapai'
  ];
  $('clText').value=L.join('\n');
  buildRg(r,d,act,ly);
}


/* ---------- KPI Commercial per minggu (Senin sampai Sabtu) ---------- */
let KCR={from:null,to:null}, KCDOCS=new Map(), KCSCH=null, KCSP=new Map();
const KCRS=['S10005-0000000706','S10005-0000000517','S10005-0000000704'], kcWork=c=>/^[SPM](?:[\/.].*)?$/.test(String(c||''));
function kcInit(){
  KCDOCS=new Map();KCSCH=null;KCSP=new Map();
  const f=$('kcFrom'),t=$('kcTo'); if(!f) return;
  const ds=DATA.D.map(r=>r.d).sort();
  if(!ds.length){$('kcView').innerHTML='<div class="empty">Belum ada data penjualan.</div>';return}
  const mn=ds[0], mx=ds[ds.length-1];
  f.min=t.min=mn; f.max=t.max=mx;
  if(!KCR.from||!KCR.to||KCR.to>mx||KCR.from<mn){KCR={from:(mx.slice(0,7)+'-01')<mn?mn:mx.slice(0,7)+'-01',to:mx}}
  f.value=KCR.from; t.value=KCR.to;
  kcRender();
}
async function kcSalper(days){
  const key=days.join(',');
  if(KCSP.has(key)) return KCSP.get(key);
  const p=(async()=>{
    if(!SB) return null;
    if(!KCSCH){const {data}=await jadwal(SB,STORE);KCSCH=data&&data.doc||{}}
    const {data:ps,error:pe}=await SB.rpc('person_sales',{p_store:STORE,p_days:days});
    if(pe) throw pe;
    const SPS=new Map((ps||[]).map(r=>[r.id,+r.sales||0]));
    const sch=KCSCH; if(!sch||!Array.isArray(sch.people)||!Array.isArray(sch.dates)) return null;
    let n=0,hi=0; const list=[];
    sch.people.forEach(e=>{
      if(KCRS.includes(e.id)) return;
      const tpe0=e.tpd>0?e.tpd:(e.tpm>0?e.tpm/30:0), tpeB=d=>{const v=e.tb&&+e.tb[d.slice(0,7)];return v>0?v:tpe0}; /* target sesuai bulannya */
      let t=0,cov=0,sl=0;
      days.forEach(d=>{const i=sch.dates.indexOf(d);if(i<0||d.slice(5)==='01-01')return;/* 1 Januari toko tutup */cov++;if(String((e.c||[])[i]==null?'':(e.c||[])[i]).trim()!=='')t+=tpeB(d) /* budget harian di semua hari berkode jadwal */});
      if(!cov||!(t>0)) return;
      sl=SPS.get(e.id)||0;
      n++; if(sl>=t) hi++;
      list.push({id:e.id,brand:e.brand||'',name:e.name||e.id,zona:e.zona||'',cat:e.cat||'',t,sl,ach:sl/t});
    });
    return n?{n,hi,pc:hi/n,list}:null;
  })();
  KCSP.set(key,p); p.catch(()=>KCSP.delete(key)); return p;
}
function kcRender(){
  const box=$('kcView'); if(!box||!KCR.from) return;
  const DM=new Map(DATA.D.map(r=>[r.d,r])), dl=DATA.D.map(r=>r.d).filter(d=>d>=KCR.from&&d<=KCR.to).sort();
  if(!dl.length){box.innerHTML='<div class="empty">Tidak ada data pada rentang tanggal ini.</div>';return}
  const ds=dl.filter(d=>LYD.has(lyDate(d))), W={s:KCR.from,e:KCR.to};
  const S=(a,f)=>sum(a.map(f)), sx=S(ds,d=>DM.get(d).sx), tr=S(ds,d=>DM.get(d).tr), lsx=S(ds,d=>LYD.get(lyDate(d)).sx), ltr=S(ds,d=>LYD.get(lyDate(d)).tr);
  const bk=tr?sx/tr:null, bkL=ltr?lsx/ltr:null, g=(a,l)=>l?a/l-1:null;
  const pj=d=>sum(DIMD.filter(z=>z.d===d&&z.dim==='source'&&z.v==='Sales Project').map(z=>z.s));
  const mDays=dl;
  const pa=S(mDays,pj), tMtd=S(mDays,d=>budgetDay(d)), aMtd=S(mDays,d=>DM.get(d).sx), aP=tMtd?pa/tMtd:null;
  const gS=g(sx,lsx), gI=g(tr,ltr), gB=g(bk,bkL);
  const pc=x=>x==null||!isFinite(x)?'–':dec(x*100,1).replace(/^(-?)/,'$1')+'%', gp=x=>x==null||!isFinite(x)?'–':(x>=0?'+':'−')+dec(Math.abs(x)*100,1)+'%';
  const cls=x=>x==null?'':x<0?' kc-neg':' kc-pos';
  const pk=(arr,f,fmt)=>{if(!arr.length)return '–';const b=arr.reduce((m,d)=>f(d)>f(m)?d:m,arr[0]);return 'Tertinggi '+fd(b)+' · '+fmt(f(b))};
  const ld=(a,l,txt)=>l?'<div class="ly"><b class="'+(a>=l?'up':'dn')+'">'+(a>=l?'▲':'▼')+' '+dec(Math.abs(a/l-1)*100,1)+'%</b> <span>vs '+lyYear(W.s)+' · '+txt+'</span></div>':'';
  const tile=(k,hero)=>'<div class="kpi'+(hero?' hero':'')+(KCSEL===k.k?' kcsel':'')+'" data-k="'+k.k+'" tabindex="0" role="button" aria-label="Lihat rincian '+k.l+'"><div class="kh">'+ic(k.i)+'<span class="l">'+k.l+'</span></div><div class="vrow"><span class="v'+(k.c||'')+'">'+k.v+'</span>'+(k.extra||'')+'</div><span class="s">'+k.s+'</span>'+(k.sp?spark(k.sp):'')+(k.ly||'')+'<div class="pk">'+k.pk+'</div></div>';
  const tiles=[
    {k:'sales',i:'sales',l:'Growth Sales',v:gp(gS),c:cls(gS),s:'Rp '+nf.format(Math.round(sx))+' · LY Rp '+nf.format(Math.round(lsx)),sp:ds.map(d=>DM.get(d).sx),ly:ld(sx,lsx,'sales exclude tax'),pk:pk(ds,d=>DM.get(d).sx,x=>rp(x))},
    {k:'invoice',i:'invoice',l:'Growth Invoice',v:gp(gI),c:cls(gI),s:nf.format(tr)+' invoice · LY '+nf.format(ltr),sp:ds.map(d=>DM.get(d).tr),ly:ld(tr,ltr,'invoice NAV'),pk:pk(ds,d=>DM.get(d).tr,nf.format)},
    {k:'basket',i:'basket',l:'Growth Basket Size',v:gp(gB),c:cls(gB),s:(bk?rp(bk):'–')+' · LY '+(bkL?rp(bkL):'–'),sp:ds.map(d=>{const r=DM.get(d);return r.tr?r.sx/r.tr:0}),ly:bk&&bkL?ld(bk,bkL,'sales ÷ invoice'):'',pk:pk(ds,d=>{const r=DM.get(d);return r.tr?r.sx/r.tr:0},x=>rp(x))},
    {k:'project',i:'target',l:'Cont Sales Project',v:pc(aP),extra:aP!=null?ring(aP):'',s:'Actual project Rp '+nf.format(Math.round(pa))+' ÷ Target sales '+(tMtd?'Rp '+nf.format(Math.round(tMtd)):'–'),sp:mDays.map(pj),ly:aMtd?'<div class="ly"><b>'+dec(pa/aMtd*100,1)+'%</b> <span>dari actual sales (Rp '+nf.format(Math.round(aMtd))+')</span></div>':'',pk:pk(mDays,pj,x=>rp(x))}
  ];
  box.innerHTML='<div class="kpis kc">'+tiles.map(t=>tile(t)).join('')
    +tile({k:'acv',i:'traffic',l:'Acv Sales Person 100%',v:'<span id="kcSpC">…</span>',s:'<span id="kcSpA">menghitung…</span>',pk:'Salesperson dengan penjualan ≥ target jadwal kerja'},1)+'</div><div id="kcDetail" class="kcdet no-shot" hidden></div>'
    +'<p class="hint" style="margin-top:10px">Klik kartu untuk melihat rincian harian dan grafiknya. Periode '+fdy(KCR.from)+' sd '+fdy(KCR.to)+' ('+dl.length+' hari, default MTD). Growth dibandingkan tanggal yang sama tahun lalu ('+ds.length+' dari '+dl.length+' hari punya pembanding). Cont Sales Project = actual Sales Project ÷ target sales pada periode yang sama. Acv Sales Person 100% = porsi salesperson yang mencapai target jadwal kerja pada periode ini.</p>';
  const dayRow=(f)=>dl.map(d=>f(d));
  KCD={dl,ds,
    sales:{t:'Growth Sales',u:'Rp',cur:dayRow(d=>DM.get(d).sx),cmp:dayRow(d=>LYD.has(lyDate(d))?LYD.get(lyDate(d)).sx:null),a:'Tahun ini',b:'Tahun lalu',fmt:x=>rp(x),full:x=>nf.format(Math.round(x)),mode:'g',tot:sx,totB:lsx},
    invoice:{t:'Growth Invoice',cur:dayRow(d=>DM.get(d).tr),cmp:dayRow(d=>LYD.has(lyDate(d))?LYD.get(lyDate(d)).tr:null),a:'Tahun ini',b:'Tahun lalu',fmt:x=>nf.format(Math.round(x)),full:x=>nf.format(Math.round(x)),mode:'g',tot:tr,totB:ltr},
    basket:{t:'Growth Basket Size',cur:dayRow(d=>{const r=DM.get(d);return r.tr?r.sx/r.tr:null}),cmp:dayRow(d=>{const r=LYD.get(lyDate(d));return r&&r.tr?r.sx/r.tr:null}),a:'Tahun ini',b:'Tahun lalu',fmt:x=>rp(x),full:x=>nf.format(Math.round(x)),mode:'g',tot:bk,totB:bkL},
    project:{t:'Cont Sales Project',cur:dayRow(pj),cmp:dayRow(d=>budgetDay(d)),a:'Actual project',b:'Target sales',fmt:x=>rp(x),full:x=>nf.format(Math.round(x)),mode:'c',tot:pa,totB:tMtd}};
  kcDetail();
  const key=KCR.from+KCR.to;
  kcSalper(dl).then(r=>{if(KCR.from+KCR.to!==key||!$('kcSpA'))return;$('kcSpA').textContent=r?r.hi+' dari '+r.n+' salesperson mencapai target':'Belum ada data salesperson';$('kcSpC').textContent=r?dec(r.pc*100,1)+'%':'–'}).catch(()=>{if($('kcSpA')){$('kcSpA').textContent='Gagal memuat data salesperson';$('kcSpC').textContent='–'}});
}
let KCD=null, KCSEL=null, KCF='all';
function kcChart(labels,series,fmt){
  const W=900,H=280,L=70,R=30,T=16,B=34,n=labels.length;
  const all=series.flatMap(x=>x.v).filter(x=>x!=null&&isFinite(x)); if(!all.length) return '<div class="empty">Tidak ada data pada rentang ini.</div>';
  let mx=Math.max(...all), mn=Math.min(0,...all); if(mx===mn) mx=mn+1;
  const X=i=>L+(n>1?i*(W-L-R)/(n-1):(W-L-R)/2), Y=v=>T+(H-T-B)*(1-(v-mn)/(mx-mn));
  let g='';
  for(let k=0;k<=4;k++){const v=mn+(mx-mn)*k/4,y=Y(v);g+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y.toFixed(1)+'" y2="'+y.toFixed(1)+'" class="gl"/><text x="'+(L-8)+'" y="'+(y+4).toFixed(1)+'" text-anchor="end" class="ax">'+fmt(v)+'</text>'}
  const step=Math.max(1,Math.ceil(n/10));
  labels.forEach((l,i)=>{if(i%step===0||i===n-1)g+='<text x="'+X(i).toFixed(1)+'" y="'+(H-10)+'" text-anchor="middle" class="ax">'+l+'</text>'});
  series.forEach(x=>{let d='';x.v.forEach((v,i)=>{if(v==null||!isFinite(v))return;d+=(i>0&&x.v[i-1]!=null&&isFinite(x.v[i-1])?'L':'M')+X(i).toFixed(1)+','+Y(v).toFixed(1)});
    g+='<path d="'+d+'" fill="none" stroke="'+x.c+'" stroke-width="'+(x.dash?2.2:3.2)+'"'+(x.dash?' stroke-dasharray="7 5"':'')+' stroke-linejoin="round" stroke-linecap="round"/>'});
  g+='<line id="kcX" class="cx" y1="'+T+'" y2="'+(H-B)+'" x1="0" x2="0" style="display:none"/>'+series.map((x,k)=>'<circle id="kcP'+k+'" r="5.5" fill="'+x.c+'" stroke="#fff" stroke-width="2" style="display:none"/>').join('');
  g+='<rect id="kcHit" x="'+L+'" y="'+T+'" width="'+(W-L-R)+'" height="'+(H-T-B)+'" fill="transparent" style="touch-action:pan-y"/>';
  const leg=series.map(x=>'<span><i style="background:'+x.c+(x.dash?';opacity:.7':'')+'"></i>'+x.n+'</span>').join('');
  return {html:'<div class="kcleg">'+leg+'</div><div class="kcch"><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Grafik harian">'+g+'</svg><div id="kcTip" class="kctip" hidden></div></div>',
    bind(tipFn){
      const hit=$('kcHit'),svg=hit.ownerSVGElement,tip=$('kcTip'),line=$('kcX');
      const move=ev=>{const r=svg.getBoundingClientRect(),px=(ev.clientX-r.left)/r.width*W;
        let i=n>1?Math.round((px-L)/((W-L-R)/(n-1))):0; i=Math.max(0,Math.min(n-1,i));
        line.setAttribute('x1',X(i));line.setAttribute('x2',X(i));line.style.display='';
        series.forEach((x,k)=>{const c=$('kcP'+k),v=x.v[i];if(v==null||!isFinite(v)){c.style.display='none';return}c.setAttribute('cx',X(i));c.setAttribute('cy',Y(v));c.style.display=''});
        tip.innerHTML=tipFn(i);tip.hidden=false;
        const cw=svg.parentElement.clientWidth,tw=tip.offsetWidth,left=X(i)/W*r.width;
        tip.style.left=Math.max(4,Math.min(cw-tw-4,left-tw/2))+'px'};
      const out=()=>{line.style.display='none';tip.hidden=true;series.forEach((x,k)=>{$('kcP'+k).style.display='none'})};
      hit.addEventListener('pointermove',move);hit.addEventListener('pointerdown',move);hit.addEventListener('pointerleave',out);
    }};
}
function kcDetail(){
  const box=$('kcDetail'); if(!box) return;
  if(!KCSEL||!KCD){box.hidden=true;box.innerHTML='';return}
  const pc=x=>x==null||!isFinite(x)?'–':dec(x*100,1)+'%', gp=x=>x==null||!isFinite(x)?'–':(x>=0?'+':'−')+dec(Math.abs(x)*100,1)+'%', clsn=x=>x==null||!isFinite(x)?'':x<0?'kneg':'kpos';
  const close='<button type="button" class="kcx" id="kcClose" aria-label="Tutup rincian">✕</button>';
  if(KCSEL==='acv'){
    box.hidden=false; box.innerHTML='<div class="kch"><h3>Acv Sales Person 100%</h3>'+close+'</div><div class="empty">Memuat data salesperson…</div>';
    $('kcClose').addEventListener('click',()=>{KCSEL=null;kcRender()});
    const key=KCR.from+KCR.to;
    kcSalper(KCD.dl).then(r=>{
      if(KCR.from+KCR.to!==key||KCSEL!=='acv'||!$('kcDetail')) return;
      if(!r){box.innerHTML='<div class="kch"><h3>Acv Sales Person 100%</h3>'+close+'</div><div class="empty">Belum ada data salesperson.</div>';$('kcClose').addEventListener('click',()=>{KCSEL=null;kcRender()});return}
      const hit=r.list.filter(x=>x.ach>=1).length, rows=r.list.filter(x=>KCF==='all'||(KCF==='hit'?x.ach>=1:x.ach<1)).sort((a,b)=>b.ach-a.ach);
      const chip=(k,l)=>'<button type="button" class="chip kcf'+(KCF===k?' on':'')+'" data-f="'+k+'">'+l+'</button>';
      box.innerHTML='<div class="kch"><h3>Acv Sales Person 100%</h3>'+close+'</div>'
        +'<div class="kcsum"><div><b>'+hit+' / '+r.list.length+'</b><span>salesperson capai target</span></div><div><b>'+pc(hit/r.list.length)+'</b><span>Acv 100%</span></div></div>'
        +'<div class="kcfil">'+chip('all','Semua ('+r.list.length+')')+chip('hit','Tercapai ('+hit+')')+chip('miss','Belum ('+(r.list.length-hit)+')')+'</div>'
        +'<div class="kcsc"><table class="kcd"><thead><tr><th>#</th><th class="l">Salesperson</th><th>Zona</th><th>Target</th><th>Actual</th><th>Pencapaian</th></tr></thead><tbody>'
        +rows.map((x,i)=>'<tr><td>'+(i+1)+'</td><td class="l">'+esc(x.name)+'</td><td>'+esc(x.zona||'–')+'</td><td>'+nf.format(Math.round(x.t))+'</td><td>'+nf.format(Math.round(x.sl))+'</td><td><div class="bar"><i style="width:'+Math.min(100,x.ach*100).toFixed(0)+'%" class="'+(x.ach>=1?'ok':'no')+'"></i><b>'+pc(x.ach)+'</b></div></td></tr>').join('')+'</tbody></table></div>';
      $('kcClose').addEventListener('click',()=>{KCSEL=null;kcRender()});
      box.querySelectorAll('.kcf').forEach(b=>b.addEventListener('click',()=>{KCF=b.dataset.f;kcDetail()}));
    }).catch(()=>{box.innerHTML='<div class="kch"><h3>Acv Sales Person 100%</h3>'+close+'</div><div class="empty">Gagal memuat data salesperson.</div>'});
    return;
  }
  const K=KCD[KCSEL], dl=KCD.dl, lab=dl.map(fd), isG=K.mode==='g';
  const val=K.cur.filter(x=>x!=null), mxI=K.cur.reduce((m,v,i)=>v!=null&&(m<0||v>K.cur[m])?i:m,-1), mnI=K.cur.reduce((m,v,i)=>v!=null&&(m<0||v<K.cur[m])?i:m,-1);
  const sumBox=(l,v,sub)=>'<div><b>'+v+'</b><span>'+l+(sub?' · '+sub:'')+'</span></div>';
  const avg=KCSEL==='basket'?K.tot:(val.length?sum(val)/val.length:null);
  const head=isG?sumBox('Total periode',KCSEL==='basket'?rp(K.tot||0):K.full(K.tot),'LY '+(KCSEL==='basket'?rp(K.totB||0):K.full(K.totB)))+sumBox('Growth',gp(K.totB?K.tot/K.totB-1:null),'')
    :sumBox('Actual project',K.full(K.tot))+sumBox('Target sales',K.full(K.totB))+sumBox('Contribusi',pc(K.totB?K.tot/K.totB:null),'');
  const stats=sumBox(KCSEL==='basket'?'Basket periode':'Rata-rata/hari',avg==null?'–':K.fmt(avg))+(mxI>=0?sumBox('Tertinggi',K.fmt(K.cur[mxI]),lab[mxI]):'')+(mnI>=0?sumBox('Terendah',K.fmt(K.cur[mnI]),lab[mnI]):'');
  const ch=kcChart(lab,[{n:K.a,v:K.cur,c:'#1f5bd8'},{n:K.b,v:K.cmp,c:isG?'#8a96b0':'#f59e0b',dash:true}],K.fmt);
  const rows=dl.map((d,i)=>{const a=K.cur[i],b=K.cmp[i],r=a!=null&&b?(isG?a/b-1:a/b):null;return '<tr><td class="l">'+fdy(d)+'</td><td>'+(a==null?'–':K.full(a))+'</td><td>'+(b==null?'–':K.full(b))+'</td><td class="'+(isG?clsn(r):'')+'">'+(isG?gp(r):pc(r))+'</td></tr>'}).join('');
  box.hidden=false;
  box.innerHTML='<div class="kch"><h3>'+K.t+' · rincian harian</h3>'+close+'</div>'
    +'<div class="kcsum">'+head+stats+'</div>'
    +(typeof ch==='string'?ch:ch.html)
    +'<div class="kcsc"><table class="kcd"><thead><tr><th class="l">Tanggal</th><th>'+K.a+'</th><th>'+K.b+'</th><th>'+(isG?'Growth':'Contribusi')+'</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
  if(typeof ch!=='string') ch.bind(i=>{const a=K.cur[i],b=K.cmp[i],r=a!=null&&b?(isG?a/b-1:a/b):null;return '<b>'+fdy(dl[i])+'</b><br>'+K.a+': '+(a==null?'–':K.full(a))+'<br>'+K.b+': '+(b==null?'–':K.full(b))+'<br>'+(isG?'Growth: ':'Contribusi: ')+(isG?gp(r):pc(r))});
  $('kcClose').addEventListener('click',()=>{KCSEL=null;kcRender()});
}
if($('kcView')){
  const pick=t=>{const k=t&&t.closest('.kpi[data-k]');if(!k)return;const v=k.dataset.k;KCSEL=KCSEL===v?null:v;kcRender();if(KCSEL){const d=$('kcDetail');if(d&&!d.hidden)d.scrollIntoView({behavior:'smooth',block:'nearest'})}};
  $('kcView').addEventListener('click',e=>pick(e.target));
  $('kcView').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){if(e.target.closest&&e.target.closest('.kpi[data-k]')){e.preventDefault();pick(e.target)}}});
}
if($('kcFrom')){$('kcFrom').addEventListener('change',e=>{if(!e.target.value)return;KCR.from=e.target.value;if(KCR.to<KCR.from){KCR.to=KCR.from;$('kcTo').value=KCR.to}kcRender()});
  $('kcTo').addEventListener('change',e=>{if(!e.target.value)return;KCR.to=e.target.value;if(KCR.from>KCR.to){KCR.from=KCR.to;$('kcFrom').value=KCR.from}kcRender()})}
if($('kcShot')) $('kcShot').addEventListener('click',()=>runShot($('kcShot'),$('kcCard'),1000,'kpi-commercial-'+(KCR.to||'')+'.png',c=>c.querySelectorAll('.kcsel').forEach(x=>x.classList.remove('kcsel'))))

/* Daily Report Closing Region 1 (tabel, bisa disalin sebagai gambar) */
const PARC=new Map();
async function parLoad(d){
  PARC.set(d,null);
  try{const {data,error}=await SB.rpc('pareto_summary',{p_store:STORE,p_from:d.slice(0,8)+'01',p_to:d});
    if(error){PARC.delete(d);return}
    PARC.set(d,data||[]); if($('waDate')&&$('waDate').value===d) buildCl();
  }catch(e){PARC.delete(d)}
}
function buildRg(r,d,act,ly){
  const y=+d.slice(0,4), m=+d.slice(5,7), day=+d.slice(8), bud=budgetDay(d), kb=KB.get(d)||{};
  const n2=x=>x==null||isNaN(x)?'-':x.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}), n=x=>x==null||isNaN(x)?'-':en(x), p0=x=>x==null||!isFinite(x)?'-':Math.round(x*100)+'%', p2=x=>x==null||!isFinite(x)?'-':(x*100).toFixed(2)+'%';
  const g=(a,l)=>l?a/l-1:null, v=id=>clVal(id)!=null?clVal(id):(waVal(id)!=null?waVal(id):null);
  const lc=ly?ly.cin:0, lt=ly?ly.tr:0, lS=ly?ly.sx:0, eF=r.cin?r.tr/r.cin:null, eL=lc?lt/lc:null, bk=r.tr?act/r.tr:null, bkL=lt?lS/lt:null;
  const dm=(dim,val)=>sum(DIMD.filter(z=>z.d===d&&z.dim===dim&&z.v===val).map(z=>z.s));
  const T=(cls,h)=>'<table class="rgt '+cls+'">'+h+'</table>', th=(t,c,x)=>'<th'+(c?' colspan="'+c+'"':'')+(x?' class="'+x+'"':'')+'>'+t+'</th>', td=(t,x)=>'<td'+(x?' class="'+x+'"':'')+'>'+t+'</td>';
  const tag=t=>'<div class="rgtag">'+t+'</div>';
  const neg=x=>x!=null&&x<0?'rneg':'';
  const row=(a)=>'<tr>'+a+'</tr>';
  const BLN=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'], ST='PERCETAKAN NEGARA';
  let h='<div class="rgdate" style="margin:0 0 6px 0"><b>Periode</b> &nbsp; '+day+' '+BLN[m-1]+' '+y+'</div>';
  const thr=(t,rs,x)=>'<th rowspan="'+rs+'"'+(x?' class="'+x+'"':'')+'>'+t+'</th>', tot=(c)=>c.replace(/class="num/g,'class="tot num');
  // 1 TIEB
  const gS=g(act,lS), gT=g(r.cin,lc), gI=g(r.tr,lt), gE=g(eF,eL), gB=g(bk,bkL);
  const tieb=[bud?n(bud):'-',n(act),lS?n(lS):'-',p0(bud?act/bud:null),'<span class="'+neg(gS)+'">'+p2(gS)+'</span>',n(r.cin),n(lc),p2(gT),n(r.tr),n(lt),p2(gI),p2(eF),p2(eL),p2(gE),n(bk),n(bkL),'<span class="'+neg(gB)+'">'+p2(gB)+'</span>'];
  const cells=(c)=>c.map((x,i)=>td(x,'num'+(i===3?' acv':'')+(i===4?' gw':''))).join('');
  h+=tag('TIEB')+T('w1',row(thr('Store',2,'st')+th('SALES',5)+th('TRAFFIC',2)+thr('GRW',2)+th('INVOICE',2)+thr('GRW',2)+th('E TRAFFIC',2)+thr('GRW',2)+th('BASKET SIZE',2)+thr('GRW',2))+row(['Budget','Actual','LY','ACV','GRW','ACT','LY','ACT','LY','ACT','LY','ACT','LY'].map(x=>th(x)).join(''))
    +row(td(ST,'store')+cells(tieb))+row(td('Total','tot')+tot(cells(tieb))));
  // 2 inventory
  const RGI=[...RGINV.slice(0,9),['MS','Miscellaneous'],...RGINV.slice(9)];
  const inv=RGI.map(([k])=>RGVAL[k]), invT=sum(inv.map(x=>x||0)), anyInv=inv.some(x=>x!=null);
  h+=tag('VALUE INVENTORY CLASS A')+T('w2',row(th('STORE',1,'st')+RGI.map(([k])=>th(({AP:'APP',BT:'BATH',BM:'BM',DW:'DW',EL:'EL',FW:'FW',HW:'HW',HS:'HS HB',KC:'KTC',MS:'MCL',PS:'PS',PL:'PL',TL:'TL'})[k]||k)).join('')+th('TOTAL INV CLASS A'))
    +row(td(ST,'store')+inv.map(x=>td(n2(x),'num')).join('')+td(anyInv?n2(invT):'-','num'))+row(td('TOTAL','tot')+inv.map(x=>td(n(x),'tot num')).join('')+td(anyInv?n(invT):'-','tot num')));
  // 3 DSL
  const pd=clVal('clPdd'), ot=clVal('clOt'), rs=['rgRi','rgRt','rgRk','rgRd','rgRs','rgRl'].map(i=>clVal(i)), rsT=sum(rs.map(x=>x||0));
  const dmP=clVal('rgDmPd'), dmO=clVal('rgDmOt'), dmL=clVal('rgDmLate');
  const dslc=[n(pd),n(ot),p2(pd&&ot!=null?ot/pd:null),...rs.map(n),rs.some(x=>x!=null)?n(rsT):'-',n(dmP),n(dmO),n(dmL),p2(dmP&&dmO!=null?dmO/dmP:null),p2(dmP&&dmL!=null?(dmP-dmL)/dmP:null)];
  const dc=c=>c.map((x,i)=>td(x,'num'+(i===2||i===13||i===14?' acv':''))).join('');
  h+=tag('DSL')+T('w3',row(thr('STORE',2,'st')+th('DSL Daily',2)+thr('Service level',2)+th('Reason keterlambatan Daily',7)+th('DSL MTD',5))+row(['PD','OT','Internal','Tbt','Req kons','Dc','Supp','Lain 2','Total','PD','OT ALL','LATE RC','% DSL ALL','% DSL RC'].map(x=>th(x)).join(''))
    +row(td(ST,'store')+dc(dslc))+row(td('TOTAL','tot')+tot(dc(dslc))));
  // 4 waiting time
  const tsec=x=>{const q=String(x||'').trim().match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?$/);return q?+q[1]*3600+ +q[2]*60+(+q[3]||0):null}, tfmt=x=>{if(x==null||!isFinite(x))return '-';x=Math.round(x);return Math.floor(x/3600)+':'+pad2(Math.floor(x%3600/60))+':'+pad2(x%60)};
  const ach=(dr,t)=>dr>0&&t!=null?p2(1-t/dr):'-';
  const pw=clVal('rgWt'), pdr=clVal('rgDr'), p10=clVal('rgW10'), gw=clVal('rgGw'), gdr=clVal('rgGd'), g10=clVal('rgG10'), mdr=clVal('rgMd'), m10=clVal('rgM10');
  const anyW=pdr!=null||gdr!=null, tdr=anyW?(pdr||0)+(gdr||0):null, t10=(p10!=null||g10!=null)?(p10||0)+(g10||0):null;
  const sp=tsec(pw), sg=tsec(gw); let tav=null;
  if(sp!=null&&sg!=null&&(pdr||0)+(gdr||0)>0) tav=(sp*(pdr||0)+sg*(gdr||0))/((pdr||0)+(gdr||0)); else if(sp!=null&&sg==null) tav=sp; else if(sg!=null&&sp==null) tav=sg;
  const wt=[pw||'-',n(pdr),n(p10),ach(pdr,p10),gw||'-',n(gdr),n(g10),ach(gdr,g10),tfmt(tav),n(tdr),n(t10),ach(tdr,t10),n(mdr),n(m10),ach(mdr,m10)], wc=c=>c.map((x,i)=>td(x,'num'+(i===3||i===7||i===11||i===14?' acv':''))).join('');
  h+=tag('WATING TIME')+T('w4 w7',row(th('Store Name',1,'st')+th('AWT PND DAILY',4)+th('AWT GUDANG DAILY',4)+th('TOTAL AWT PND &amp; GUDANG DAILY',4)+th('TOTAL AWT PND &amp; GUDANG MTD',3))+row(th('')+['Rata rata waktu tunggu','Total DR','> 10 MENIT','Achievement','Rata rata waktu tunggu','Total DR','> 10 MENIT','Achievement','Rata rata waktu tunggu','Total DR','> 10 MENIT','Achievement','Total DR','> 10 MENIT','Achievement'].map(x=>th(x)).join(''))
    +row(td(ST,'store')+wc(wt))+row(td('','tot')+tot(wc(wt))));
  // 5 salper, bathroom, protection
  const sa=v('rgSa'), s2=v('rgS2'), bb=budgetDay(d,'BATHROOM'), bl=LYC.get(lyDate(d)+'|BATHROOM')||0, ba=sum(DATA.C.filter(c=>c[0]===d&&c[1]==='BATHROOM').map(c=>c[2])), gb=g(ba,bl);
  const pa=waVal('waQa'), pb=kb.pq, mk=d.slice(0,7), pTm=sum([...KB].filter(([k])=>k.slice(0,7)===mk).map(([k,x])=>x.pq||0));
  const sb=[n(sa),n(s2),p0(sa&&s2!=null?s2/sa:null),bb?n(bb):'-',bl?n(bl):'-',n(ba),p0(bb?ba/bb:null),'<span class="'+neg(gb)+'">'+(gb==null?'-':Math.round(gb*100)+'%')+'</span>',
    n(pa),n(pb),p0(pb&&pa!=null?pa/pb:null),WAM>0?n(WAM):'-',pTm?n(pTm):'-',p0(pTm&&WAM>0?WAM/pTm:null)];
  const bc=c=>c.map((x,i)=>td(x,'num'+(i===2||i===6||i===10||i===13?' acv':''))).join('');
  h+=tag('SALPER JUALAN &gt;2 CATEGORY &amp; SALES BATHROOM')+T('w6',row(thr('STORE',2,'st')+th('SALPER JUALAN &gt;2 CATEGORY',3)+th('SALES BATHROOM',5)+th('MITRA10 PROTECTION',6))+row(['ALL SALPER','SALPER &gt;2 CAT','CTR&gt;2 CATEGORY','BUDGET','LAST YEARS','ACTUAL','ACH','GRW','Ach Daily','Target','% Achv','Ach MTD','Target','% Achv'].map(x=>th(x)).join(''))
    +row(td(ST,'store')+bc(sb))+row(td('TOTAL','tot')+tot(bc(sb))));
  // 6 project / member / pareto
  const pj=dm('source','Sales Project'), mr=waVal('waMa'), mn=v('rgMn'), sm=clVal('clSm');
  if(!PARC.has(d)) parLoad(d);
  const pr0=PARC.get(d), pr=pr0&&pr0.length?pr0:null, pf=d.slice(0,8)+'01', mtdStore=sum(DATA.D.filter(x=>x.d>=pf&&x.d<=d).map(x=>x.sx));
  const pDay=pr?pr.find(x=>x.sale_date===d):null, pInv=pr?(pDay?pDay.invoice:0):null, pSal=pr?(pDay?+pDay.sales:0):null;
  const pInvM=pr?sum(pr.map(x=>+x.invoice)):null, pSalM=pr?sum(pr.map(x=>+x.sales)):null;
  const mem=[n(pj),p2(act?pj/act:null),n(mr),n(mn),p0(mr&&mn!=null?mn/mr:null),n(sm),p2(act&&sm!=null?sm/act:null),
    n(pInv),n(pSal),p2(pr&&act?pSal/act:null),n(pInvM),n(pSalM),p2(pr&&mtdStore?pSalM/mtdStore:null),mtdStore?n(mtdStore):'-'];
  const mc=c=>c.map((x,i)=>td(x,'num'+(i===1||i===4||i===6||i===9||i===12?' acv':''))).join('');
  h+=tag('SALES PROJECT,MEMBER, CUST PARETO')+T('w4',row(th('Store Name',1,'st')+th('Sales project',2)+th('New Member',5)+th('Customer pareto Daily',3)+th('Customer pareto MTD',4))+row(th('')+['Actual Project','Contribusi','Member registrasi','New member transaksi','NEMS','Sales new member','Cont sales new member','Invoice','Sales','Ctr sales to store','Invoice','Sales','Ctr sales to store','MTD Sales Store'].map(x=>th(x)).join(''))
    +row(td(ST,'store')+mc(mem))+row(td('','tot')+tot(mc(mem))));
  $('rgView').innerHTML=h;
}

/* Salin tabel Region 1 agar bisa ditempel ke Excel (sel, warna, dan gabungan kolom ikut) */
function rgExcelParts(){
  const src=$('rgView'); if(!src.querySelector('table')) return null;
  const clone=src.cloneNode(true), so=[src,...src.querySelectorAll('*')], co=[clone,...clone.querySelectorAll('*')];
  const props=['background-color','color','font-weight','font-size','font-family','text-align','padding-top','padding-right','padding-bottom','padding-left','white-space','border-top','border-right','border-bottom','border-left'];
  so.forEach((o,i)=>{const d=co[i],cs=getComputedStyle(o);if(!d||!d.style)return;
    d.style.cssText=props.map(p=>{let v=cs.getPropertyValue(p);if(p.startsWith('border-')&&!v)v=['width','style','color'].map(k=>cs.getPropertyValue(p+'-'+k)).join(' ');return p+':'+v}).join(';')+';';
    if(o.tagName==='TABLE'){d.style.borderCollapse='collapse';d.style.width='auto'}});
  clone.querySelectorAll('table').forEach(t=>t.setAttribute('border','1'));
  clone.querySelectorAll('.rgsp').forEach(e=>e.replaceWith(document.createElement('br')));
  const html='<html><head><meta charset="utf-8"></head><body>'+clone.innerHTML.replace(/<table/g,'<br><table')+'</body></html>';
  const lines=[];
  src.querySelectorAll(':scope > *').forEach(el=>{
    if(el.tagName==='TABLE'){el.querySelectorAll('tr').forEach(tr=>{const r=[];tr.querySelectorAll('th,td').forEach(c=>{r.push(c.innerText.trim());for(let k=1;k<(+c.getAttribute('colspan')||1);k++)r.push('')});lines.push(r.join('\t'))});lines.push('')}
    else if(el.classList.contains('rgsp')) lines.push(''); else lines.push(el.innerText.trim());
  });
  return {html,text:lines.join('\n')};
}
/* ===== Penulis XLSX mini (tanpa library): sel, warna, border, sel gabungan ===== */
const XL={
  crcT:null,
  crc(u){if(!XL.crcT){XL.crcT=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;XL.crcT[n]=c>>>0}}let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=XL.crcT[(c^u[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0},
  zip(files){const enc=new TextEncoder(),parts=[],cen=[];let off=0;
    const w16=(a,v)=>a.push(v&255,(v>>8)&255), w32=(a,v)=>a.push(v&255,(v>>8)&255,(v>>16)&255,(v>>>24)&255);
    files.forEach(([name,txt])=>{const nb=enc.encode(name),d=enc.encode(txt),crc=XL.crc(d),h=[];
      w32(h,0x04034b50);w16(h,20);w16(h,0x0800);w16(h,0);w16(h,0);w16(h,0x21);w32(h,crc);w32(h,d.length);w32(h,d.length);w16(h,nb.length);w16(h,0);
      parts.push(new Uint8Array(h),nb,d);
      const c=[];w32(c,0x02014b50);w16(c,20);w16(c,20);w16(c,0x0800);w16(c,0);w16(c,0);w16(c,0x21);w32(c,crc);w32(c,d.length);w32(c,d.length);w16(c,nb.length);w16(c,0);w16(c,0);w16(c,0);w16(c,0);w32(c,0);w32(c,off);
      cen.push(new Uint8Array(c),nb);off+=h.length+nb.length+d.length});
    let cl=0;cen.forEach(x=>cl+=x.length);const e=[];w32(e,0x06054b50);w16(e,0);w16(e,0);w16(e,files.length);w16(e,files.length);w32(e,cl);w32(e,off);w16(e,0);
    return new Blob([...parts,...cen,new Uint8Array(e)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})},
  esc:s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,''),
  col(i){let s='';i++;while(i>0){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26)}return s},
  /* rows: [[{t,v,bg,fg,b,sz,al,bd,cs,rs,nf}]] ; cs/rs = colspan/rowspan ; v = angka (opsional) */
  build(rows,colW,name){
    const fonts=['<font><sz val="10"/><name val="Calibri"/></font>'],fills=['<fill><patternFill patternType="none"/></fill>','<fill><patternFill patternType="gray125"/></fill>'],borders=['<border><left/><right/><top/><bottom/><diagonal/></border>'],xfs=['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'],nfs=[];
    const mp={font:{},fill:{},bd:{},xf:{},nf:{}};
    const idx=(arr,m,key,xml)=>{if(m[key]==null){m[key]=arr.length;arr.push(xml)}return m[key]};
    const hex=c=>c?String(c).replace('#','').toUpperCase().padStart(6,'0'):null;
    const style=c=>{
      const fg=hex(c.fg),bg=hex(c.bg),bd=hex(c.bd);
      const f=idx(fonts,mp.font,[c.b?1:0,fg,c.sz||10].join('|'),'<font>'+(c.b?'<b/>':'')+'<sz val="'+(c.sz||10)+'"/>'+(fg?'<color rgb="FF'+fg+'"/>':'')+'<name val="Calibri"/></font>');
      const fl=bg?idx(fills,mp.fill,bg,'<fill><patternFill patternType="solid"><fgColor rgb="FF'+bg+'"/><bgColor indexed="64"/></patternFill></fill>'):0;
      const b=bd?idx(borders,mp.bd,bd,'<border>'+['left','right','top','bottom'].map(s=>'<'+s+' style="thin"><color rgb="FF'+bd+'"/></'+s+'>').join('')+'<diagonal/></border>'):0;
      let nf=0;if(c.nf){if(mp.nf[c.nf]==null){mp.nf[c.nf]=164+nfs.length;nfs.push('<numFmt numFmtId="'+mp.nf[c.nf]+'" formatCode="'+XL.esc(c.nf)+'"/>')}nf=mp.nf[c.nf]}
      const al=c.al==='center'?'center':c.al==='right'?'right':'left';
      return idx(xfs,mp.xf,[f,fl,b,nf,al].join('|'),'<xf numFmtId="'+nf+'" fontId="'+f+'" fillId="'+fl+'" borderId="'+b+'" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="'+al+'" vertical="center" wrapText="1"/></xf>')};
    const occ={},merges=[];let sheet='';
    rows.forEach((r,ri)=>{let ci=0,x='';
      if(r.h)sheet+='';
      r.forEach(c=>{while(occ[ri+','+ci])ci++;
        const cs=c.cs||1,rs=c.rs||1,s=style(c),ref=XL.col(ci)+(ri+1);
        if(c.v!=null&&c.v!==''&&typeof c.v==='number')x+='<c r="'+ref+'" s="'+s+'"><v>'+c.v+'</v></c>';
        else if(c.t!=null&&c.t!=='')x+='<c r="'+ref+'" s="'+s+'" t="inlineStr"><is><t xml:space="preserve">'+XL.esc(c.t)+'</t></is></c>';
        else x+='<c r="'+ref+'" s="'+s+'"/>';
        for(let a=0;a<rs;a++)for(let b2=0;b2<cs;b2++){if(a||b2){occ[(ri+a)+','+(ci+b2)]=s;if(!a)x+='<c r="'+XL.col(ci+b2)+(ri+1)+'" s="'+s+'"/>'}}
        if(cs>1||rs>1)merges.push(ref+':'+XL.col(ci+cs-1)+(ri+rs));
        ci+=cs});
      // sel yang tertutup rowspan dari baris atas
      const extra=[];Object.keys(occ).forEach(k=>{const [a,b2]=k.split(',').map(Number);if(a===ri&&!r.some((_,i)=>0)&&occ[k]!=null&&typeof occ[k]==='number'&&!x.includes('r="'+XL.col(b2)+(ri+1)+'"'))extra.push([b2,'<c r="'+XL.col(b2)+(ri+1)+'" s="'+occ[k]+'"/>'])});
      const all=[];const re=/<c r="([A-Z]+)\d+"[\s\S]*?(?:\/>|<\/c>)/g;let m;const cells=[];
      // urutkan sel per kolom
      const seg=x.match(/<c r="[A-Z]+\d+"[^>]*?(?:\/>|>[\s\S]*?<\/c>)/g)||[];
      const colN=s=>{const L=s.match(/r="([A-Z]+)/)[1];let n=0;for(const ch of L)n=n*26+ch.charCodeAt(0)-64;return n};
      const merged=seg.concat(extra.map(e=>e[1])).sort((p,q)=>colN(p)-colN(q));
      sheet+='<row r="'+(ri+1)+'">'+merged.join('')+'</row>'});
    const maxc=Math.max(...rows.map(r=>r.reduce((a,c)=>a+(c.cs||1),0)),1);
    const cols='<cols>'+Array.from({length:maxc},(_,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+((colW&&colW[i])||14)+'" customWidth="1"/>').join('')+'</cols>';
    const sh='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView showGridLines="0" workbookViewId="0"/></sheetViews>'+cols+'<sheetData>'+sheet+'</sheetData>'+(merges.length?'<mergeCells count="'+merges.length+'">'+merges.map(m=>'<mergeCell ref="'+m+'"/>').join('')+'</mergeCells>':'')+'</worksheet>';
    const st='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'+(nfs.length?'<numFmts count="'+nfs.length+'">'+nfs.join('')+'</numFmts>':'')+'<fonts count="'+fonts.length+'">'+fonts.join('')+'</fonts><fills count="'+fills.length+'">'+fills.join('')+'</fills><borders count="'+borders.length+'">'+borders.join('')+'</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="'+xfs.length+'">'+xfs.join('')+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
    const H='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    return XL.zip([
      ['[Content_Types].xml',H+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
      ['_rels/.rels',H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml',H+'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="'+XL.esc(name||'Sheet1')+'" sheetId="1" r:id="rId1"/></sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels',H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
      ['xl/styles.xml',st],['xl/worksheets/sheet1.xml',sh]])}
};

function rgXlsxRows(){
  const src=$('rgView'); if(!src.querySelector('table')) return null;
  const hx=c=>{const m=String(c).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);if(!m||(m[4]!=null&&+m[4]===0))return null;return [m[1],m[2],m[3]].map(x=>(+x).toString(16).padStart(2,'0')).join('')};
  const cellOf=el=>{const cs=getComputedStyle(el),t=el.innerText.replace(/\s+/g,' ').trim(),tn=t.replace(/,/g,'');
    const o={t,bg:hx(cs.backgroundColor),fg:hx(cs.color),b:(+cs.fontWeight>=600)?1:0,sz:Math.max(8,Math.min(14,Math.round(parseFloat(cs.fontSize)*0.75))),al:cs.textAlign==='center'?'center':(cs.textAlign==='right'||cs.textAlign==='end')?'right':'left',bd:hx(cs.borderTopColor)||'C9D1E3',cs:+el.getAttribute('colspan')||1,rs:+el.getAttribute('rowspan')||1};
    if(/^-?\d{1,3}(,\d{3})*(\.\d+)?$/.test(t)||/^-?\d+(\.\d+)?$/.test(t)){o.v=+tn;o.nf=/\./.test(t)?'#,##0.00':'#,##0';o.al=o.al==='left'?'right':o.al}
    return o};
  const rows=[];
  src.querySelectorAll(':scope > *').forEach(el=>{
    if(el.tagName==='TABLE') el.querySelectorAll('tr').forEach(tr=>rows.push([...tr.querySelectorAll('th,td')].map(cellOf)));
    else if(el.classList.contains('rgsp')) rows.push([]);
    else {const c=cellOf(el);c.cs=3;c.b=1;c.bd=null;c.al='left';rows.push([c]);}
  });
  return rows;
}
$('rgExcel').addEventListener('click',()=>{
  const b=$('rgExcel'), old=b.textContent;
  try{
    const rows=rgXlsxRows(); if(!rows) return;
    const blob=XL.build(rows.map(r=>r.length?r:[{t:''}]),[14,16,16,16,16,16,16,16,16,16,16,16,16,16,16,16,16,16,16,16],'Report Closing');
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='report-closing-region-'+$('waDate').value+'.xlsx';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
    b.textContent='Excel terunduh';
  }catch(e){b.textContent='Gagal membuat Excel'}
  setTimeout(()=>{b.textContent=old},3000);
});
$('rgShot').addEventListener('click',()=>runShot($('rgShot'),$('rgView'),2760,'report-closing-region-'+$('waDate').value+'.png',c=>{c.classList.add('rgbig');c.querySelectorAll('table.w2 td.num').forEach(x=>{x.textContent=x.textContent.replace(/\.\d+$/,'')})}));

async function saveWa(){
  if(!canWrite||!SB||!WAD) return;
  const row={store_code:STORE,report_date:WAD};WAK.forEach(([id,c])=>row[c]=waVal(id));
  row.extra={};CLK.forEach(id=>{row.extra[id]=clVal(id)});
  try{const {error}=await SB.from('store_report_manual').upsert(row,{onConflict:'store_code,report_date'});$('waMsg').textContent=error?'Gagal menyimpan kolom manual':'Kolom manual tersimpan'}catch(e){$('waMsg').textContent='Gagal menyimpan kolom manual'}
}
async function renderWa(){
  const D=DATA.D, inp=$('waDate');
  WAK.forEach(([id])=>{$(id).disabled=!canWrite});CLK.forEach(id=>{$(id).disabled=!canWrite});
  if(!$('clTime').value){const n=new Date();$('clTime').value='21:00'}
  if(!D.length){$('waText').value='Belum ada data. Unggah laporan lewat tombol Unggah.';return}
  const dates=D.map(r=>r.d).sort();
  inp.min=dates[0]; inp.max=dates[dates.length-1];
  /* Cut off hari laporan: sebelum jam CUTOFF_JAM pagi, laporan masih milik kemarin (omset sampai jam itu tetap dihitung ke hari kemarin) */
  if(!inp.value||!dates.includes(inp.value)){const eff=reportDay(),ok=dates.filter(x=>x<=eff);inp.value=ok.length?ok[ok.length-1]:dates[dates.length-1]}
  if(!$('waTime').value){const n=new Date();$('waTime').value=pad2(n.getHours())+':'+pad2(n.getMinutes())}
  const d=inp.value;
  if(WAD!==d){
    WAD=d; WAK.forEach(([id])=>{$(id).value=''}); CLK.forEach(id=>{$(id).value=''}); $('waQa').placeholder='';
    if(SB){try{const {data:bq}=await SB.from('store_day_brand').select('sale_date,qty').eq('store_code',STORE).eq('master_brand','BCA').gte('sale_date',d.slice(0,8)+'01').lte('sale_date',d);
      const q=(bq||[]).filter(x=>x.sale_date===d).reduce((a,x)=>a+(+x.qty||0),0); WAQ=q>0?q:(DATA.C.some(c=>c[0]===d)?0:null); WAM=(bq||[]).reduce((a,x)=>a+(+x.qty||0),0)}catch(e){WAQ=null;WAM=0}}
    WSP=null;
    if(SB){try{const {data:sp}=await SB.rpc('salper_day_counts',{p_store:STORE,p_date:d});const x=Array.isArray(sp)?sp[0]:sp;
      if(x&&x.all_salper>0){x.src='penjualan';
        // total salper = salesperson yang terjadwal masuk (S/P/M) di jadwal project salesperson
        try{const {data:sc}=await jadwal(SB,STORE);const doc=sc&&sc.doc,i=doc&&Array.isArray(doc.dates)?doc.dates.indexOf(d):-1;
          if(i>=0&&Array.isArray(doc.people)){const RS=['S10005-0000000706','S10005-0000000517','S10005-0000000704'];const c=doc.people.filter(e=>!RS.includes(e.id)&&/^[SPM](?:[\/.].*)?$/.test(String((e.c||[])[i]||''))).length;if(c>0){x.all_salper=c;x.src='jadwal'}}}catch(e2){}
        if(WAD===d)WSP=x}}catch(e){}}
    if(SB){try{const {data}=await SB.from('store_report_manual').select('*').eq('store_code',STORE).eq('report_date',d).maybeSingle();
      if(WAD===d&&data){WAK.forEach(([id,c])=>{$(id).value=data[c]==null?'':data[c]});const ex=data.extra||{};CLK.forEach(id=>{$(id).value=ex[id]==null?'':ex[id]});['clTt','clIt','clBt','rgMr','rgP2','rgO2'].forEach(id=>{$(id).value=''})}}catch(e){}}
  }
  if(WSP){$('rgSa').value=WSP.all_salper;$('rgS2').value=WSP.salper_gt2;$('rgSa').disabled=$('rgS2').disabled=true;$('rgSa').title=$('rgS2').title=(WSP.src==='jadwal'?'All salper: salesperson terjadwal masuk (jadwal project salesperson). >2 kategori: dari penjualan harian':'Otomatis dari data penjualan salesperson harian')}else{$('rgSa').title=$('rgS2').title='Belum ada data salesperson tanggal ini, isi manual'}
  {const k=KB.get(d)||{},ph=(id,x)=>{$(id).placeholder=x!=null?'budget '+en(x):''};ph('waQt',k.pq);ph('clTt',k.tr);ph('clIt',k.iv);ph('clBt',k.bs)}
  if(WAQ!=null){$('waQa').value=WAQ;$('waQa').disabled=true;$('waQa').title='Otomatis dari Master Brand BCA'}else{$('waQa').title='Belum ada laporan detail tanggal ini';$('waQa').placeholder='belum ada data detail'}
  buildWa();
}
['waDate'].forEach(id=>$(id).addEventListener('change',()=>{renderWa()}));
$('waTime').addEventListener('input',buildWa);
WAK.forEach(([id])=>$(id).addEventListener('input',()=>{buildWa();clearTimeout(WAT);WAT=setTimeout(saveWa,700)}));
CLK.forEach(id=>$(id).addEventListener('input',()=>{buildCl();clearTimeout(WAT);WAT=setTimeout(saveWa,700)}));
$('clTime').addEventListener('input',buildCl);
$('clCopy').addEventListener('click',()=>copyTxt('clText','clMsg'));
$('clSend').addEventListener('click',()=>{window.open('https://wa.me/?text='+encodeURIComponent($('clText').value),'_blank','noopener')});
async function copyTxt(tid,mid){
  const t=$(tid).value, m=$(mid);
  try{await navigator.clipboard.writeText(t);m.textContent='Teks tersalin. Tempel di grup WhatsApp (Ctrl+V)'}
  catch(e){$(tid).select();try{document.execCommand('copy');m.textContent='Teks tersalin'}catch(e2){m.textContent='Tidak bisa menyalin, blok teks lalu salin manual'}}
  setTimeout(()=>{m.textContent=''},3500);
}
$('waCopy').addEventListener('click',()=>copyTxt('waText','waMsg'));
$('waSend').addEventListener('click',()=>{window.open('https://wa.me/?text='+encodeURIComponent($('waText').value),'_blank','noopener')});
$('brClose').addEventListener('click',closeBrand);
$('brOv').addEventListener('click',e=>{if(e.target===$('brOv'))closeBrand()});
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(!$('exOv').hidden){exClose()}else if(!$('spOv').hidden){$('spOv').hidden=true}else if(!$('simOv').hidden){$('simOv').hidden=true;document.body.style.overflow=''}else if(!$('itOv').hidden)closeItems();else if(!$('brOv').hidden)closeBrand()});
$('brShot').addEventListener('click',()=>runShot($('brShot'),$('brPanel'),1140,'brand-'+String(brCat||'kategori').toLowerCase().replace(/\W+/g,'-')+'.png'));
$('chips').addEventListener('click',e=>{const c=e.target.closest('.chip');if(!c)return;const r=presetRange(c.dataset.p);setRange(r[0],r[1])});

const tip=$('tip');
document.addEventListener('mouseover',e=>{const t=e.target.closest('[data-tip]');if(t){tip.textContent=t.getAttribute('data-tip');tip.style.opacity=1}else tip.style.opacity=0});
document.addEventListener('mousemove',e=>{tip.style.left=Math.min(e.clientX+12,innerWidth-250)+'px';tip.style.top=(e.clientY+14)+'px'});

/* ---------- Sesi, peran, dan pemuatan data ---------- */
const CFG=window.APP_CONFIG||{};
const SB=(window.supabase&&CFG.SUPABASE_URL&&CFG.SUPABASE_PUBLISHABLE_KEY&&!/YOUR-/.test(CFG.SUPABASE_URL))?window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_PUBLISHABLE_KEY):null;
let canWrite=false, isAdmin=false;
/* ---------- Simulasi budget (hanya admin, tabel sim_budget_day terpisah dari budget resmi) ---------- */
let SIM=new Map(), SIMYM='', simT={};
async function simOpen(){
  const ym=reportDay().slice(0,7), y=+ym.slice(0,4), m=+ym.slice(5,7); SIMYM=ym; SIM=new Map();
  $('simOv').hidden=false; document.body.style.overflow='hidden'; $('simRows').innerHTML='<tr><td colspan="8">Memuat…</td></tr>';
  const {data,error}=await SB.from('sim_budget_day').select('sim_date,weight,manual_amount,event_name').eq('store_code',STORE).gte('sim_date',ym+'-01').lte('sim_date',ym+'-'+pad(dim(y,m)));
  if(error){$('simRows').innerHTML='<tr><td colspan="8">Gagal memuat simulasi: '+esc(error.message)+'</td></tr>';return}
  (data||[]).forEach(r=>SIM.set(r.sim_date,{m:r.manual_amount==null?null:+r.manual_amount,e:r.event_name||''}));
  simRender();
}
// Rencana per hari = budget simulasi yang diisi; kosong = budget resmi hari itu. Rencana dibagi ke zona sesuai porsi budget resmi tiap zona bulan ini.
function simZones(y,m){
  const t=monthBudget(y,m), z=new Map();
  Object.keys(ZONA).forEach(c=>{const b=monthBudget(y,m,c); if(b) z.set(ZONA[c],(z.get(ZONA[c])||0)+b)});
  return [...z.keys()].sort().map(k=>[k,t?z.get(k)/t:0,z.get(k)]); // [zona, porsi, target zona bulan ini]
}
// Baris ringkasan per zona: aktual MTD, proyeksi akhir bulan (MTD + budget simulasi × porsi zona), target, dan % pencapaian proyeksi
function simZoneRows(Z,past,mtd,tot,proy,target){
  const ps=new Set(past), az={}; DATA.C.forEach(c=>{if(ps.has(c[0])){const k=zn(c[1]);az[k]=(az[k]||0)+c[2]}});
  const pill=(a,b)=>{if(!b)return '–';const pc=a/b,cl=pc>=1?'good':pc>=.9?'warn':'crit';return '<span class="pill '+cl+'">'+dec(pc*100,1)+'%</span>'};
  const row=(l,st,f,c)=>'<tr class="zrow'+(c?' '+c:'')+'"><td colspan="3">'+l+'</td><td class="num r">'+st+'</td>'+Z.map(z=>'<td class="num r">'+f(z)+'</td>').join('')+'<td></td><td></td></tr>';
  return row('Aktual MTD',rp(mtd),([k])=>rp(az[k]||0),'zfirst')
    +row('Proyeksi akhir bulan',rp(proy),([k,p])=>rp((az[k]||0)+tot*p))
    +row('Target bulan',rp(target),([,,b])=>rp(b))
    +row('<b>Pencapaian proyeksi</b>',pill(proy,target),([k,p,b])=>pill((az[k]||0)+tot*p,b),'zach');
}
function simRender(){
  const ym=SIMYM, y=+ym.slice(0,4), m=+ym.slice(5,7), n=dim(y,m), today=reportDay();
  const days=Array.from({length:n},(_,i)=>ym+'-'+pad(i+1)), Dm=new Map(DATA.D.map(r=>[r.d,r]));
  const target=monthBudget(y,m), mtd=sum(days.filter(d=>d<today).map(d=>(Dm.get(d)||{sx:0}).sx));
  const fut=days.filter(d=>d>=today), sisa=target-mtd, g=d=>SIM.get(d)||{m:null,e:''}, Z=simZones(y,m);
  const plan=d=>{const s=g(d);return s.m!=null?s.m:budgetDay(d)}, tot=sum(fut.map(plan)), proy=mtd+tot, gap=proy-target;
  SIMLAST={Z,ev:fut.filter(d=>g(d).e).map(d=>[d,plan(d),g(d).e])};
  const rf=v=>'Rp '+nf.format(Math.round(v));
  const t=(l,v,s,c)=>'<div class="tg-t'+(c?' '+c:'')+'"><span class="l">'+l+'</span><span class="v">'+v+'</span><span class="s">'+s+'</span></div>';
  $('simSub').textContent=CKBLN(m)+' '+y+' · hari ini '+fd(today);
  $('simKpi').innerHTML=target?[t('Target bulan',rp(target),'budget resmi'),t('Aktual MTD',rp(mtd),'s.d. '+(mtd?fd(addDays(today,-1)):'–')),t('Sisa target',rp(Math.max(0,sisa)),sisa<0?'target sudah tercapai':'yang harus dikejar'),t('Sisa hari',fut.length+' hari','termasuk hari ini'),t('Proyeksi akhir bulan',rp(proy),'aktual MTD + budget simulasi · '+dec(proy/target*100,1)+'% target','simpro'),t('Proyeksi vs target',gap<0?'<span class="negbox">Kurang '+rp(-gap)+'</span>':'<span class="posbox">Lebih '+rp(gap)+'</span>',gap<0?'tambah budget simulasi di hari tertentu':'proyeksi melampaui target')].join(''):'<p class="hint">Budget bulan ini belum diunggah.</p>';
  $('simHead').innerHTML='<th>Tanggal</th><th>Event</th><th class="r">Budget resmi</th><th class="r">Budget simulasi</th>'+Z.map(([k,p])=>'<th class="r zh">Zona '+k+'<small>'+dec(p*100,1)+'%</small></th>').join('')+'<th class="r">Aktual</th><th class="r">Selisih vs resmi</th>';
  const sd=(a,b)=>'<td class="num r">'+(Math.abs(a-b)<5e5?'–':a-b<0?'<span class="negbox">−'+rp(b-a)+'</span>':'+'+rp(a-b))+'</td>', dash='<td class="r">–</td>';
  $('simRows').innerHTML=days.map(d=>{
    const s=g(d), bd=budgetDay(d), dt=fd(d)+(d===today?' <b>(hari ini)</b>':''), ak=Dm.get(d);
    if(d<today) return '<tr class="past"><td>'+dt+'</td><td>'+esc(s.e)+'</td><td class="num r">'+rp(bd)+'</td>'+dash+Z.map(()=>dash).join('')+'<td class="num r">'+(ak?rp(ak.sx):'–')+'</td>'+(ak?sd(ak.sx,bd):dash)+'</tr>';
    const pl=plan(d), lk=s.m!=null;
    return '<tr class="'+(s.e?'ev':'')+(lk?' lkd':'')+'"><td>'+dt+'</td><td><input class="t" data-d="'+d+'" data-f="e" value="'+esc(s.e)+'" placeholder="nama event" aria-label="Event '+fd(d)+'"></td><td class="num r">'+rp(bd)+'</td><td class="r"><input class="m" inputmode="numeric" data-d="'+d+'" data-f="m" value="'+(lk?nf.format(Math.round(s.m)):'')+'" placeholder="'+nf.format(Math.round(bd))+'" aria-label="Budget simulasi '+fd(d)+' (Rp)"></td>'+Z.map(([,p])=>'<td class="num r">'+rp(pl*p)+'</td>').join('')+'<td class="num r">'+(ak?rp(ak.sx):'–')+'</td>'+sd(pl,bd)+'</tr>';
  }).join('')+'<tr class="tot"><td>Total sisa hari</td><td></td><td class="num r">'+rp(sum(fut.map(d=>budgetDay(d))))+'</td><td class="num r"><b>'+rf(tot)+'</b></td>'+Z.map(([,p])=>'<td class="num r"><b>'+rp(tot*p)+'</b></td>').join('')+'<td></td>'+sd(tot,sum(fut.map(d=>budgetDay(d))))+'</tr>'+simZoneRows(Z,days.filter(d=>d<today),mtd,tot,proy,target);
}
function simSave(d){
  clearTimeout(simT[d]);
  simT[d]=setTimeout(async()=>{
    const s=SIM.get(d), q=SB.from('sim_budget_day');
    const {error}=!s||(s.m==null&&!s.e)?await q.delete().eq('store_code',STORE).eq('sim_date',d):await q.upsert({store_code:STORE,sim_date:d,weight:1,manual_amount:s.m,event_name:s.e||null,updated_by:ME,updated_at:new Date().toISOString()});
    $('simNote').classList.toggle('err',!!error); if(error) $('simNote').textContent='Gagal menyimpan '+fd(d)+': '+error.message;
  },600);
}
$('simBtn').addEventListener('click',simOpen);
/* Budget hari event per salesperson: per zona, total budget simulasi zona di hari-hari event dibagi total MPP (orang masuk kerja S/P/M dan L = lembur) di hari-hari itu; tiap orang dapat nilai itu per hari masuk */
let SIMLAST=null, SCHC=null, SPLAST=null;
const isWorkC=c=>/^(?:[SPM](?:[\/.].*)?|L)$/.test(String(c||'').trim().toUpperCase()); // L = lembur ikut dapat budget hari event
function spSplit(ev,Z,people,dates){
  const di=new Map(dates.map((d,i)=>[d,i])), share=new Map(Z.map(([k,p])=>[String(k),p])), out={};
  people.forEach(e=>{const k=(String(e.zona||'').match(/\d+/)||[''])[0]; if(!share.has(k)) return;
    const cs=ev.map(([d])=>di.has(d)?e.c[di.get(d)]:''); if(!cs.some(isWorkC)) return;
    (out[k]=out[k]||{k,budget:0,mpp:0,rows:[]}).rows.push({e,cs})});
  Object.values(out).forEach(z=>{z.budget=sum(ev.map(([,pl])=>pl*share.get(z.k))); z.mpp=sum(z.rows.map(r=>r.cs.filter(isWorkC).length)); z.per=z.mpp?z.budget/z.mpp:0});
  return Object.values(out).sort((a,b)=>a.k-b.k);
}
async function spOpen(){
  const L=SIMLAST; if(!L) return;
  $('spOv').hidden=false;
  if(!L.ev.length){$('spBody').innerHTML='<p class="hint">Belum ada hari event. Isi kolom Event di simulasi untuk hari yang ingin dibagi ke salesperson.</p>';return}
  $('spBody').innerHTML='<p class="hint">Memuat jadwal salesperson…</p>';
  if(!SCHC){const {data,error}=await SB.from('dashboard_schedule').select('doc').eq('store_code',STORE).maybeSingle(); if(error||!data){$('spBody').innerHTML='<p class="hint">Jadwal salesperson belum ada atau gagal dimuat'+(error?': '+esc(error.message):'')+'.</p>';return} SCHC=data.doc}
  const Zs=spSplit(L.ev,L.Z,SCHC.people||[],SCHC.dates||[]); SPLAST={ev:L.ev,Zs};
  $('spSub').textContent=L.ev.map(([d,,n])=>fd(d)+' '+n).join(' · ');
  const th='<th>Nama</th><th>Kategori</th>'+L.ev.map(([d])=>'<th class="r">'+fd(d)+'</th>').join('')+'<th class="r">Total</th>';
  $('spBody').innerHTML=Zs.length?Zs.map(z=>'<div class="tbl"><table class="simtb sptb"><thead><tr><th colspan="'+(L.ev.length+3)+'" class="zhd">Zona '+z.k+' · budget '+L.ev.length+' hari '+rp(z.budget)+' · MPP '+z.mpp+' · <b>per MPP per hari '+rp(z.per)+'</b></th></tr><tr>'+th+'</tr></thead><tbody>'
    +z.rows.sort((a,b)=>String(a.e.cat).localeCompare(String(b.e.cat))||String(a.e.name).localeCompare(String(b.e.name))).map(r=>'<tr><td>'+esc(r.e.name)+'</td><td>'+esc(title(r.e.cat||''))+'</td>'+r.cs.map(c=>isWorkC(c)?'<td class="num r">'+rp(z.per)+'</td>':'<td class="r off">'+esc(c||'–')+'</td>').join('')+'<td class="num r"><b>'+rp(z.per*r.cs.filter(isWorkC).length)+'</b></td></tr>').join('')
    +'</tbody></table></div>').join(''):'<p class="hint">Tidak ada salesperson yang masuk di hari event.</p>';
}
$('simSp').addEventListener('click',spOpen);
// Simpan budget per salesperson ke sp_budget_override: semua isian hari ini s.d. akhir bulan diganti dengan hasil terbaru
$('spApply').addEventListener('click',async()=>{
  const S=SPLAST, b=$('spApply'); if(!S) return;
  const today=reportDay(), ym=today.slice(0,7), end=ym+'-'+pad(dim(+ym.slice(0,4),+ym.slice(5,7)));
  const rows=[]; S.Zs.forEach(z=>z.rows.forEach(r=>S.ev.forEach(([d],i)=>{if(isWorkC(r.cs[i]))rows.push({store_code:STORE,sales_id:r.e.id,sale_date:d,amount:Math.round(z.per),updated_by:ME})})));
  if(!confirm('Terapkan budget hari event ke dashboard salesperson? '+rows.length+' budget harian salesperson ('+S.ev.map(([d])=>fd(d)).join(', ')+') akan menggantikan budget biasa di hari itu. Isian sebelumnya untuk '+fd(today)+' s.d. '+fd(end)+' diganti.')) return;
  b.disabled=true; const old=b.textContent; b.textContent='Menyimpan…';
  let {error}=await SB.from('sp_budget_override').delete().eq('store_code',STORE).gte('sale_date',today).lte('sale_date',end);
  for(let i=0;!error&&i<rows.length;i+=500) ({error}=await SB.from('sp_budget_override').insert(rows.slice(i,i+500)));
  b.textContent=error?'Gagal: '+error.message:'Tersimpan · '+rows.length+' budget'; setTimeout(()=>{b.textContent=old;b.disabled=false},3500);
});
$('spClose').addEventListener('click',()=>{$('spOv').hidden=true});
$('spShot').addEventListener('click',()=>runShot($('spShot'),$('spCard'),1400,'budget-salesperson-'+(SIMLAST&&SIMLAST.ev[0]?SIMLAST.ev[0][0]:'')+'.png',c=>{c.querySelectorAll('.br-tools').forEach(x=>x.remove());c.style.maxHeight='none';c.querySelectorAll('.tbl,.br-body').forEach(x=>{x.style.maxHeight='none';x.style.overflow='visible'})}));
$('simShot').addEventListener('click',()=>runShot($('simShot'),$('simCard'),1250,'simulasi-budget-'+SIMYM+'.png',c=>{
  c.style.paddingBottom='28px'; c.classList.add('simbig'); // id dibuang saat kloning, jadi ruang bawah diberi langsung agar baris terakhir tidak terpotong
  c.querySelectorAll('.br-tools,.simnote').forEach(x=>x.remove());
  c.querySelectorAll('tr.past').forEach(x=>x.remove()); // gambar untuk tim: hanya hari ini s.d. akhir bulan
  c.querySelectorAll('input').forEach(x=>{const sp=document.createElement('span'); sp.textContent=x.value?(x.dataset.f==='m'?'Rp '+x.value:x.value):(x.dataset.f==='m'?'Rp '+x.placeholder:''); x.replaceWith(sp)});
  c.style.maxHeight='none';c.querySelectorAll('.tbl,.br-body').forEach(x=>{x.style.maxHeight='none';x.style.overflow='visible'});
}));
$('simClose').addEventListener('click',()=>{$('simOv').hidden=true;document.body.style.overflow=''});
$('simOv').addEventListener('click',e=>{if(e.target===$('simOv')){$('simOv').hidden=true;document.body.style.overflow=''}});
$('simRows').addEventListener('change',e=>{
  const x=e.target, d=x.dataset.d, f=x.dataset.f; if(!d) return;
  const s=Object.assign({m:null,e:''},SIM.get(d)), v=x.value.trim();
  if(f==='e') s.e=v.slice(0,60); else { const dg=v.replace(/[^\d]/g,''); s.m=dg===''?null:+dg; } // angka penuh Rp; titik/koma pemisah ribuan diabaikan
  SIM.set(d,s); simRender(); simSave(d);
});
$('simReset').addEventListener('click',async()=>{
  if(!confirm('Hapus semua isian simulasi '+CKBLN(+SIMYM.slice(5,7))+'? Budget resmi tidak terpengaruh.')) return;
  const y=+SIMYM.slice(0,4), m=+SIMYM.slice(5,7);
  const {error}=await SB.from('sim_budget_day').delete().eq('store_code',STORE).gte('sim_date',SIMYM+'-01').lte('sim_date',SIMYM+'-'+pad(dim(y,m)));
  if(error){alert('Gagal reset: '+error.message);return}
  SIM=new Map(); simRender();
});
const bootMsg=(t,showOut)=>{$('boot-msg').textContent=t;$('boot-out').hidden=!showOut;$('boot').hidden=false;$('app').hidden=true};
const toLogin=()=>{try{sessionStorage.setItem('mitra10_next','monitoring.html')}catch(e){}location.replace('login.html?next=monitoring.html')};
async function fetchAll(table,cols,order){
  const out=[];
  for(let from0=0;;from0+=1000){
    let q=SB.from(table).select(cols).eq('store_code',STORE);
    order.forEach(o=>{q=q.order(o)});
    const {data,error}=await q.range(from0,from0+999);
    if(error) throw error;
    out.push(...data);
    if(data.length<1000) break;
  }
  return out;
}

/* Pengecekan otomatis: tanggal yang belum punya laporan detail. Sales memakai Sales Detail; invoice/transaksi memakai kolom NAV saja (FFC diabaikan) */
const QCTOL=1000;
function qcIssues(){
  const out=[], D=DATA.D||[]; if(!D.length) return out;
  const last=D.map(r=>r.d).sort().slice(-14), set=new Set(last), cs=new Map();
  DATA.C.forEach(c=>{if(set.has(c[0]))cs.set(c[0],(cs.get(c[0])||0)+c[2])});
  const lab=d=>fd(d).replace(/ \d{4}$/,'');
  D.filter(r=>set.has(r.d)).sort((a,b)=>a.d<b.d?-1:1).forEach(r=>{
    if(!cs.has(r.d)) out.push(lab(r.d)+': laporan detail penjualan belum diunggah (sales memakai detail)');
  });
  return out;
}
function renderQc(){
  const el=$('qcBar'); if(!el) return; const q=qcIssues();
  el.hidden=!q.length; el.innerHTML=q.length?'<b>Pengecekan data otomatis ('+q.length+' temuan, 14 hari terakhir)</b><ul>'+q.map(x=>'<li>'+x.replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</li>').join('')+'</ul><span>Toleransi selisih Rp '+nf.format(QCTOL)+'. Unggah ulang file yang benar untuk memperbaiki.</span>':'';
}
async function loadData(){
  WAD=null;
  const [d,c,b,p,dm,kb]=await Promise.all([
    fetchAll('store_daily','sale_date,nav_sales,nav_trx,ffc_sales,ffc_trx,counter_in,counter_out',['sale_date']),
    fetchAll('store_day_category','sale_date,category,sales',['sale_date','category']),
    fetchAll('store_budget_monthly','year,month,category,budget',['year','month']),
    fetchAll('store_budget_phasing','phase_date,pct',['phase_date']),
    fetchAll('store_day_dim','sale_date,dim,dim_value,sales',['sale_date','dim','dim_value']),
    fetchAll('store_budget_kpi_daily','budget_date,traffic,invoice,effect,basket,prot_qty,project,pb',['budget_date']).catch(()=>[])
  ]);
  KB=new Map();kb.forEach(r=>KB.set(r.budget_date,{tr:+r.traffic||null,iv:+r.invoice||null,ef:+r.effect||null,bs:+r.basket||null,pq:+r.prot_qty||null,pj:+r.project||null,pb:+r.pb||null}));
  DIMD=dm.map(r=>({d:r.sale_date,dim:r.dim,v:r.dim_value,s:+r.sales}));
  const DS=new Map();c.forEach(r=>DS.set(r.sale_date,(DS.get(r.sale_date)||0)+ +r.sales));
  const D=d.map(r=>({d:r.sale_date,sx:DS.has(r.sale_date)?DS.get(r.sale_date):+r.nav_sales,nav:DS.has(r.sale_date)?DS.get(r.sale_date):+r.nav_sales,navr:+r.nav_sales,tr:+r.nav_trx,ffc:+r.ffc_sales,ffct:+r.ffc_trx,cin:+r.counter_in,cout:+r.counter_out}));
  const yr=D.length?Math.max(...D.map(r=>+r.d.slice(0,4))):0;
  LYD=new Map();LYC=new Map();PH=new Map();BM=new Map();BRD=null;BRC.clear();
  D.filter(r=>+r.d.slice(0,4)<yr).forEach(r=>LYD.set(r.d,r));
  c.filter(r=>+r.sale_date.slice(0,4)<yr).forEach(r=>LYC.set(r.sale_date+'|'+r.category,(LYC.get(r.sale_date+'|'+r.category)||0)+ +r.sales));
  b.forEach(r=>BM.set(r.year+'|'+r.month+'|'+r.category,+r.budget));
  p.forEach(r=>PH.set(r.phase_date,+r.pct));
  DATA={
    D:D.filter(r=>+r.d.slice(0,4)===yr),
    C:c.filter(r=>+r.sale_date.slice(0,4)===yr).map(r=>[r.sale_date,r.category,+r.sales]),
    B:b
  };
  if(evtActive()){
    const a=DATA.D.find(x=>x.d==='2026-11-28'), b=DATA.D.find(x=>x.d==='2026-11-29');
    if(a&&b){
      ['sx','nav','navr','tr','ffc','ffct','cin','cout'].forEach(k=>{a[k]=(+a[k]||0)+(+b[k]||0)});
      DIMD.filter(z=>z.d==='2026-11-29').forEach(z=>DIMD.push({d:'2026-11-28',dim:z.dim,v:z.v,s:z.s}));
      DATA.C.filter(c=>c[0]==='2026-11-29').forEach(c=>DATA.C.push(['2026-11-28',c[1],c[2]]));
      DATA.D=DATA.D.filter(x=>x.d!=='2026-11-29'); DATA.C=DATA.C.filter(c=>c[0]!=='2026-11-29');
      for(let i=DIMD.length-1;i>=0;i--) if(DIMD[i].d==='2026-11-29') DIMD.splice(i,1);
    }
  }
  try{renderQc()}catch(e2){}
  try{kcInit()}catch(e3){}
}
const signOut=async()=>{try{if(SB)await SB.auth.signOut()}catch(e){}try{sessionStorage.clear()}catch(e){} try{indexedDB.deleteDatabase('pcn-ytd')}catch(e){} location.replace('index.html')};
$('logout').addEventListener('click',signOut);$('boot-out').addEventListener('click',signOut);
(async function boot(){
  if(!SB){bootMsg('Konfigurasi belum lengkap: isi SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY di public/config.js.',false);return}
  try{
    const {data:{session}}=await SB.auth.getSession();
    if(!session){toLogin();return}
    SB.auth.onAuthStateChange(ev=>{if(ev==='SIGNED_OUT')toLogin()});
    const {data:roleRow,error}=await SB.from('user_roles').select('role').eq('user_id',session.user.id).maybeSingle();
    if(error||!roleRow){bootMsg('Akun Anda belum punya peran. Hubungi admin.',true);return}
    canWrite=roleRow.role==='admin'||roleRow.role==='editor';
    isAdmin=roleRow.role==='admin'; $('simBtn').hidden=$('exJson').hidden=!isAdmin;
    ME=session.user.email||'';ytdAkses(SB);$('who-name').textContent=ME;$('who-role').textContent=roleRow.role;if(!window.__DEMO&&window.startPresence)startPresence(SB,ME,roleRow.role,'Monitoring');
    $('upbox').hidden=!canWrite;
    if(window.__DEMO){$('lnk-sp').hidden=true;$('logout').hidden=true;$('who-role').textContent='pratinjau';$('uphint').textContent='Pratinjau: unggahan tersimpan di browser ini saja.'}
    await loadData();pollLock();
    $('boot').hidden=true;$('app').hidden=false;
    const r=presetRange(DATA.D.length>31?'month':'all');setRange(r[0],r[1]);
    if(!DATA.D.length) showMsg(canWrite?'Belum ada data. Unggah Report Compare FFC and Nav dan Sales Detail Report.':'Belum ada data. Minta admin atau editor mengunggahnya.','info');
  }catch(err){
    bootMsg('Gagal memuat data: '+((err&&err.message)||err),true);
  }
})();

/* Tampilan layar penuh untuk tabel Target vs actual */
function tgFull(on){
  const c=$('tgCard'); if(!c) return;
  const x=on==null?!c.classList.contains('tgfull'):on;
  c.classList.toggle('tgfull',x); document.body.classList.toggle('tgfull-on',x);
  $('tgFull').textContent=x?'Tutup layar penuh':'Layar penuh';
  if(x) c.scrollTop=0;
}
if($('tgFull')){$('tgFull').addEventListener('click',()=>tgFull());document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('tgCard').classList.contains('tgfull'))tgFull(false)})}
})();
