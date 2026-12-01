// Tes hemat egress: data hanya diunduh bila berubah (public/js/hemat.js).
const assert=require('assert');
const {daysSync,docSync,packRead,jadwal}=require('../public/js/hemat.js');

function server(rows){
  const log=[];
  return {rows,log,
    stamps:async()=>({data:rows.map(r=>({sale_date:r.sale_date,uploaded_at:r.uploaded_at})),error:null}),
    docs:async(dates)=>{log.push(dates.slice());return {data:rows.filter(r=>dates.includes(r.sale_date)),error:null}}};
}
const row=(d,u,v)=>({sale_date:d,uploaded_at:u,doc:{v}});

const tests={
 async 'jadwal bersama: bentuk sama dengan maybeSingle, dokumen diunduh sekali selama tak berubah'(){
  const log=[]; let u='a';
  const SB={from:()=>({select:c=>({eq:()=>({maybeSingle:async()=>{log.push(c);return {data:c==='uploaded_at'?{uploaded_at:u}:{uploaded_at:u,doc:{v:u}},error:null}}})})})};
  assert.deepStrictEqual(await jadwal(SB,'10005'),{data:{doc:{v:'a'}},error:null});
  assert.deepStrictEqual(await jadwal(SB,'10005'),{data:{doc:{v:'a'}},error:null});
  assert.strictEqual(log.filter(c=>c!=='uploaded_at').length,1);
  u='b';
  assert.deepStrictEqual((await jadwal(SB,'10005')).data,{doc:{v:'b'}});
  assert.strictEqual(log.filter(c=>c!=='uploaded_at').length,2);
 },
 async 'dashboard_days: pertama unduh semua, lalu tidak mengunduh bila tak berubah'(){
  const s=server([row('2026-12-01','a',1),row('2026-12-02','a',2)]), sync=daysSync(s.stamps,s.docs);
  assert.deepStrictEqual((await sync()).days,{'2026-12-01':{v:1},'2026-12-02':{v:2}});
  assert.deepStrictEqual((await sync()).days,{'2026-12-01':{v:1},'2026-12-02':{v:2}});
  assert.deepStrictEqual(s.log,[['2026-12-01','2026-12-02']]);
 },
 async 'dashboard_days: hanya tanggal berubah/baru diunduh, yang terhapus hilang'(){
  const s=server([row('2026-12-01','a',1),row('2026-12-02','a',2)]), sync=daysSync(s.stamps,s.docs);
  await sync();
  s.rows.splice(0,2,row('2026-12-02','b',20),row('2026-12-03','a',3));
  assert.deepStrictEqual((await sync()).days,{'2026-12-02':{v:20},'2026-12-03':{v:3}});
  assert.deepStrictEqual(s.log[1],['2026-12-02','2026-12-03']);
 },
 async 'dashboard_days: error tidak merusak cache dan dicoba lagi'(){
  const s=server([row('2026-12-01','a',1)]); let fail=true;
  const sync=daysSync(s.stamps,async d=>fail?{data:null,error:{message:'x'}}:s.docs(d));
  assert.strictEqual((await sync()).error.message,'x');
  fail=false;
  assert.deepStrictEqual((await sync()).days,{'2026-12-01':{v:1}});
 },
 async 'dashboard_days: panggilan bersamaan tidak mengunduh dua kali'(){
  const s=server([row('2026-12-01','a',1)]), sync=daysSync(s.stamps,s.docs);
  await Promise.all([sync(),sync()]);
  assert.strictEqual(s.log.length,1);
 },
 async 'jadwal: dokumen diunduh hanya bila uploaded_at berubah'(){
  let u='a',v=1,n=0;
  const sync=docSync(async()=>({data:{uploaded_at:u},error:null}),async()=>{n++;return {data:{uploaded_at:u,doc:{v}},error:null}});
  assert.deepStrictEqual((await sync()).doc,{v:1}); await sync(); assert.strictEqual(n,1);
  u='b';v=2; assert.deepStrictEqual((await sync()).doc,{v:2}); assert.strictEqual(n,2);
 },
 async 'jadwal: baris kosong menghasilkan null'(){
  const sync=docSync(async()=>({data:null,error:null}),async()=>{throw new Error('tidak boleh dipanggil')});
  assert.strictEqual((await sync()).doc,null);
 },
 async 'paket YTD: dipakai dari simpanan selama cap sama; rusaknya simpanan tidak menggagalkan'(){
  const mem={}, store={get:async k=>mem[k],set:async(k,v)=>{mem[k]=v}};
  let stamp='a',n=0;
  const read=()=>packRead('main',async()=>stamp,async()=>{n++;return 'isi-'+stamp},store);
  assert.strictEqual(await read(),'isi-a'); assert.strictEqual(await read(),'isi-a'); assert.strictEqual(n,1);
  stamp='b'; assert.strictEqual(await read(),'isi-b'); assert.strictEqual(n,2);
  stamp=null; assert.strictEqual(await read(),null); assert.strictEqual(n,2);
  stamp='b';
  const rusak={get:async()=>{throw new Error('x')},set:async()=>{throw new Error('x')}};
  assert.strictEqual(await packRead('main',async()=>stamp,async()=>'z',rusak),'z');
 },
};
(async()=>{let bad=0;for(const [n,f] of Object.entries(tests)){try{await f();console.log('OK    '+n)}catch(e){bad++;console.log('GAGAL '+n+' - '+e.message)}}process.exit(bad?1:0)})();
