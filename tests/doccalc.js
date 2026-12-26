// Tes perhitungan Surat Penawaran/Proforma dan pembaca tempelan Excel/WA
const assert=require('assert');const {docCalc,parsePaste,parseNum,validateDoc}=require('../public/js/doc_calc.js');
const c=docCalc([{qty:4,price:1250000,disc:10},{qty:30,price:185000,disc:5},{qty:20,price:72000,disc:0}],150000);
assert.deepStrictEqual(c.lines.map(l=>l.net),[1125000,175750,72000]);
assert.strictEqual(c.sub,11212500);assert.strictEqual(c.delivery,150000);assert.strictEqual(c.total,11362500);
assert.strictEqual(parseNum('1.250.000'),1250000);assert.strictEqual(parseNum('12,5'),12.5);assert.strictEqual(parseNum('Rp 72.000'),72000);assert.strictEqual(parseNum(''),0);
const p=parsePaste('1000123456\tCat tembok 20 L\t4\tPAIL\t1.250.000\t10\n\n1000234567\tKeramik 60x60\t30');
assert.strictEqual(p.length,2);
assert.deepStrictEqual(p[0],{no:'1000123456',name:'Cat tembok 20 L',qty:4,uom:'PAIL',price:1250000,disc:10});
assert.deepStrictEqual(p[1],{no:'1000234567',name:'Keramik 60x60',qty:30,uom:'',price:0,disc:0});
assert.deepStrictEqual(parsePaste('Semen 50 kg 20 sak'),[{no:'',name:'Semen 50 kg',qty:20,uom:'SAK',price:0,disc:0}]);
assert.deepStrictEqual(parsePaste('Cat Avian 5 kg x 3'),[{no:'',name:'Cat Avian 5 kg',qty:3,uom:'',price:0,disc:0}]);
const ok={kind:'SP',cust:{type:'PT',company:'PT Uji'},meta:{delivery:0},items:[{no:'1',name:'Cat',qty:4,uom:'PAIL',price:1000,disc:0}]};
assert.strictEqual(validateDoc(ok),null);
assert.strictEqual(validateDoc(Object.assign({},ok,{items:Array(51).fill(ok.items[0])})),'baris');
assert.strictEqual(validateDoc(Object.assign({},ok,{items:[Object.assign({},ok.items[0],{qty:0})]})),'qty');
assert.strictEqual(validateDoc(Object.assign({},ok,{items:[Object.assign({},ok.items[0],{disc:101})]})),'disc');
assert.strictEqual(validateDoc(Object.assign({},ok,{cust:{type:'Perorangan',name:''}})),'pelanggan');
console.log('doccalc ok');
