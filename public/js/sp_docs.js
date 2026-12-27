// Surat Penawaran & Proforma Invoice di link salesperson.
// Sales membuat dokumen lalu mengajukan approval (admin / manager). Cetak, PDF dan gambar hanya setelah disetujui.
// Draf yang belum diajukan hanya disimpan di perangkat ini (localStorage). Data ke server lewat RPC sp_doc_* (sesi ID + PIN).
(function(){
'use strict';
const CFG=window.APP_CONFIG||{};
const SB=(window.supabase&&CFG.SUPABASE_URL&&CFG.SUPABASE_PUBLISHABLE_KEY)?window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}}):null;
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=new Intl.NumberFormat('id-ID');
const iso=(add)=>{const d=new Date(Date.now()+(add||0)*864e5);return d.toLocaleDateString('sv-SE',{timeZone:'Asia/Jakarta'})};
const ST={menunggu:['Menunggu approval','am'],disetujui:['Disetujui','gd'],ditolak:['Ditolak','bd']};
let K='',T='',SID='',NAME='',VIEW='list',DOC=null,CUR=null,ROWS=[];
const dKey=()=>'spdoc_draft_'+SID;
const ls={get(k){try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
async function rpc(fn,args){
  if(!SB) return {ok:false,err:'koneksi'};
  try{const {data,error}=await SB.rpc(fn,Object.assign({p_key:K,p_token:T},args||{}));if(error)return {ok:false,err:error.message};return data||{ok:false,err:'kosong'}}catch(e){return {ok:false,err:String(e&&e.message||e)}}
}
const errText=e=>(window.DOC_ERR&&DOC_ERR[e])||('Gagal: '+e);
const blank=(kind)=>({kind:kind||'SP',cust:{type:'Perorangan',name:'',company:'',up:'',hp:'',addr:''},items:[{no:'',name:'',qty:1,uom:'',price:0,disc:0}],meta:{date:iso(0),until:iso(kind==='PI'?7:14),delivery:0,note:''},from_no:''});

/* ---------- Kartu di halaman ---------- */
function ensureCard(){
  let c=$('doc-card');if(c)return c;
  c=document.createElement('div');c.className='card';c.id='doc-card';
  c.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div><h2>Surat Penawaran dan Proforma Invoice</h2><p class="note" style="margin:4px 0 0">Buat Surat Penawaran atau Proforma Invoice untuk pelanggan. Dokumen dicetak setelah disetujui admin/manager.</p></div><button class="btn" id="doc-open" type="button" style="width:auto;margin:0">Buka</button></div>';
  const ref=document.querySelector('#view .stats')||$('mb-card')||($('view')&&$('view').lastElementChild); // di atas kartu Achievement
  if(ref&&ref.parentNode) ref.parentNode.insertBefore(c,ref); else ($('view')||document.body).appendChild(c);
  $('doc-open').addEventListener('click',()=>open('list'));
  return c;
}

/* ---------- Popup ---------- */
function open(v){
  close();
  const o=document.createElement('div');o.className='ovl';o.id='doc-ovl';
  o.innerHTML='<div class="dlg doc-dlg" role="dialog" aria-modal="true" aria-labelledby="doc-t"><div class="hd"><div><h2 id="doc-t">Surat Penawaran dan Proforma Invoice</h2><div class="per">'+esc(NAME)+'</div></div><button class="x" type="button" id="doc-x" aria-label="Tutup">×</button></div><div class="bd" id="doc-bd"></div></div>';
  document.body.appendChild(o);
  $('doc-x').addEventListener('click',close);
  o.addEventListener('click',e=>{if(e.target===o)close()});
  document.addEventListener('keydown',escClose);
  show(v||'list');
}
function escClose(e){if(e.key==='Escape')close()}
function close(){const o=$('doc-ovl');if(o)o.remove();document.removeEventListener('keydown',escClose)}
function msg(t,k){const m=$('doc-msg');if(!m)return;m.hidden=!t;m.className='doc-msg '+(k||'info');m.textContent=t||''}
function show(v){VIEW=v;({list:viewList,form:viewForm,view:viewDoc})[v]()}

async function viewList(){
  const bd=$('doc-bd');if(!bd)return;
  let dr=ls.get(dKey()); if(dr&&!hasDraft(dr)){ls.set(dKey(),null);dr=null} // draf kosong dibuang diam-diam
  const drName=dr?(dr.kind==='PI'?'Proforma Invoice':'Surat Penawaran')+' · '+((dr.cust&&(dr.cust.company||dr.cust.name))||'tanpa nama')+' · '+dr.items.filter(x=>String(x.name||x.no).trim()).length+' barang':'';
  bd.innerHTML='<div class="doc-bar"><button class="btn" type="button" id="doc-newsp">+ Surat Penawaran</button><button class="btn" type="button" id="doc-newpi">+ Proforma Invoice</button><button class="btn ghost" type="button" id="doc-help1">? Panduan</button></div>'
   +'<div class="doc-msg" id="doc-msg" hidden></div><h3 style="margin:14px 0 8px">Dokumen saya</h3><div id="doc-list">Memuat…</div>';
  // Hanya satu draf: selesaikan atau hapus dulu sebelum membuat dokumen baru, agar tidak menumpuk
  // Hanya satu draf: saat membuat dokumen baru, munculkan pop up — selesaikan draf dulu atau hapus, agar tidak menumpuk
  const nw=k=>()=>{if(!dr){CUR=blank(k);show('form');return}
    const pop=document.createElement('div');pop.className='doc-pop';pop.setAttribute('role','alertdialog');pop.setAttribute('aria-modal','true');
    pop.innerHTML='<div class="doc-popc" id="doc-drbox"><h3>Draf belum selesai</h3><p>Anda masih punya draf: <b>'+esc(drName)+'</b>.</p><p>Selesaikan dulu (ajukan approval) atau hapus draf itu sebelum membuat '+(k==='PI'?'Proforma Invoice':'Surat Penawaran')+' baru.</p>'
      +'<div class="doc-dract"><button class="btn" type="button" id="doc-drf">Lanjutkan draf</button><button class="btn ghost" type="button" id="doc-drdel">Hapus draf</button><button class="btn ghost" type="button" id="doc-drx">Batal</button></div></div>';
    document.body.appendChild(pop);
    const close=()=>{pop.remove();document.removeEventListener('keydown',esc1,true)}, esc1=e=>{if(e.key==='Escape'){e.stopImmediatePropagation();close()}};
    document.addEventListener('keydown',esc1,true);
    pop.onclick=e=>{if(e.target===pop)close()};
    $('doc-drx').onclick=close;
    $('doc-drf').onclick=()=>{close();CUR=dr;show('form')};
    $('doc-drdel').onclick=e=>{const b=e.currentTarget;
      if(b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='Yakin hapus? Tekan lagi';b.classList.add('danger');return}
      close();ls.set(dKey(),null);CUR=blank(k);show('form')};
    $('doc-drf').focus();
  };
  $('doc-newsp').onclick=nw('SP');
  $('doc-newpi').onclick=nw('PI');
  $('doc-help1').onclick=()=>tour('list',1);
  const r=await rpc('sp_doc_list');
  const el=$('doc-list');if(!el)return;
  if(!r.ok){el.innerHTML='<p class="note">'+esc(errText(r.err))+'</p>';return}
  ROWS=r.rows||[];
  el.innerHTML=ROWS.length?'<div class="doc-rows">'+ROWS.map(x=>{const s=ST[x.status]||[x.status,''];return '<button type="button" class="doc-row" data-id="'+esc(x.id)+'"><span><b>'+esc(x.no)+'</b><small>'+esc(x.cust_name||'')+'</small></span><span class="r"><b>Rp '+nf.format(Math.round(x.total))+'</b><i class="doc-st '+s[1]+'">'+s[0]+'</i></span></button>'}).join('')+'</div>'
    :'<p class="note">Belum ada dokumen. Mulai dengan tombol di atas.</p>';
  el.querySelectorAll('.doc-row').forEach(b=>b.addEventListener('click',()=>loadDoc(b.dataset.id)));
  tour('list');
}
async function loadDoc(id){
  msg('Memuat dokumen…');
  const r=await rpc('sp_doc_get',{p_id:id});
  if(!r.ok){msg(errText(r.err),'err');return}
  DOC=r.doc;show('view');
}

/* ---------- Panduan (muncul otomatis sekali; tombol "? Panduan" untuk mengulang) ---------- */
const TOUR={
 list:[
  {el:'#doc-newsp',t:'Buat Surat Penawaran',d:'Mulai dari sini untuk membuat penawaran harga ke pelanggan.'},
  {el:'#doc-newpi',t:'Buat Proforma Invoice',d:'Untuk tagihan sebelum pembayaran. Penawaran yang sudah disetujui juga bisa langsung dijadikan Proforma.'},
  {el:'#doc-list',t:'Dokumen saya',d:'Semua dokumen Anda dan statusnya: Menunggu, Disetujui, atau Ditolak. Tekan dokumen untuk membuka, mengubah, mencetak, atau menyalin gambarnya.'},
  {el:'#doc-help1',t:'Ulangi panduan',d:'Tekan tombol ini kapan saja untuk melihat panduan lagi.'}],
 form:[
  {el:'[data-c="type"]',t:'1. Jenis pelanggan',d:'Pilih Perorangan, PT, CV, atau Lainnya. Untuk PT/CV isi nama perusahaan dan Up. (orang yang dihubungi).'},
  {el:'[data-c="hp"]',t:'2. Kontak pelanggan',d:'Isi No. HP pelanggan. Alamat boleh dikosongkan.'},
  {el:'[data-m="until"]',t:'3. Tanggal & masa berlaku',d:'Tanggal surat dan batas berlaku (Proforma: jatuh tempo) sudah terisi otomatis. Ubah bila perlu.'},
  {el:'.doc-it [data-f="name"]',t:'4. Cari barang',d:'Ketik minimal 2 huruf nama barang atau no item, lalu pilih dari daftar yang muncul. No item dan UOM ikut terisi. Bisa juga diketik manual.'},
  {el:'.doc-it .doc-qty',t:'5. Qty (jumlah)',d:'Tekan − atau + untuk mengubah jumlah, atau ketik langsung angkanya.'},
  {el:'.doc-it [data-f="uom"]',t:'6. UOM (satuan)',d:'Satuan barang, misalnya PCS, BOX, SAK, PAIL.'},
  {el:'.doc-it [data-f="price"]',t:'7. Harga price list',d:'Harga satuan sebelum diskon, sudah termasuk PPN 11%.'},
  {el:'.doc-it [data-f="disc"]',t:'8. Disc (%)',d:'Diskon dalam persen per barang, misalnya 3. Kosongkan bila tanpa diskon.'},
  {el:'.doc-it .doc-net',t:'9. Harga net & total',d:'Dihitung otomatis: harga setelah diskon, dikali qty.'},
  {el:'.doc-it .doc-it-hd span',t:'10. Duplikat / Hapus',d:'Duplikat menyalin baris ini (cepat untuk barang yang mirip). Hapus membuang baris.'},
  {el:'#doc-add',t:'11. Tambah barang',d:'Menambah baris barang baru. Maksimal '+DOC_MAX+' barang per surat agar muat 1 halaman.'},
  {el:'#doc-pastebtn',t:'12. Tempel dari Excel / WA',d:'Salin baris dari Excel (No item, Nama, Qty, UOM, Harga, Disc) atau daftar dari WA, tempel di kotak yang muncul, lalu tekan Masukkan.'},
  {el:'[data-m="delivery"]',t:'13. Delivery charge',d:'Ongkos kirim bila ada. Ikut dijumlahkan ke TOTAL.'},
  {el:'#doc-sum',t:'14. Ringkasan total',d:'Total otomatis. Periksa sebelum diajukan.'},
  {el:'#doc-prev',t:'15. Pratinjau',d:'Lihat tampilan surat sebelum diajukan.'},
  {el:'#doc-submit',t:'16. Ajukan approval',d:'Kirim ke admin/manager. Setelah disetujui, tombol Cetak / PDF dan Salin gambar muncul saat dokumen dibuka dari Dokumen saya.'}]};
function tour(k,force){
  const key='spdoc_tour_'+k;
  if(!window.spTour||(!force&&spTour.seen(key)))return;
  setTimeout(()=>{if(VIEW===k)spTour(TOUR[k],{key})},force?0:250);
}

const ADMIN_WA='6285945301060'; // nomor WhatsApp admin penerima notif approval

/* ---------- Formulir ---------- */
const TYPES=['Perorangan','PT','CV','Lainnya'];
function viewForm(){
  const d=CUR, bd=$('doc-bd'), c=d.cust, pi=d.kind==='PI', biz=c.type!=='Perorangan';
  bd.innerHTML='<div class="doc-msg" id="doc-msg" hidden></div>'
   +'<h3>'+(pi?'Proforma Invoice':'Surat Penawaran')+(d.no?' · '+esc(d.no):'')+'</h3>'
   +'<div class="doc-grid">'
   +'<label>Jenis pelanggan<select data-c="type">'+TYPES.map(t=>'<option'+(t===c.type?' selected':'')+'>'+t+'</option>').join('')+'</select></label>'
   +(biz?'<label>Nama perusahaan<input data-c="company" maxlength="120" value="'+esc(c.company)+'"></label><label>Up. (kontak)<input data-c="up" maxlength="120" value="'+esc(c.up)+'"></label>'
        :'<label>Nama pelanggan<input data-c="name" maxlength="120" value="'+esc(c.name)+'"></label>')
   +'<label>No. HP<input data-c="hp" maxlength="30" inputmode="tel" value="'+esc(c.hp)+'"></label>'
   +'<label class="w2">Alamat (opsional)<input data-c="addr" maxlength="120" value="'+esc(c.addr)+'"></label>'
   +'<label>Tanggal<input type="date" data-m="date" value="'+esc(d.meta.date)+'"></label>'
   +'<label>'+(pi?'Jatuh tempo':'Berlaku s.d.')+'<input type="date" data-m="until" value="'+esc(d.meta.until)+'"></label>'
   +'</div>'
   +'<h3 style="margin-top:14px">Barang</h3><div class="doc-items" id="doc-items"></div>'
   +'<div class="doc-bar"><button class="btn ghost" type="button" id="doc-add">+ Tambah barang</button><button class="btn ghost" type="button" id="doc-pastebtn">Tempel dari Excel / WA</button></div>'
   +'<div id="doc-paste" hidden><textarea id="doc-pastetx" rows="4" placeholder="Tempel baris dari Excel (No item, Nama, Qty, UOM, Harga, Disc) atau daftar dari WA, contoh: Semen 50 kg 20 sak"></textarea><button class="btn" type="button" id="doc-pasteok" style="width:auto">Masukkan</button></div>'
   +'<div class="doc-grid"><label>Delivery charge (Rp)<input data-m="delivery" inputmode="numeric" value="'+(d.meta.delivery?nf.format(d.meta.delivery):'')+'" placeholder="0"></label><label class="w2">Catatan (opsional)<input data-m="note" maxlength="300" value="'+esc(d.meta.note)+'"></label></div>'
   +'<div class="doc-sum" id="doc-sum"></div>'
   +'<div class="doc-bar"><button class="btn ghost" type="button" id="doc-back">Kembali</button><button class="btn ghost" type="button" id="doc-help2">? Panduan</button><button class="btn ghost" type="button" id="doc-prev">Pratinjau</button><button class="btn" type="button" id="doc-submit">Ajukan approval</button></div>';
  bd.querySelectorAll('[data-c]').forEach(i=>i.addEventListener('input',()=>{c[i.dataset.c]=i.value;save();if(i.dataset.c==='type')viewForm()}));
  bd.querySelectorAll('[data-m]').forEach(i=>i.addEventListener('input',()=>{d.meta[i.dataset.m]=i.dataset.m==='delivery'?parseNum(i.value):i.value;save();sum()}));
  $('doc-add').onclick=()=>{if(d.items.length>=DOC_MAX)return msg(DOC_ERR.baris,'err');d.items.push({no:'',name:'',qty:1,uom:'',price:0,disc:0});items();save()};
  $('doc-pastebtn').onclick=()=>{$('doc-paste').hidden=!$('doc-paste').hidden;$('doc-pastetx').focus()};
  $('doc-pasteok').onclick=()=>{const rows=parsePaste($('doc-pastetx').value);if(!rows.length)return;
    d.items=d.items.filter(x=>String(x.name||x.no).trim()).concat(rows);const cut=Math.max(0,d.items.length-DOC_MAX);d.items=d.items.slice(0,DOC_MAX);$('doc-pastetx').value='';$('doc-paste').hidden=true;items();save();msg(cut?(rows.length-cut)+' baris dimasukkan, '+cut+' baris tidak masuk. '+DOC_ERR.baris+' Buat dokumen baru untuk sisanya.':rows.length+' baris dimasukkan. Periksa Qty, UOM dan harga.',cut?'err':'info')};
  $('doc-back').onclick=()=>show('list');
  $('doc-prev').onclick=()=>{DOC=Object.assign({},d,{status:'menunggu',sales_name:NAME,sales_id:SID});show('view')};
  $('doc-submit').onclick=submit;
  $('doc-help2').onclick=()=>tour('form',1);
  items();
  tour('form');
}
function items(){
  const d=CUR, el=$('doc-items');
  el.innerHTML=d.items.map((x,i)=>'<div class="doc-it" data-i="'+i+'"><div class="doc-it-hd"><b>'+(i+1)+'</b><span><button type="button" class="lnk" data-a="dup">Duplikat</button> · <button type="button" class="lnk" data-a="del">Hapus</button></span></div>'
   +'<div class="doc-it-g"><label class="w2">Nama barang / No item<input data-f="name" maxlength="120" autocomplete="off" value="'+esc(x.name)+'" placeholder="ketik min. 2 huruf untuk mencari"><div class="doc-sug" hidden></div></label>'
   +'<label>No item<input data-f="no" maxlength="40" value="'+esc(x.no)+'"></label>'
   +'<label>Qty<span class="doc-qty"><button type="button" data-a="min" aria-label="Kurangi">−</button><input data-f="qty" inputmode="decimal" value="'+esc(x.qty)+'"><button type="button" data-a="plus" aria-label="Tambah">+</button></span></label>'
   +'<label>UOM<input data-f="uom" maxlength="12" value="'+esc(x.uom)+'" placeholder="PCS"></label>'
   +'<label>Harga price list<input data-f="price" inputmode="numeric" value="'+(x.price?nf.format(x.price):'')+'" placeholder="0"></label>'
   +'<label>Disc (%)<input data-f="disc" inputmode="decimal" value="'+(x.disc||'')+'" placeholder="0"></label>'
   +'<label>Harga net / Total<output class="doc-net"></output></label></div></div>').join('');
  el.querySelectorAll('.doc-it').forEach(row=>{
    const i=+row.dataset.i, x=d.items[i];
    row.querySelectorAll('[data-f]').forEach(inp=>inp.addEventListener('input',()=>{const f=inp.dataset.f;x[f]=(f==='qty'||f==='price'||f==='disc')?parseNum(inp.value):inp.value;if(f==='uom')inp.value=inp.value.toUpperCase(),x.uom=inp.value;save();sum();if(f==='name'||f==='no')suggest(row,x,inp.value)}));
    row.querySelector('[data-a="min"]').onclick=()=>{x.qty=Math.max(1,(+x.qty||1)-1);row.querySelector('[data-f="qty"]').value=x.qty;save();sum()};
    row.querySelector('[data-a="plus"]').onclick=()=>{x.qty=(+x.qty||0)+1;row.querySelector('[data-f="qty"]').value=x.qty;save();sum()};
    row.querySelector('[data-a="dup"]').onclick=()=>{if(d.items.length>=DOC_MAX)return msg(DOC_ERR.baris,'err');d.items.splice(i+1,0,Object.assign({},x));items();save()};
    row.querySelector('[data-a="del"]').onclick=()=>{d.items.splice(i,1);if(!d.items.length)d.items.push({no:'',name:'',qty:1,uom:'',price:0,disc:0});items();save()};
  });
  sum();
}
// Pencarian item dari data penjualan toko (10 hasil, server). Ditunda 300 ms supaya hemat.
let sugT=0;
function suggest(row,x,q){
  clearTimeout(sugT);const box=row.querySelector('.doc-sug');
  if(String(q).trim().length<2){box.hidden=true;return}
  sugT=setTimeout(async()=>{
    const r=await rpc('sp_item_search',{p_q:q});
    if(!r.ok||!r.rows||!r.rows.length){box.hidden=true;return}
    box.innerHTML=r.rows.map(s=>'<button type="button" data-no="'+esc(s.no)+'" data-nm="'+esc(s.name)+'"><b>'+esc(s.no)+'</b> '+esc(s.name)+'</button>').join('');box.hidden=false;
    box.querySelectorAll('button').forEach(b=>b.onclick=()=>{x.no=b.dataset.no;x.name=b.dataset.nm;row.querySelector('[data-f="no"]').value=x.no;row.querySelector('[data-f="name"]').value=x.name;box.hidden=true;save()});
  },300);
}
function sum(){
  const d=CUR,k=docCalc(d.items,d.meta.delivery);
  document.querySelectorAll('#doc-items .doc-it').forEach((row,i)=>{const o=row.querySelector('.doc-net');if(o)o.textContent='Rp '+nf.format(k.lines[i].net)+' / Rp '+nf.format(k.lines[i].total)});
  const s=$('doc-sum');if(s)s.innerHTML='Subtotal barang <b>Rp '+nf.format(k.sub)+'</b> · Delivery <b>Rp '+nf.format(k.delivery)+'</b> · <span>TOTAL <b>Rp '+nf.format(k.total)+'</b></span>';
}
function hasDraft(d){return !!(d&&((d.cust&&String(d.cust.company||d.cust.name||d.cust.hp||'').trim())||(d.items||[]).some(x=>String(x.name||x.no).trim())))}
function save(){if(!CUR.id)ls.set(dKey(),CUR)}
async function submit(){
  const d=CUR, v=validateDoc(d);
  if(v){msg(errText(v),'err');return}
  const b=$('doc-submit');b.disabled=true;b.textContent='Mengirim…';
  const r=await rpc('sp_doc_submit',{p_doc:{id:d.id||null,kind:d.kind,cust:d.cust,items:d.items.map(x=>({no:String(x.no||'').trim(),name:String(x.name||'').trim(),qty:+x.qty||0,uom:String(x.uom||'').trim(),price:+x.price||0,disc:+x.disc||0})),meta:d.meta,from_no:d.from_no||null}});
  b.disabled=false;b.textContent='Ajukan approval';
  if(!r.ok){msg(errText(r.err),'err');return}
  if(!d.id) ls.set(dKey(),null);
  await loadDoc(r.id);
  msg('Dokumen '+r.no+' diajukan. Menunggu approval admin / manager. Kirim notif WhatsApp ke admin:','ok');
  // Notif WA gratis: membuka WhatsApp sales dengan pesan siap kirim ke nomor admin; sales tinggal tekan Kirim
  const m=$('doc-msg'), D=DOC||{}, c=D.cust||{}, a=document.createElement('a');
  if(m){a.className='btn doc-wa';a.target='_blank';a.rel='noopener';a.textContent='Kirim notif WA ke admin';
    a.href='https://wa.me/'+ADMIN_WA+'?text='+encodeURIComponent('Mohon approval '+(D.kind==='PI'?'Proforma Invoice':'Surat Penawaran')+' '+(D.no||r.no)
      +'\nCustomer: '+(c.company||c.name||'-')+'\nTotal: Rp '+new Intl.NumberFormat('id-ID').format(Math.round(+D.total||0))
      +'\nSalesperson: '+(D.sales_name||'')+' ('+(D.sales_id||'')+')\nBuka menu Approval dokumen: '+location.origin+location.pathname.replace(/[^/]*$/,'')+'monitoring.html');
    m.appendChild(document.createElement('br'));m.appendChild(a);}
}

/* ---------- Lihat dokumen ---------- */
function viewDoc(){
  const d=DOC, bd=$('doc-bd'), ok=d.status==='disetujui', saved=!!d.id, s=ST[d.status]||['Draf (belum diajukan)','am'];
  bd.innerHTML='<div class="doc-msg" id="doc-msg" hidden></div>'
   +'<div class="doc-bar"><button class="btn ghost" type="button" id="doc-back">'+(saved?'Daftar':'Kembali ke formulir')+'</button>'
   +(saved?'<i class="doc-st '+s[1]+'">'+s[0]+'</i>':'')
   +(saved&&d.status==='ditolak'&&d.note?'<span class="note">Catatan: '+esc(d.note)+'</span>':'')
   +(saved?'<button class="btn ghost" type="button" id="doc-edit">Ubah</button>':'')
   +(ok?'<button class="btn" type="button" id="doc-print">Cetak / PDF</button><button class="btn" type="button" id="doc-shot">Salin gambar</button>':'')
   +(ok&&d.kind==='SP'?'<button class="btn ghost" type="button" id="doc-topi">Jadikan Proforma</button>':'')+'</div>'
   +(ok?'<p class="note">Mengubah dokumen yang sudah disetujui mengirimnya lagi untuk approval.</p>':'<p class="note">'+(saved?'Cetak, PDF dan gambar tersedia setelah dokumen disetujui.':'Ini pratinjau. Ajukan approval dari formulir.')+'</p>')
   +'<div class="doc-scroll"><div id="doc-page">'+renderDoc(d)+'</div></div>';
  docFit($('doc-page').firstElementChild);
  $('doc-back').onclick=()=>saved?show('list'):show('form');
  if(saved) $('doc-edit').onclick=()=>{CUR={id:d.id,no:d.no,kind:d.kind,cust:Object.assign({},d.cust),items:(d.items||[]).map(x=>Object.assign({},x)),meta:Object.assign({},d.meta),from_no:d.from_no||''};show('form')};
  if(ok){
    $('doc-print').onclick=()=>printDoc(d);
    $('doc-shot').onclick=e=>{ // gambar HD (4x) dari salinan tanpa zoom: semua baris utuh
      if(!window.DomShot) return; const w=document.createElement('div');w.className='doc-print';w.innerHTML=renderDoc(d);document.body.appendChild(w);
      DomShot(w.firstElementChild,docFileName(d)+'.png',{btn:e.currentTarget,scale:4}).finally(()=>w.remove());
    };
    if(d.kind==='SP') $('doc-topi').onclick=()=>{CUR=Object.assign(blank('PI'),{cust:Object.assign({},d.cust),items:(d.items||[]).map(x=>Object.assign({},x)),from_no:d.no});CUR.meta.delivery=(d.meta&&d.meta.delivery)||0;CUR.meta.note=(d.meta&&d.meta.note)||'';show('form')};
  }
}
function printDoc(d){
  const w=document.createElement('div');w.className='doc-print';w.innerHTML=renderDoc(d);document.body.appendChild(w);docFit(w.firstElementChild);
  document.body.classList.add('doc-printing');const done=()=>{w.remove();document.body.classList.remove('doc-printing');window.removeEventListener('afterprint',done)};window.addEventListener('afterprint',done);
  const t=document.title;document.title=docFileName(d);
  setTimeout(()=>{window.print();document.title=t;setTimeout(done,1000)},300); // beri waktu logo dimuat
}

window.addEventListener('sp:render',e=>{const d=e.detail||{};if(!d.key||!d.code)return;K=d.key;T=d.code;SID=d.id||'';NAME=d.name||'';ensureCard()});
const sw=$('switch');if(sw)sw.addEventListener('click',()=>{K=T=SID='';close();const c=$('doc-card');if(c)c.remove()});
})();
