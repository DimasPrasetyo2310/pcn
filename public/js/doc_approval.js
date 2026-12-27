// Approval Surat Penawaran & Proforma Invoice (admin dan manager di doc_approvers), plus arsip Excel lalu hapus bulanan.
// Hanya muncul untuk penyetuju. Jumlah menunggu dicek tiap 60 detik saat tab terlihat (ringkasan saja, hemat egress).
(function(){
'use strict';
const C=window.APP_CONFIG||{}; if(!window.supabase||!C.SUPABASE_URL||!C.SUPABASE_PUBLISHABLE_KEY) return;
const SB=window.supabase.createClient(C.SUPABASE_URL,C.SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:true,autoRefreshToken:false,detectSessionInUrl:false}});
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=new Intl.NumberFormat('id-ID');
const BL=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const ymLabel=ym=>BL[+ym.slice(2)-1]+' 20'+ym.slice(0,2);
const ymOf=(d)=>d.toLocaleDateString('sv-SE',{timeZone:'Asia/Jakarta'}).slice(2,7).replace('-','');
const ST={menunggu:['Menunggu','am'],disetujui:['Disetujui','gd'],ditolak:['Ditolak','bd'],riwayat:['Riwayat','']};
async function rpc(fn,args){try{const {data,error}=await SB.rpc(fn,args||{});if(error)return {ok:false,err:error.message};return data}catch(e){return {ok:false,err:String(e&&e.message||e)}}}
let TAB='menunggu', YM='', ARCH=new Set(), ADMIN=false, HYM='';
const css=`.dap-btn{position:fixed;left:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:80;border:0;border-radius:99px;background:#0f2547;color:#fff;font:700 14px/1 var(--font-ui,system-ui,sans-serif);padding:12px 16px;box-shadow:0 10px 24px -8px rgba(0,0,0,.45);cursor:pointer}
.has-sidenav .dap-btn{display:none} /* di sidebar: menu Admin, di bawah PIN link salesperson */
.dap-btn b{display:inline-block;min-width:22px;padding:3px 6px;margin-left:6px;border-radius:99px;background:#f5b400;color:#111;font-size:12px}
.dap-ov{position:fixed;inset:0;z-index:2200;background:rgba(10,20,40,.55);display:flex;align-items:center;justify-content:center;padding:12px}
.dap-box{background:#fff;color:#16202e;border-radius:14px;width:100%;max-width:1000px;max-height:92vh;display:flex;flex-direction:column;overflow:hidden;font:14px/1.45 var(--font-ui,system-ui,sans-serif)}
.dap-hd{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid #e3e8f1}.dap-hd h2{margin:0;font-size:17px}
.dap-bd{overflow:auto;padding:14px 16px}.dap-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 12px}
.dap-bar button,.dap-bar select{font:inherit;border:1.5px solid #cdd5e3;background:#fff;border-radius:9px;padding:8px 12px;cursor:pointer}
.dap-bar button[aria-pressed=true],.dap-bar .pri{background:#0f2547;border-color:#0f2547;color:#fff}.dap-bar .dan{background:#b4271c;border-color:#b4271c;color:#fff}.dap-bar button:disabled{opacity:.5;cursor:not-allowed}
.dap-x{border:0;background:#eef1f7;border-radius:8px;width:34px;height:34px;font-size:20px;cursor:pointer}
.dap-tb{width:100%;border-collapse:collapse}.dap-tb th,.dap-tb td{padding:8px;border-bottom:1px solid #e3e8f1;text-align:left;font-size:13.5px}.dap-tb .r{text-align:right}.dap-tb tr[data-id]{cursor:pointer}.dap-tb tr[data-id]:hover td{background:#f1f8f6}
.dap-st{display:inline-block;font-size:12px;font-weight:800;padding:3px 9px;border-radius:99px}.dap-st.am{background:#fdf1d6;color:#a86a00}.dap-st.gd{background:#e4f4ec;color:#0e6b49}.dap-st.bd{background:#fdeae8;color:#b4271c}
.dap-msg{padding:9px 12px;border-radius:9px;margin:0 0 10px;background:#eef3fb}.dap-msg.err{background:#fdeae8;color:#b4271c}.dap-msg.warn{background:#fdf1d6;color:#7a4d00}.dap-msg.ok{background:#e4f4ec;color:#0e6b49}
.dap-arc{border:1px solid #e3e8f1;border-radius:12px;padding:12px;margin-top:16px;background:#fbfcfe}.dap-arc h3{margin:0 0 8px;font-size:15px}`;
let btn=null;
async function init(){
  const ok=await rpc('is_doc_approver'); if(ok!==true) return;
  ADMIN=(await rpc('app_role'))==='admin'; // tab Riwayat khusus admin (server juga menolak selain admin)
  const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
  btn=document.createElement('button');btn.type='button';btn.id='dap-btn';btn.className='dap-btn no-shot';btn.textContent='Approval dokumen';btn.addEventListener('click',open);document.body.appendChild(btn);
  count();setInterval(()=>{if(!document.hidden)count()},60000);
}
async function count(){const n=await rpc('doc_pending_count');if(!btn)return;btn.innerHTML='Approval dokumen'+(+n>0?'<b>'+(+n)+'</b>':'')}
function open(){
  close();
  const o=document.createElement('div');o.className='dap-ov';o.id='dap-ov';
  o.innerHTML='<div class="dap-box" role="dialog" aria-modal="true" aria-labelledby="dap-t"><div class="dap-hd"><h2 id="dap-t">Approval Penawaran &amp; Proforma</h2><button class="dap-x" type="button" id="dap-x" aria-label="Tutup">×</button></div><div class="dap-bd" id="dap-bd"></div></div>';
  document.body.appendChild(o);$('dap-x').onclick=close;o.addEventListener('click',e=>{if(e.target===o)close()});document.addEventListener('keydown',esc1);
  list();
}
function esc1(e){if(e.key==='Escape')close()}
function close(){const o=$('dap-ov');if(o)o.remove();document.removeEventListener('keydown',esc1);count()}
function msg(t,k){const m=$('dap-msg');if(!m)return;m.hidden=!t;m.className='dap-msg '+(k||'');m.textContent=t||''}

