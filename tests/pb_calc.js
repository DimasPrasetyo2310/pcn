// Uji hitungan presentasi Private Brand (spStats, scope, growth). Jalankan: node tests/pb_calc.js
const assert=require('assert');
global.window={};global.document={getElementById:()=>null,addEventListener:()=>{}};
require('../public/js/pb_ppt.js');
const {spStats,scope,rankPeople,growth}=window.PB_CALC;
const per=[100,100,100,100,100,100,100,100,100,100,100];
const N=v=>new Array(11).fill(v);
// orang lama: 100% di 3 bulan
const a=spStats({in:[120,50,100,80,80,80,80,80,80,80,80],out:N(10)},per);
assert.strictEqual(a.act,11);assert.strictEqual(a.hits,2);assert.strictEqual(a.bud,1100);assert.strictEqual(a.tot,910);
assert.strictEqual(Math.round(a.ach*10)/10,82.7);assert.strictEqual(a.best.m,0);assert.strictEqual(a.out,110);
// karyawan baru mulai Oktober: bulan sebelum mulai null, tidak dihitung
const b=spStats({in:[...N(null).slice(0,9),150,40],out:[...N(null).slice(0,9),0,0]},per);
assert.strictEqual(b.act,2);assert.strictEqual(b.bud,200);assert.strictEqual(b.hits,1);assert.strictEqual(b.ach,95);assert.strictEqual(b.s1,null);
// growth: LY nol -> null (tampil "Baru")
assert.strictEqual(growth(0,5),null);assert.strictEqual(growth(100,110),10.000000000000009);
// scope & ranking
const P={months:['2026-01','2026-02','2026-03','2026-04','2026-05','2026-06','2026-07','2026-08','2026-09','2026-10','2026-11'],zones:['Zona 1','Zona 2'],
 budget:{'Zona 1':{per,mpp:2},'Zona 2':{per,mpp:1}},zone:{'Zona 1':{ty:N(150),ly:N(100),all_ty:N(1000),all_ly:N(900)},'Zona 2':{ty:N(50),ly:N(0),all_ty:N(500),all_ly:N(0)}},
 cat:[],brand:[],item:[],sp:[{name:'A',zona:'Zona 1',in:N(120),out:N(0)},{name:'B',zona:'Zona 1',in:N(60),out:N(5)},{name:'C',zona:'Zona 2',in:N(90),out:N(0)}],newDec:[{name:'D',zona:'Zona 2'}]};
const t=scope(P,'Toko');assert.strictEqual(t.T.bud,3300);assert.strictEqual(t.T.ty,2200);assert.strictEqual(Math.round(t.ach),67);assert.strictEqual(Math.round(t.g),100);
const z2=scope(P,'Zona 2');assert.strictEqual(z2.g,null);assert.strictEqual(z2.people.length,1);assert.strictEqual(z2.newDec.length,1);
assert.deepStrictEqual(rankPeople(t.people).map(p=>p.name),['A','C','B']);
// Zona 4: budget zona (per orang × MPP) dibagi jumlah anggota
const P4={months:P.months,zones:['Zona 4'],budget:{'Zona 4':{per:N(150),mpp:2}},zone:{'Zona 4':{ty:N(0),ly:N(0),all_ty:N(0),all_ly:N(0)}},cat:[],brand:[],item:[],
 sp:[{name:'T',zona:'Zona 4',in:N(110),out:N(0)},{name:'W',zona:'Zona 4',in:N(50),out:N(0)},{name:'E',zona:'Zona 4',in:N(10),out:N(0)}],newDec:[]};
assert.deepStrictEqual(window.PB_CALC.spPer(P4,'Zona 4'),N(100));const z4=scope(P4,'Zona 4');
assert.strictEqual(z4.people.find(p=>p.name==='T').st.hits,11);assert.strictEqual(z4.T.bud,3300);
assert.deepStrictEqual(window.PB_CALC.spPer(P,'Zona 1'),per);
console.log('OK: pb_calc 5 kelompok uji lulus');
