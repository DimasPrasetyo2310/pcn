// Gabungkan baris laporan "Retail and Distribution Sales" ke paket YTD.
// Tanggal yang ada di file diganti seluruhnya; tanggal lain di paket tidak disentuh.
// rows: [{d:'YYYY-MM-DD', no, name, cat, mb, tb, st, amt, qty}], kpi: [[d,traffic,invoice]], ph: {d:pct}
function ytdMerge(main, item, rows, kpi, ph){
  const years=new Set(main.years), ok=rows.filter(r=>years.has(+r.d.slice(0,4))), D=new Set(ok.map(r=>r.d));
  const dix=new Map(main.days.map((d,i)=>[d,i]));
  const day=d=>{let i=dix.get(d);if(i==null){i=main.days.length;main.days.push(d);dix.set(d,i)}return i};
  const ix=(arr,v)=>{let i=arr.indexOf(v);if(i<0){i=arr.length;arr.push(v)}return i};
  const cat=c=>{let i=main.cats.indexOf(c);if(i<0){i=main.cats.length;main.cats.push(c);main.zona.push('Lainnya')}return i};
  // buang baris lama pada tanggal yang ada di file
  const f=main.f, keep=[];
  for(let i=0;i<f.d.length;i++) if(!D.has(main.days[f.d[i]])) keep.push(i);
  ['d','c','b','t','s','v'].forEach(k=>{f[k]=keep.map(i=>f[k][i])});
  const agg=new Map();
  ok.forEach(r=>{const k=[day(r.d),cat(r.cat),ix(main.brands,r.mb),ix(main.tb,r.tb),ix(main.st,r.st)].join('|');agg.set(k,(agg.get(k)||0)+r.amt)});
  agg.forEach((v,k)=>{const p=k.split('|').map(Number);f.d.push(p[0]);f.c.push(p[1]);f.b.push(p[2]);f.t.push(p[3]);f.s.push(p[4]);f.v.push(Math.round(v*100)/100)});
  // item
  const ik=[]; for(let i=0;i<item.d.length;i++) if(!D.has(main.days[item.d[i]])) ik.push(i);
  ['d','i','s','q'].forEach(k=>{item[k]=ik.map(i=>item[k][i])});
  const no=new Map(item.items.map((it,i)=>[String(it[0]),i])), ia=new Map();
  ok.forEach(r=>{
    const n=String(r.no); let ii=no.get(n);
    if(ii==null){ii=item.items.length;item.items.push([n,r.name,cat(r.cat),ix(main.brands,r.mb),ix(main.tb,r.tb)]);no.set(n,ii)} // item = [no, nama, indeks kategori, indeks brand, indeks tipe brand]
    const k=day(r.d)+'|'+ii, a=ia.get(k)||[0,0]; a[0]+=r.amt; a[1]+=r.qty; ia.set(k,a);
  });
  ia.forEach((a,k)=>{const p=k.split('|').map(Number);item.d.push(p[0]);item.i.push(p[1]);item.s.push(Math.round(a[0]*100)/100);item.q.push(a[1])});
  // traffic & invoice (dari Monitoring) hanya untuk tanggal di file yang datanya tersedia
  ytdKpi(main,(kpi||[]).filter(k=>D.has(k[0])));
  main.phasing=Object.assign(main.phasing||{}, ph||{});
  const ty=[...D].filter(d=>+d.slice(0,4)===main.years[1]).sort().pop();
  if(ty&&ty.slice(5)>main.cut) main.cut=ty.slice(5);
  const ds=[...D].sort();
  return {dates:ds, skipped:rows.length-ok.length};
}
// Traffic & invoice per tanggal: [[d, traffic (Total Counter In), invoice (Total Transaction NAV)]]; tanggal yang ada diganti.
function ytdKpi(main, kpi){
  const years=new Set(main.years), ok=kpi.filter(k=>years.has(+String(k[0]).slice(0,4))), kd=new Set(ok.map(k=>k[0])), K=main.kpi, kk=[];
  for(let i=0;i<K.d.length;i++) if(!kd.has(K.d[i])) kk.push(i);
  ['d','tr','inv'].forEach(k=>{K[k]=kk.map(i=>K[k][i])});
  ok.forEach(([d,tr,inv])=>{K.d.push(d);K.tr.push(+tr||0);K.inv.push(+inv||0)});
  return {dates:[...kd].sort(), skipped:kpi.length-ok.length};
}
if(typeof module!=='undefined') module.exports={ytdMerge,ytdKpi};
