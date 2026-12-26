// Tes tampilan dokumen penawaran/proforma
const assert=require('assert');
global.docCalc=require('../public/js/doc_calc.js').docCalc;
const {renderDoc,docFileName}=require('../public/js/doc_render.js');
const base={kind:'SP',no:'SP/10005/2612/001',status:'menunggu',sales_name:'Saepul Hidayat',sales_id:'S10005-0000000164',
  cust:{type:'PT',company:'PT <b>&</b> Jaya',up:'Budi',hp:'0812'},meta:{date:'2026-12-26',until:'2027-01-09',delivery:150000},
  items:[{no:'1000123456',name:'Cat tembok interior 20 L',qty:4,uom:'PAIL',price:1250000,disc:10},{no:'1000234567',name:'Keramik lantai 60x60',qty:30,uom:'DUS',price:185000,disc:5},{no:'1000345678',name:'Semen 50 kg',qty:20,uom:'SAK',price:72000,disc:0}]};
const h=renderDoc(base);
['Rp 11.362.500','SURAT PENAWARAN','Berlaku s.d.','DRAFT','Harga Netto dan Incl PPN 11%','Pengiriman barang akan dilakukan jika sudah dilakukan pembayaran penuh pemesanan',
 'Rek 801 551 1563 a/n PT Catur Mitra Sejati Sentosa','Pembayaran dapat dilakukan menggunakan Cash, Transfer, dan Credit card','Harga dapat berubah sewaktu waktu tanpa pemberitahuan terlebih dahulu',
 'https://taxinvoicerequest.mitra10.com/ max 7 hari setelah terbit struk /invoice','Jl. Percetakan Negara, Komplek Rawasari Mas','Email: Cs.Pcnegara@mitra10.com','Delivery charge','Rp 1.125.000','10%','Saepul Hidayat']
 .forEach(s=>assert(h.includes(s),'tidak ada: '+s));
assert(h.includes('PT &lt;b&gt;&amp;&lt;/b&gt; Jaya'),'nama tidak di-escape');
assert(!h.includes('NPWP')&&!h.includes('DPP'),'tidak boleh ada NPWP/DPP');
const pi=renderDoc(Object.assign({},base,{kind:'PI',no:'PI/10005/2612/001',from_no:'SP/10005/2612/001',status:'disetujui'}));
['PROFORMA INVOICE','Jatuh tempo','Ref. penawaran SP/10005/2612/001'].forEach(s=>assert(pi.includes(s),'PI tidak ada: '+s));
assert(!pi.includes('DRAFT'),'disetujui tidak boleh DRAFT');
assert.strictEqual((h.match(/<span><img/g)||[]).length,80,'watermark harus 80 logo utuh');
assert.strictEqual(docFileName(base),'PT b-b Jaya - SP-10005-2612-001');
assert.strictEqual(docFileName({no:'PI/10005/2612/002',cust:{type:'Perorangan',name:"Ibu Sri's / Rumah"}}),'Ibu Sris - Rumah - PI-10005-2612-002');
assert.strictEqual(docFileName({no:'SP/1',cust:{}}),'SP-1');
console.log('docrender ok');
