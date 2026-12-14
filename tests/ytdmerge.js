const assert=require('assert');const {ytdMerge,ytdKpi}=require('../public/js/ytdmerge.js');
const main={years:[2025,2026],cut:'11-29',days:['2026-11-28','2026-11-29'],cats:['A'],zona:['Z1'],brands:['X'],tb:['NPB'],st:['Retail Sales'],
  f:{d:[0,1],c:[0,0],b:[0,0],t:[0,0],s:[0,0],v:[10,20]},kpi:{d:['2026-11-28','2026-11-29'],tr:[1,2],inv:[3,4]},phasing:{}};
const item={items:[['1','I1',0,0,0]],d:[0,1],i:[0,0],s:[10,20],q:[1,2]};
const rows=[{d:'2026-11-29',no:'1',name:'I1',cat:'A',mb:'X',tb:'NPB',st:'Retail Sales',amt:5,qty:1},{d:'2026-11-29',no:'1',name:'I1',cat:'A',mb:'X',tb:'NPB',st:'Retail Sales',amt:6,qty:1},
  {d:'2026-12-01',no:'2',name:'I2',cat:'B',mb:'Y',tb:'PB',st:'Retail Return',amt:-3,qty:-1},{d:'2024-01-01',no:'1',name:'I1',cat:'A',mb:'X',tb:'NPB',st:'Retail Sales',amt:99,qty:1}];
const r=ytdMerge(main,item,rows,[['2026-12-01',7,8],['2026-11-28',9,9]],{'2026-12-01':0.03});
assert.deepStrictEqual(r,{dates:['2026-11-29','2026-12-01'],skipped:1});
assert.deepStrictEqual(main.f.v,[10,11,-3]); // 28 Nov tetap, 29 Nov diganti, 1 Des baru
assert.deepStrictEqual(main.days,['2026-11-28','2026-11-29','2026-12-01']);
assert.deepStrictEqual(main.cats,['A','B']);assert.deepStrictEqual(main.zona,['Z1','Lainnya']);
assert.deepStrictEqual(main.st,['Retail Sales','Retail Return']);
assert.deepStrictEqual(item.s,[10,11,-3]);assert.deepStrictEqual(item.q,[1,2,-1]);assert.deepStrictEqual(item.items[1],['2','I2',1,1,1]);
assert.deepStrictEqual(main.kpi,{d:['2026-11-28','2026-11-29','2026-12-01'],tr:[1,2,7],inv:[3,4,8]}); // 28 Nov tidak di file: kpi lama tetap
assert.strictEqual(main.cut,'12-01');assert.strictEqual(main.phasing['2026-12-01'],0.03);
const k=ytdKpi(main,[['2026-11-29',50,25],['2025-12-01',60,30],['2024-01-01',1,1]]);
assert.deepStrictEqual(k,{dates:['2025-12-01','2026-11-29'],skipped:1});
assert.deepStrictEqual(main.kpi,{d:['2026-11-28','2026-12-01','2026-11-29','2025-12-01'],tr:[1,7,50,60],inv:[3,8,25,30]});
console.log('ytdMerge ok');
