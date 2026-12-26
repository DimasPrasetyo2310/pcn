// Tampilan Surat Penawaran / Proforma Invoice (desain final: pita hijau kiri, tabel hijau, watermark logo kecil berulang).
// Dipakai halaman salesperson (pratinjau, cetak, gambar) dan menu approval admin/manager. Gaya ada di css/doc.css.
(function(root){
'use strict';
const calc=()=>root.docCalc||(typeof docCalc!=='undefined'?docCalc:null);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rp=n=>'Rp '+Math.round(+n||0).toLocaleString('id-ID').replace(/,/g,'.');
const BLN=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const fd=d=>{const m=String(d||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?(+m[3])+' '+BLN[+m[2]-1]+' '+m[1]:''};
const TNC=['Harga Netto dan Incl PPN 11%','Pengiriman barang akan dilakukan jika sudah dilakukan pembayaran penuh pemesanan',
  'Pembayaran mohon ditransfer via Bank BCA No. <b>Rek 801 551 1563 a/n PT Catur Mitra Sejati Sentosa</b>','Pembayaran dapat dilakukan menggunakan Cash, Transfer, dan Credit card',
  'Harga dapat berubah sewaktu waktu tanpa pemberitahuan terlebih dahulu','Faktur Pajak dilakukan mandiri melalui https://taxinvoicerequest.mitra10.com/ max 7 hari setelah terbit struk /invoice'];
const LOGO='img/logo-mitra10.png';
function renderDoc(d){
  const pi=d.kind==='PI', c=d.cust||{}, m=d.meta||{}, items=d.items||[], k=calc()(items,m.delivery);
  const biz=c.type&&c.type!=='Perorangan'&&String(c.company||'').trim();
  const kepada=biz?'<b>'+esc(c.company)+'</b>'+(c.up?'<br>Up. '+esc(c.up):'')+(c.hp?' · '+esc(c.hp):'')
                  :'<b>'+esc(c.name||c.company)+'</b>'+(c.hp?' · '+esc(c.hp):'');
  const wm=('<span><img src="'+LOGO+'" alt=""><b>MITRA10 Percetakan Negara</b></span>').repeat(80);
  const rows=items.map((x,i)=>'<tr><td>'+(i+1)+'</td><td class="nw">'+esc(x.no)+'</td><td>'+esc(x.name)+'</td><td class="r">'+esc((+x.qty||0).toLocaleString('id-ID'))+'</td><td class="nw">'+esc(x.uom)+'</td><td class="r">'+rp(x.price)+'</td><td class="r">'+(+x.disc?esc(x.disc)+'%':'–')+'</td><td class="r">'+rp(k.lines[i].net)+'</td><td class="r">'+rp(k.lines[i].total)+'</td></tr>').join('');
  return '<div class="docpage'+(d.status==='disetujui'?'':' draft')+'"><div class="doc-wm" aria-hidden="true">'+wm+'</div>'
   +(d.status==='disetujui'?'':'<div class="doc-draft" aria-hidden="true">DRAFT – menunggu approval</div>')
   +'<div class="doc-hd"><div class="doc-co"><img class="doc-logo" src="'+LOGO+'" alt="MITRA10"><b>MITRA10 Percetakan Negara</b>Jl. Percetakan Negara, Komplek Rawasari Mas<br>Jakarta, Indonesia<br>Email: Cs.Pcnegara@mitra10.com</div>'
   +'<div class="doc-meta"><div class="doc-ttl">'+(pi?'PROFORMA INVOICE':'SURAT PENAWARAN')+'</div>No. '+esc(d.no||'(belum bernomor)')+'<br>Tanggal '+fd(m.date)
   +'<br>'+(pi?'Jatuh tempo ':'Berlaku s.d. ')+fd(m.until)+(pi&&d.from_no?'<br>Ref. penawaran '+esc(d.from_no):'')+'</div></div>'
   +'<div class="doc-to">Kepada:<br>'+kepada+(c.addr?'<br>'+esc(c.addr):'')+'</div>'
   +(pi?'':'<p class="doc-intro">Dengan hormat, bersama ini kami sampaikan penawaran harga sebagai berikut:</p>')
   +'<table class="doc-tb"><thead><tr><th>No</th><th>No item</th><th>Nama barang</th><th class="r">Qty</th><th>UOM</th><th class="r">Harga price list</th><th class="r">Disc</th><th class="r">Harga net</th><th class="r">Total</th></tr></thead><tbody>'+rows
   +'<tr class="sub"><td colspan="8" class="r">Subtotal barang</td><td class="r">'+rp(k.sub)+'</td></tr><tr class="sub"><td colspan="8" class="r">Delivery charge</td><td class="r">'+rp(k.delivery)+'</td></tr>'
   +'<tr class="tot"><td colspan="8" class="r">TOTAL (termasuk PPN 11%)</td><td class="r">'+rp(k.total)+'</td></tr></tbody></table>'
   +(m.note?'<div class="doc-note"><b>Catatan:</b> '+esc(m.note)+'</div>':'')
   +'<div class="doc-tnc"><b>TERM AND CONDITION</b><ul>'+TNC.map(t=>'<li>'+t+'</li>').join('')+'</ul></div>'
   +'<div class="doc-sig"><div>Hormat kami,<span>'+esc(d.sales_name||'')+'</span><small>'+esc(d.sales_id||'')+'</small></div></div></div>';
}
// Nama file PDF/gambar: "<nama tertuju> - <no surat>", hanya huruf/angka/spasi/-/_ agar aman di semua perangkat
function docFileName(d){
  const c=d.cust||{},biz=c.type&&c.type!=='Perorangan'&&String(c.company||'').trim();
  const clean=x=>String(x||'').replace(/\//g,'-').replace(/[^\p{L}\p{N} _-]/gu,'').replace(/\s+/g,' ').trim();
  const to=clean(biz?c.company:(c.name||c.company)),no=clean(d.no||'dokumen');
  return (to?to.slice(0,60)+' - ':'')+no;
}
// Muat 1 halaman A4: kalau isi lebih tinggi dari halaman, seluruh halaman diperkecil (zoom) dan dilebarkan agar tetap penuh A4
function docFit(el){
  if(!el||!el.style) return; const H=1118; let s=1;
  el.style.zoom='';el.style.width='';el.style.height='';el.style.minHeight='0px'; // ukur tinggi isi asli, bukan tinggi minimum halaman
  for(let i=0;i<4&&el.scrollHeight>H/s+1;i++){
    s=s*(H/s)/el.scrollHeight*0.99; el.style.zoom=s; el.style.width=(794/s)+'px'; el.style.minHeight=el.style.height=(H/s)+'px';
  }
  if(s===1) el.style.minHeight='';
  return s;
}
const api={renderDoc,docFileName,docFit,docFd:fd,docRp:rp};
if(typeof module!=='undefined'&&module.exports) module.exports=api; else Object.assign(root,api);
})(typeof window!=='undefined'?window:globalThis);