async function list(){
  const bd=$('dap-bd');if(!bd)return;
  if(TAB==='riwayat') return hist();
  const now=new Date(), last=new Date(now.getFullYear(),now.getMonth()-1,15), yms=[ymOf(now),ymOf(last),ymOf(new Date(now.getFullYear(),now.getMonth()-2,15))];
  bd.innerHTML='<div class="dap-msg" id="dap-msg" hidden></div><div class="dap-bar">'
   +tabs().map(s=>'<button type="button" data-t="'+s+'" aria-pressed="'+(TAB===s)+'">'+ST[s][0]+'</button>').join('')
   +'<select id="dap-ym" aria-label="Bulan"><option value="">Semua bulan</option>'+yms.map(y=>'<option value="'+y+'"'+(y===YM?' selected':'')+'>'+ymLabel(y)+'</option>').join('')+'</select></div>'
   +'<div id="dap-list">Memuat…</div>'
   +'<div class="dap-arc"><h3>Arsip bulanan</h3><div id="dap-use" class="dap-msg" hidden></div><div class="dap-bar"><select id="dap-aym">'+yms.slice(1).map(y=>'<option value="'+y+'">'+ymLabel(y)+'</option>').join('')+'</select>'
   +'<button type="button" class="pri" id="dap-dl">Unduh arsip (Excel)</button><button type="button" class="dan" id="dap-del" disabled>Hapus dokumen bulan ini</button></div>'
   +'<p style="margin:0;font-size:12.5px;color:#5b6678">Unduh arsip dulu, simpan filenya, lalu hapus. Data yang dihapus tidak bisa dikembalikan dari Supabase. Hanya admin yang bisa menghapus.</p></div>';
  bd.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{TAB=b.dataset.t;list()});
  $('dap-ym').onchange=e=>{YM=e.target.value;list()};
  $('dap-aym').onchange=()=>{$('dap-del').disabled=!ARCH.has($('dap-aym').value)};
  $('dap-dl').onclick=archive;$('dap-del').onclick=purge;$('dap-del').disabled=!ARCH.has($('dap-aym').value);
  usage();
  const r=await rpc('doc_list',{p_status:TAB,p_ym:YM||null}), el=$('dap-list');if(!el)return;
  if(!r||!r.ok){el.textContent='Gagal memuat: '+((r&&r.err)||'');return}
  el.innerHTML=r.rows.length?'<table class="dap-tb"><thead><tr><th>No dokumen</th><th>Sales</th><th>Pelanggan</th><th class="r">Barang</th><th class="r">Total</th><th>Status</th></tr></thead><tbody>'
    +r.rows.map(x=>'<tr data-id="'+esc(x.id)+'"><td><b>'+esc(x.no)+'</b></td><td>'+esc(x.sales_name||x.sales_id)+'</td><td>'+esc(x.cust_name||'')+'</td><td class="r">'+x.n+'</td><td class="r">Rp '+nf.format(Math.round(x.total))+'</td><td><span class="dap-st '+ST[x.status][1]+'">'+ST[x.status][0]+'</span></td></tr>').join('')+'</tbody></table>'
    :'<p>Tidak ada dokumen '+ST[TAB][0].toLowerCase()+'.</p>';
  el.querySelectorAll('tr[data-id]').forEach(t=>t.onclick=()=>detail(t.dataset.id));
}
const tabs=()=>['menunggu','disetujui','ditolak'].concat(ADMIN?['riwayat']:[]);
const fdt=v=>v?new Date(v).toLocaleString('id-ID',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):'';
const stb=s=>'<span class="dap-st '+((ST[s]||[])[1]||'')+'">'+esc((ST[s]||[s])[0])+'</span>';
/* ---------- Riwayat (khusus admin): tetap ada setelah dokumen bulanan dihapus ---------- */
async function hist(){
  const bd=$('dap-bd');if(!bd)return;
  bd.innerHTML='<div class="dap-msg" id="dap-msg" hidden></div><div class="dap-bar">'+tabs().map(s=>'<button type="button" data-t="'+s+'" aria-pressed="'+(TAB===s)+'">'+ST[s][0]+'</button>').join('')
    +'<select id="dap-hym" aria-label="Bulan"><option value="">Semua bulan</option></select></div><div id="dap-list">Memuat…</div>';
  bd.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{TAB=b.dataset.t;list()});
  const r=await rpc('doc_hist',{p_ym:HYM||null}), el=$('dap-list');if(!el)return;
  if(!r||!r.ok){el.textContent=r&&r.err==='role'?'Riwayat khusus admin.':'Gagal memuat: '+((r&&r.err)||'');return}
  const sel=$('dap-hym');(r.yms||[]).forEach(y=>{const o=document.createElement('option');o.value=y;o.textContent=ymLabel(y);if(y===HYM)o.selected=true;sel.appendChild(o)});
  sel.onchange=e=>{HYM=e.target.value;hist()};
  const tot=r.rows.reduce((a,x)=>a+(+x.total||0),0);
  el.innerHTML=r.rows.length?'<p style="margin:0 0 8px;font-size:13px;color:#5b6678">'+r.rows.length+' dokumen · total Rp '+nf.format(Math.round(tot))+(r.rows.length>=500?' · menampilkan 500 terbaru, pilih bulan untuk melihat lainnya':'')+'. Klik baris untuk melihat detail.</p>'
    +'<div style="overflow:auto"><table class="dap-tb"><thead><tr><th>Dibuat</th><th>No dokumen</th><th>Salesperson</th><th>Customer</th><th>No HP</th><th class="r">Barang</th><th class="r">Total</th><th>Status</th></tr></thead><tbody>'
    +r.rows.map(x=>'<tr data-id="'+esc(x.id)+'"><td>'+esc(fdt(x.created_at))+'</td><td><b>'+esc(x.no)+'</b></td><td>'+esc(x.sales_name||x.sales_id)+'</td><td>'+esc(x.cust_name||'')+'</td><td>'+esc(x.cust_hp||'')+'</td><td class="r">'+x.n+'</td><td class="r">Rp '+nf.format(Math.round(x.total))+'</td><td>'+stb(x.status)+'</td></tr>').join('')
    +'</tbody></table></div>':'<p>Belum ada riwayat.</p>';
  el.querySelectorAll('tr[data-id]').forEach(t=>t.onclick=()=>histDetail(t.dataset.id));
}
async function histDetail(id){
  const r=await rpc('doc_hist_get',{p_id:id});
  if(!r||!r.ok){msg('Gagal membuka riwayat: '+((r&&r.err)||''),'err');return}
  const d=r.doc,c=d.cust||{},m=d.meta||{},k=docCalc(d.items||[],m.delivery), rp=v=>'Rp '+nf.format(Math.round(+v||0));
  const kv=(a,b)=>b?'<tr><th style="width:150px;color:#5b6678;font-weight:600">'+a+'</th><td>'+b+'</td></tr>':'';
  const p=document.createElement('div');p.className='dap-ov';p.style.zIndex='2300';p.id='dap-hpop';
  p.innerHTML='<div class="dap-box" role="dialog" aria-modal="true" aria-labelledby="dap-ht" style="max-width:820px"><div class="dap-hd"><h2 id="dap-ht">'+esc(d.no)+' '+stb(d.status)+'</h2><button class="dap-x" type="button" id="dap-hx" aria-label="Tutup">×</button></div><div class="dap-bd">'
    +'<table class="dap-tb" style="margin-bottom:12px">'+kv('Jenis',d.kind==='PI'?'Proforma Invoice':'Surat Penawaran')+kv('Salesperson',esc((d.sales_name||'')+' · '+d.sales_id))
    +kv('Customer',esc(c.company||c.name||'')+(c.type?' <small>('+esc(c.type)+')</small>':''))+kv('Up.',esc(c.up||''))+kv('No HP',esc(c.hp||''))+kv('Alamat',esc(c.addr||''))
    +kv('Tanggal surat',esc(m.date||''))+kv(d.kind==='PI'?'Jatuh tempo':'Berlaku s.d.',esc(m.until||''))+kv('Ref. penawaran',esc(d.from_no||''))
    +kv('Dibuat',esc(fdt(d.created_at)))+kv('Diputuskan',d.decided_at?esc(fdt(d.decided_at)+' oleh '+(d.decided_by||'')):'')+kv('Catatan',esc(m.note||''))+kv('Catatan penyetuju',esc(d.note||''))+'</table>'
    +'<div style="overflow:auto"><table class="dap-tb"><thead><tr><th>No item</th><th>Nama barang</th><th class="r">Qty</th><th>UOM</th><th class="r">Harga</th><th class="r">Disc</th><th class="r">Harga net</th><th class="r">Total</th></tr></thead><tbody>'
    +(d.items||[]).map((x,i)=>'<tr><td>'+esc(x.no||'')+'</td><td>'+esc(x.name||'')+'</td><td class="r">'+nf.format(+x.qty||0)+'</td><td>'+esc(x.uom||'')+'</td><td class="r">'+rp(x.price)+'</td><td class="r">'+(+x.disc||0)+'%</td><td class="r">'+rp(k.lines[i].net)+'</td><td class="r">'+rp(k.lines[i].total)+'</td></tr>').join('')
    +(k.delivery?'<tr><td colspan="7">Delivery charge</td><td class="r">'+rp(k.delivery)+'</td></tr>':'')
    +'<tr><td colspan="7"><b>TOTAL (termasuk PPN 11%)</b></td><td class="r"><b>'+rp(d.total)+'</b></td></tr></tbody></table></div></div></div>';
  document.body.appendChild(p);
  const x=()=>{p.remove();document.removeEventListener('keydown',ek,true)}, ek=e=>{if(e.key==='Escape'){e.stopImmediatePropagation();x()}};
  $('dap-hx').onclick=x;p.addEventListener('click',e=>{if(e.target===p)x()});document.addEventListener('keydown',ek,true);$('dap-hx').focus();
}
async function usage(){
  const u=await rpc('doc_usage'), el=$('dap-use');if(!u||!u.ok||!el)return;
  const mb=u.bytes/1048576, late=new Date().getDate()>7&&!u.last_month_archived&&u.last_month_docs>0;
  if(u.last_month_archived) ARCH.add(u.last_month);
  $('dap-del').disabled=!ARCH.has($('dap-aym').value);
  el.hidden=false;el.className='dap-msg'+(mb>15||late?' warn':'');
  el.textContent='Ukuran data dokumen: '+mb.toFixed(1)+' MB · '+u.count+' dokumen.'+(mb>15?' Lebih dari 15 MB, segera arsip dan hapus.':'')+(late?' Arsip '+ymLabel(u.last_month)+' belum diunduh.':'');
}
async function detail(id){
  const r=await rpc('doc_get',{p_id:id}), bd=$('dap-bd');if(!bd)return;
  if(!r||!r.ok){msg('Gagal membuka dokumen: '+((r&&r.err)||''),'err');return}
  const d=r.doc, wait=d.status==='menunggu';
  bd.innerHTML='<div class="dap-msg" id="dap-msg" hidden></div><div class="dap-bar"><button type="button" id="dap-back">Kembali</button>'
   +(wait?'<button type="button" class="pri" id="dap-ok">Setujui</button><button type="button" class="dan" id="dap-no">Tolak</button>':'<span class="dap-st '+ST[d.status][1]+'">'+ST[d.status][0]+'</span>'+(d.decided_by?' <span>oleh '+esc(d.decided_by)+'</span>':'')+(d.note?' <span>· '+esc(d.note)+'</span>':''))
   +'</div><div class="doc-scroll">'+renderDoc(Object.assign({},d,{status:'menunggu'}))+'</div>';
  docFit([...document.querySelectorAll('.doc-scroll .docpage')].pop());
  $('dap-back').onclick=list;
  if(wait){
    $('dap-ok').onclick=()=>decide(id,true,'');
    $('dap-no').onclick=()=>{const n=prompt('Alasan penolakan (wajib, akan dilihat sales):','');if(n===null)return;if(!n.trim()){msg('Alasan penolakan wajib diisi.','err');return}decide(id,false,n)};
  }
}
async function decide(id,ok,note){
  const r=await rpc('doc_decide',{p_id:id,p_ok:ok,p_note:note});
  if(!r||!r.ok){msg(r&&r.err==='status'?'Dokumen sudah diputuskan atau diubah sales. Muat ulang daftar.':'Gagal: '+((r&&r.err)||''),'err');return}
  await list();msg(ok?'Dokumen disetujui. Sales sekarang bisa mencetak dan mengirimnya.':'Dokumen ditolak. Sales akan melihat catatan Anda.','ok');count();
}
const loadXlsx=()=>window.XLSX?Promise.resolve():new Promise((ok,ko)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';s.onload=ok;s.onerror=()=>ko(new Error('Pustaka Excel gagal dimuat.'));document.head.appendChild(s)});
async function archive(){
  const ym=$('dap-aym').value, b=$('dap-dl');b.disabled=true;
  try{
    await loadXlsx();
    const r=await rpc('doc_archive',{p_ym:ym});if(!r||!r.ok)throw new Error((r&&r.err)||'gagal');
    const D=[['No','Jenis','Tanggal','Berlaku/Jatuh tempo','Ref. penawaran','Sales','ID sales','Pelanggan','Kontak','No HP','Alamat','Delivery charge','Total','Status','Penyetuju','Catatan']],I=[['No dokumen','No item','Nama barang','Qty','UOM','Harga price list','Disc %','Harga net','Total']];
    r.docs.forEach(d=>{const c=d.cust||{},m=d.meta||{},k=docCalc(d.items||[],m.delivery);
      D.push([d.no,d.kind==='PI'?'Proforma Invoice':'Surat Penawaran',m.date||'',m.until||'',d.from_no||'',d.sales_name||'',d.sales_id,c.company||c.name||'',c.up||'',c.hp||'',c.addr||'',k.delivery,k.total,d.status,d.decided_by||'',d.note||'']);
      (d.items||[]).forEach((x,i)=>I.push([d.no,x.no,x.name,+x.qty,x.uom,+x.price,+x.disc||0,k.lines[i].net,k.lines[i].total]))});
    const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(D),'Dokumen');XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(I),'Barang');
    XLSX.writeFile(wb,'arsip-penawaran-proforma-'+ymLabel(ym).replace(' ','-')+'.xlsx');
    ARCH.add(ym);$('dap-del').disabled=false;msg('Arsip '+ymLabel(ym)+' diunduh ('+r.docs.length+' dokumen). Simpan filenya, lalu klik Hapus bila sudah aman.','ok');
  }catch(e){msg('Gagal mengunduh arsip: '+(e.message||e),'err')}
  b.disabled=false;
}
async function purge(){
  const ym=$('dap-aym').value;
  if(!confirm('Hapus permanen semua dokumen '+ymLabel(ym)+' dari Supabase? Pastikan file arsip Excel sudah tersimpan. Tindakan ini tidak bisa dibatalkan.'))return;
  const r=await rpc('doc_purge',{p_ym:ym});
  if(!r||!r.ok){msg({arsip:'Unduh arsip bulan ini dulu.',berubah:'Ada dokumen yang berubah setelah arsip diunduh. Unduh arsip lagi.',role:'Hanya admin yang bisa menghapus.'}[r&&r.err]||('Gagal: '+((r&&r.err)||'')),'err');return}
  ARCH.delete(ym);await list();msg(r.deleted+' dokumen '+ymLabel(ym)+' dihapus.','ok');
}
init();
})();
