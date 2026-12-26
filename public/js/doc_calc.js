// Perhitungan Surat Penawaran / Proforma Invoice dan pembaca baris tempelan (Excel atau WhatsApp).
// Harga netto sudah termasuk PPN 11%. Harga net = round(price × (1 − disc/100)); delivery charge tidak didiskon.
// Batas validasi sama dengan _sp_doc_validate di Supabase.
(function(root){
'use strict';
function parseNum(s){
  if(typeof s==='number') return isFinite(s)?s:0;
  let t=String(s==null?'':s).replace(/rp/ig,'').replace(/\s/g,'');
  if(!t) return 0;
  if(/,\d{1,2}$/.test(t)) t=t.replace(/\./g,'').replace(',','.'); // 12,5 atau 1.250,50
  else t=t.replace(/[.,](?=\d{3}(\D|$))/g,''); // pemisah ribuan
  const n=parseFloat(t.replace(/[^\d.-]/g,''));
  return isFinite(n)?n:0;
}
const net=x=>Math.round((+x.price||0)*(1-(+x.disc||0)/100));
function docCalc(items,delivery){
  const lines=(items||[]).map(x=>{const n=net(x);return {net:n,total:n*(+x.qty||0)}});
  const sub=lines.reduce((a,l)=>a+l.total,0), d=+delivery||0;
  return {lines,sub,delivery:d,total:sub+d};
}
const UOMS='PCS|PC|SAK|DUS|BOX|PAIL|KG|LTR|LITER|L|M|M2|ROLL|LBR|LEMBAR|BTG|BATANG|SET|UNIT|PACK|PAK|KALENG|GALON|BUAH|BH|KTK|TUBE|BTL';
// Baris dengan tab: No item, Nama barang, Qty, UOM, Harga price list, Disc. Tanpa tab (WA): "<nama> <qty> [uom]" atau "<nama> x <qty>".
function parsePaste(text){
  const out=[];
  String(text||'').split(/\r?\n/).forEach(line=>{
    if(!line.trim()) return;
    if(line.indexOf('\t')>=0){
      const c=line.split('\t').map(s=>s.trim());
      if(!c.some(Boolean)) return;
      out.push({no:c[0]||'',name:c[1]||'',qty:parseNum(c[2])||0,uom:(c[3]||'').toUpperCase(),price:parseNum(c[4]),disc:parseNum(c[5])});
      return;
    }
    const t=line.trim().replace(/^[-•*\d]+[.)]\s+/,'');
    let m=t.match(new RegExp('^(.*?)\\s+(\\d+(?:[.,]\\d+)?)\\s*('+UOMS+')\\.?$','i'));
    if(m){out.push({no:'',name:m[1].trim(),qty:parseNum(m[2]),uom:m[3].toUpperCase(),price:0,disc:0});return}
    m=t.match(/^(.*?)\s*[x×@]\s*(\d+(?:[.,]\d+)?)$/i)||t.match(/^(.*?)\s+(\d+(?:[.,]\d+)?)$/);
    if(m){out.push({no:'',name:m[1].trim(),qty:parseNum(m[2]),uom:'',price:0,disc:0});return}
    out.push({no:'',name:t,qty:1,uom:'',price:0,disc:0});
  });
  return out;
}
const DOC_MAX=15; // batas barang per dokumen agar 1 halaman A4 tetap terbaca
function validateDoc(d){
  const items=(d&&d.items)||[], c=(d&&d.cust)||{}, m=(d&&d.meta)||{}, L=(s,n)=>String(s||'').length>n;
  if(!d||(d.kind!=='SP'&&d.kind!=='PI')) return 'jenis';
  if(!items.length) return 'kosong';
  if(items.length>DOC_MAX) return 'baris';
  if(L(c.name,120)||L(c.company,120)||L(c.addr,120)||L(c.up,120)||L(c.hp,30)||L(m.note,300)) return 'teks';
  if(!String(c.name||'').trim()&&!String(c.company||'').trim()) return 'pelanggan';
  for(const x of items){
    if(L(x.name,120)||L(x.no,40)||L(x.uom,12)) return 'teks';
    if(!String(x.name||'').trim()) return 'nama';
    if(!((+x.qty)>0)) return 'qty';
    if((+x.disc||0)<0||(+x.disc||0)>100) return 'disc';
    if((+x.price||0)<0) return 'harga';
  }
  if((+m.delivery||0)<0) return 'harga';
  return null;
}
const ERR={jenis:'Jenis dokumen tidak dikenal.',kosong:'Tambahkan minimal 1 barang.',baris:'Maksimal '+DOC_MAX+' barang per dokumen (agar muat 1 halaman).',teks:'Ada teks yang terlalu panjang.',
  pelanggan:'Isi nama pelanggan atau perusahaan.',nama:'Ada barang tanpa nama.',qty:'Qty harus lebih dari 0.',disc:'Disc harus 0–100%.',harga:'Harga tidak boleh minus.',
  pin:'Sesi habis, silakan masuk lagi.',kuota:'Kuota dokumen bulan ini penuh, minta admin mengarsip.',tidak_ada:'Dokumen tidak ditemukan.'};
const api={docCalc,parsePaste,parseNum,validateDoc,DOC_ERR:ERR,DOC_MAX};
if(typeof module!=='undefined'&&module.exports) module.exports=api; else Object.assign(root,api);
})(typeof window!=='undefined'?window:this);
