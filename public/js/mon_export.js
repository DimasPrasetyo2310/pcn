/* Ekspor Excel per zona: kategori harian s.d MTD, master brand, detail item, dan salesperson.
   monExportSheets() hanya menyusun data (bisa dites tanpa browser); monExportBlob() menggambar Excel-nya. */
(function(root){
const BLN=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const sum=a=>a.reduce((x,y)=>x+y,0), div=(a,b)=>b>0?a/b:null;
const gr=(a,l)=>l>0?a/l-1:(a>0?'Baru':null);
const tgl=d=>+d.slice(8)+' '+BLN[+d.slice(5,7)-1], tglY=d=>tgl(d)+' '+d.slice(0,4);
// MTD = tanggal 1 bulan dari tanggal akhir s.d. tanggal akhir; kolom harian mengikuti tanggal yang dipilih
function monExportRange(from,to){const m1=to.slice(0,8)+'01';return {m1,from:from<m1?m1:from,to}}
/* c: {zona:0=semua|1..5, from, to, pack:hasil mtd_pack dari tgl 1, people:[{id,name,zona,cat,brand,t,sl}], zn:fn, budgetDay:fn, budCats:[...], noTarget} */
function monExportSheets(c){
  const R=monExportRange(c.from,c.to), P=c.pack, inZ=k=>!c.zona||c.zn(k)===c.zona;
  const mdays=[];for(let i=1;i<=+R.to.slice(8);i++)mdays.push(R.to.slice(0,8)+String(i).padStart(2,'0'));
  const zl=k=>{const z=c.zn(k);return z<99?'Zona '+z:'–'}, zt=c.zona?'Zona '+c.zona:'Semua zona', lyY=+R.to.slice(0,4)-1;
  const per='MTD '+tgl(R.m1)+' – '+tglY(R.to)+' · '+zt, vs=' · pembanding tanggal yang sama tahun '+lyY;
  const N='n',PC='p',T='t';
  // 1. Kategori
  const act=new Map(), has=new Set(); P.catd.forEach(([d,k,s])=>{act.set(d+'|'+k,(act.get(d+'|'+k)||0)+ +s);has.add(d)});
  const cl=new Map(P.cat.map(x=>[x[0],[+x[1],+x[2]]]));
  const bM=k=>sum(mdays.map(d=>c.budgetDay(d,k)));
  const cats=[...new Set([...c.budCats,...cl.keys()])].filter(inZ).map(k=>({k,b:bM(k),l:(cl.get(k)||[0,0])[0],a:(cl.get(k)||[0,0])[1]})).filter(x=>x.b||x.a||x.l).sort((x,y)=>c.zn(x.k)-c.zn(y.k)||y.b-x.b||y.a-x.a);
  // hari tanpa data dan tanpa budget (mis. 1 Januari toko tutup) tidak dibuatkan kolom
  const days=mdays.filter(d=>d>=R.from&&(has.has(d)||cats.some(x=>c.budgetDay(d,x.k)>0)));
  const crow=(h,l,kind)=>{const r=h.slice();days.forEach(d=>{const b=sum(l.map(x=>c.budgetDay(d,x.k))),a=sum(l.map(x=>act.get(d+'|'+x.k)||0));r.push(b,a,div(a,b))});
    const b=sum(l.map(x=>x.b)),a=sum(l.map(x=>x.a)),y=sum(l.map(x=>x.l));r.push(b,a,div(a,b),a-b,y,gr(a,y));r.kind=kind;return r};
  const crows=[], zs=[...new Set(cats.map(x=>zl(x.k)))];
  zs.forEach(z=>{const l=cats.filter(x=>zl(x.k)===z);l.forEach(x=>crows.push(crow([z,x.k],[x])));if(zs.length>1)crows.push(crow(['Subtotal '+z,''],l,'sub'))});
  const S=[{name:'Kategori Harian & MTD',title:'Achievement harian s.d. MTD per kategori',sub:[per+vs,'Kolom harian: '+(days.length?tgl(days[0])+' – '+tglY(days[days.length-1]):'tidak ada hari')],
    group:['','',...days.flatMap(d=>[tgl(d),null,null]),'MTD',null,null,null,null,null],
    head:['Zona','Kategori',...days.flatMap(()=>['Budget','Actual','%']),'Budget','Actual','%','Selisih','Tahun '+lyY,'Growth'],
    fmt:[T,T,...days.flatMap(()=>[N,N,'a']),N,N,'a',N,N,'g'],w:[16,26,...days.flatMap(()=>[14,14,9]),17,17,9,17,17,10],
    rows:crows,total:crow(['TOTAL',''],cats,'tot'),freeze:2}];
  const tc=sum(cats.map(x=>x.a)), lc=sum(cats.map(x=>x.l));
  // tanda bila rincian tidak selengkap total kategori (data tahun lalu sebagian bulan hanya ada ringkasannya)
  const cov=(a,l,nm)=>{const o=[];if(tc>0&&a<tc*.97)o.push('Perhatian: data '+nm+' bulan ini baru '+(a/tc*100).toFixed(0)+'% dari sales kategori.');if(lc>0&&l<lc*.97)o.push('Perhatian: data '+nm+' tahun lalu hanya '+(l/lc*100).toFixed(0)+'% dari sales kategori, jadi growth belum bisa dipakai.');return o};
  // 2. Master brand
  const B=new Map();P.brand.forEach(([k,b,l,a])=>{if(!inZ(k))return;const o=B.get(b)||{b,k:new Map(),l:0,a:0};o.l+=+l;o.a+=+a;o.k.set(k,(o.k.get(k)||0)+ +a);B.set(b,o)});
  const bl=[...B.values()].sort((x,y)=>y.a-x.a||y.l-x.l), ba=sum(bl.map(x=>x.a)), by=sum(bl.map(x=>x.l));
  S.push({name:'Master Brand',title:'Achievement per master brand',sub:[per+vs,'Budget per brand tidak ada di database, jadi dibandingkan dengan tahun lalu.',...cov(ba,by,'brand')],
    head:['No','Master brand','Kategori','Sales MTD','Tahun '+lyY,'Selisih','Growth','Kontribusi'],fmt:[N,T,T,N,N,N,'g',PC],w:[6,30,44,18,18,18,11,12],filter:true,freeze:2,
    rows:bl.map((x,i)=>[i+1,x.b||'(tanpa brand)',[...x.k].sort((p,q)=>q[1]-p[1]).map(p=>p[0]).join(', '),x.a,x.l,x.a-x.l,gr(x.a,x.l),div(x.a,ba)]),
    total:['','TOTAL','',ba,by,ba-by,gr(ba,by),ba>0?1:null]});
  // 3. Detail item
  const il=P.item.filter(x=>inZ(x[0])).map(x=>({k:x[0],b:x[1],n:x[2],m:x[3],l:+x[4],a:+x[5],ql:+x[6],q:+x[7]})).sort((x,y)=>y.a-x.a||y.l-x.l), ia=sum(il.map(x=>x.a)), iy=sum(il.map(x=>x.l));
  S.push({name:'Detail Item',title:'Achievement per item',sub:[per+vs,il.length+' item terjual bulan ini atau tahun lalu.',...cov(ia,iy,'item')],
    head:['No','Item No','Nama item','Zona','Kategori','Master brand','Qty MTD','Sales MTD','Qty '+lyY,'Sales '+lyY,'Selisih','Growth','Kontribusi'],fmt:[N,T,T,T,T,T,'q',N,'q',N,N,'g',PC],w:[7,15,52,9,26,24,11,17,11,17,17,11,12],filter:true,freeze:3,
    rows:il.map((x,i)=>[i+1,String(x.n),x.m,zl(x.k),x.k,x.b,x.q,x.a,x.ql,x.l,x.a-x.l,gr(x.a,x.l),div(x.a,ia)]),
    total:['','','TOTAL','','','',sum(il.map(x=>x.q)),ia,sum(il.map(x=>x.ql)),iy,ia-iy,gr(ia,iy),ia>0?1:null]});
  // 4. Salesperson, pencapaian tertinggi ke terendah
  const pz=z=>+((String(z||'').match(/\d+/)||[])[0]||0), sl=c.people.filter(p=>!c.zona||pz(p.zona)===c.zona).slice().sort((x,y)=>y.sl/y.t-x.sl/x.t||y.sl-x.sl);
  const st=sum(sl.map(x=>x.t)), ss=sum(sl.map(x=>x.sl));
  S.push({name:'Salesperson',title:'Pencapaian salesperson, tertinggi ke terendah',sub:[per,sl.filter(x=>x.sl>=x.t).length+' dari '+sl.length+' salesperson mencapai target. Orang tanpa target tidak ditampilkan.'],
    head:['Peringkat','Sales ID','Nama','Zona','Kategori','Brand','Target MTD','Sales MTD','Selisih','Pencapaian'],fmt:[N,T,T,T,T,T,N,N,N,'a'],w:[11,20,30,10,26,22,17,17,17,13],filter:true,freeze:3,
    rows:sl.map((x,i)=>[i+1,x.id,x.name,x.zona,x.cat,x.brand,x.t,x.sl,x.sl-x.t,x.sl/x.t]),total:['','','TOTAL','','','',st,ss,ss-st,div(ss,st)]});
  return S;
}
async function monExportBlob(sheets,toko){
  const wb=new root.ExcelJS.Workbook(), fill=c=>({type:'pattern',pattern:'solid',fgColor:{argb:c}}), thin={style:'thin',color:{argb:'FFC9D1E3'}}, bd={top:thin,left:thin,bottom:thin,right:thin};
  const NF={n:'#,##0',q:'#,##0.##',p:'0.0%',a:'0.0%',g:'0.0%'}, GD='FF0B7A4B',AM='FFA86A00',BD='FFB3261E';
  for(const s of sheets){
    const hr=3+s.sub.length+(s.group?1:0), ws=wb.addWorksheet(s.name.replace(/[\\/*?:[\]]/g,' '),{views:[{state:'frozen',xSplit:s.freeze||0,ySplit:hr,showGridLines:false}],pageSetup:{orientation:'landscape',paperSize:9,fitToPage:true,fitToWidth:1,fitToHeight:0}});
    s.w.forEach((w,i)=>{ws.getColumn(i+1).width=w});
    ws.getCell(1,1).value=s.title+' · '+toko; ws.getCell(1,1).font={name:'Calibri',bold:true,size:14,color:{argb:'FF0F2547'}};
    s.sub.forEach((t,i)=>{const c=ws.getCell(2+i,1);c.value=t;c.font=/^Perhatian/.test(t)?{name:'Calibri',bold:true,color:{argb:BD}}:{name:'Calibri',italic:true,color:{argb:'FF4A576B'}}});
    if(s.group){let a=-1;const end=i=>{if(a>=0&&i-1>a)ws.mergeCells(hr-1,a+1,hr-1,i);a=-1};
      s.group.forEach((g,i)=>{const c=ws.getCell(hr-1,i+1);if(g!==null){end(i);if(g){a=i;c.value=g}}c.fill=fill(g===''?'FF0F2547':'FFF5A800');c.font={name:'Calibri',bold:true,color:{argb:'FF0F2547'}};c.alignment={horizontal:'center'};c.border=bd});end(s.group.length)}
    s.head.forEach((h,i)=>{const c=ws.getCell(hr,i+1);c.value=h;c.fill=fill('FF0F2547');c.font={name:'Calibri',bold:true,color:{argb:'FFFFFFFF'}};c.alignment={horizontal:'center',vertical:'middle',wrapText:true};c.border=bd});
    const put=(r,n,k)=>{const row=ws.getRow(n);r.forEach((v,i)=>{const c=row.getCell(i+1),f=s.fmt[i];if(v!==null&&v!=='')c.value=v;c.border=bd;let col=null;
        if(f!=='t'){c.numFmt=NF[f];c.alignment={horizontal:'right'}}
        if(typeof v==='number'){if(f==='a')col=v>=1?GD:v>=.9?AM:BD;else if(f==='g')col=v>=0?GD:BD;else if(s.head[i]==='Selisih'&&v<0)col=BD}
        if(k)c.fill=fill(k==='tot'?'FFDCE5F5':'FFF1F5FB');
        if(k||col)c.font={name:'Calibri',bold:!!k||f==='a',color:col?{argb:col}:undefined}})};
    s.rows.forEach((r,i)=>put(r,hr+1+i,r.kind));
    put(s.total,hr+1+s.rows.length,'tot');
    if(s.filter&&s.rows.length)ws.autoFilter={from:{row:hr,column:1},to:{row:hr+s.rows.length,column:s.head.length}};
  }
  return new Blob([await wb.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
const api={monExportRange,monExportSheets,monExportBlob};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.monExport=api;
})(typeof window!=='undefined'?window:globalThis);
