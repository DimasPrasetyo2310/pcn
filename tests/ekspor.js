// Ekspor Excel per zona: angka tiap sheet, filter zona, 1 Januari tanpa kolom, dan urutan salesperson
const assert=require('assert'), {monExportSheets,monExportRange}=require('../public/js/mon_export.js');
const Z={'FLOORING AND WALL':1,'BATHROOM':2,'PLUMBING':2}, zn=k=>Z[k]||99;
const pack={cat:[['FLOORING AND WALL',100,150],['BATHROOM',50,40],['PLUMBING',0,10]],
  catd:[['2027-01-02','FLOORING AND WALL',150],['2027-01-02','BATHROOM',30],['2027-01-03','BATHROOM',10],['2027-01-03','PLUMBING',10],['2026-01-02','BATHROOM',50],['2026-01-02','FLOORING AND WALL',100]],
  brand:[['BATHROOM','TOTO',50,30],['PLUMBING','TOTO',0,10],['BATHROOM','BARU',0,10],['FLOORING AND WALL','ROMAN',100,150]],
  item:[['BATHROOM','TOTO','111','KLOSET',10,30,1,2],['BATHROOM','TOTO','112','KRAN',10,0,1,0],['FLOORING AND WALL','ROMAN','222','KERAMIK',100,150,5,6]]};
const people=[{id:'A',name:'Rendah',zona:'ZONA 2',cat:'',brand:'',t:100,sl:20},{id:'B',name:'Tinggi',zona:'ZONA 2',cat:'',brand:'',t:10,sl:15},{id:'C',name:'Zona satu',zona:'ZONA 1',cat:'',brand:'',t:10,sl:10}];
const ctx=(zona,from='2027-01-01')=>({zona,from,to:'2027-01-03',pack,people,zn,budgetDay:(d,k)=>d.slice(5)==='01-01'?0:({'BATHROOM':20,'PLUMBING':20,'FLOORING AND WALL':100}[k]||0),budCats:Object.keys(Z)});
const [k,b,i,s]=monExportSheets(ctx(2));
assert.deepStrictEqual(k.group.filter(Boolean),['2 Jan','3 Jan','MTD'],'1 Januari tidak boleh punya kolom');
assert.deepStrictEqual([...k.total].slice(0,8),['TOTAL','',40,30,.75,40,20,.5]);
assert.deepStrictEqual([...k.total].slice(8),[80,50,.625,-30,50,0]);
assert.deepStrictEqual(k.rows.map(r=>r[1]),['BATHROOM','PLUMBING']);
assert.deepStrictEqual(b.rows[0].slice(1,7),['TOTO','BATHROOM, PLUMBING',40,50,-10,40/50-1]); assert.strictEqual(b.rows[1][6],'Baru');
assert.deepStrictEqual(i.rows.map(r=>r[1]),['111','112']);
assert(i.sub.some(t=>/tahun lalu hanya 40%/.test(t)),'harus memberi peringatan bila item tahun lalu tidak lengkap');
assert.deepStrictEqual(s.rows.map(r=>r[2]),['Tinggi','Rendah']);
const all=monExportSheets(ctx(0)); assert.strictEqual(all[0].rows.filter(r=>r.kind==='sub').length,2); assert.strictEqual(all[0].total[9],200); assert.strictEqual(all[3].rows.length,3);
const one=monExportSheets(ctx(2,'2027-01-03')); assert.deepStrictEqual(one[0].group.filter(Boolean),['3 Jan','MTD']); assert.strictEqual(one[0].total[6],50,'MTD tetap dari tanggal 1');
assert.deepStrictEqual(monExportRange('2026-11-05','2027-01-03'),{m1:'2027-01-01',from:'2027-01-01',to:'2027-01-03'});
all.forEach(x=>{[x.head,x.fmt,x.w,x.total,...x.rows].forEach(r=>assert.strictEqual(r.length,x.head.length,x.name))});
console.log('ekspor ok');
