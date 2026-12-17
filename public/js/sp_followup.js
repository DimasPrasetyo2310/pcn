// Follow Up Customer harian di link salesperson.
// Data customer hanya disimpan di browser sales (localStorage) dan terhapus otomatis saat ganti hari.
// Server (RPC fu_sp_day) hanya mencatat angka: jumlah diunggah & jumlah dikontak, batas 40/hari.
(function(){
'use strict';
const CFG=window.APP_CONFIG||{};
const SB=(window.supabase&&CFG.SUPABASE_URL&&CFG.SUPABASE_PUBLISHABLE_KEY)?window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}}):null;
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=new Intl.NumberFormat('id-ID');
const digits=s=>String(s==null?'':s).replace(/\D/g,'');
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Jakarta'});
const titleCase=s=>String(s||'').toLowerCase().replace(/(^|[\s.'-])([a-z])/g,(m,a,b)=>a+b.toUpperCase()).trim();
const isMobile=()=>/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
const GAP=[8,15];
const XLSX_URL='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';

// Nomor HP Indonesia -> format WhatsApp 62xxx; kosong bila tidak valid
function waNum(hp){let d=digits(hp);if(d.startsWith('0'))d='62'+d.slice(1);else if(d.startsWith('8'))d='62'+d;return /^62\d{8,13}$/.test(d)?d:''}

/* ---------- Template dasar (anti-spam & PDP) ----------
   Identitas jelas, alasan menghubungi, tanpa link, emoji secukupnya, mengajak membalas, dan ada cara berhenti. */
const TEMPLATES=[
  {judul:'Sapaan member',isi:'{salam} {Bapak/Ibu|Kak} {nama} 👋\nSaya {sales} dari MITRA10 Percetakan Negara. {Saya menghubungi karena Bapak/Ibu terdaftar sebagai member kami|Pesan ini saya kirim karena Bapak/Ibu terdaftar sebagai member MITRA10}.\n\n{Ada rencana renovasi atau kebutuhan rumah yang bisa saya bantu?|Kalau sedang cari bahan bangunan atau perlengkapan rumah, saya siap bantu cek stok dan harganya.} 🙏\n\nBalas STOP bila tidak ingin dihubungi lagi.'},
  {judul:'Info promo singkat',isi:'{Halo|Hai} {Bapak/Ibu|Kak} {nama} 😊\n{Saya|Ini} {sales}, sales MITRA10 Percetakan Negara.\n{Minggu ini ada promo untuk member di toko kami.|Sedang ada promo khusus member di toko kami.} {Mau saya kirimkan detailnya?|Boleh saya info detailnya?}\n\nBalas STOP bila tidak ingin dihubungi lagi.'},
  {judul:'Tawaran bantuan',isi:'{salam} {nama} 🙏\nPerkenalkan, saya {sales} dari MITRA10 Percetakan Negara, tempat Bapak/Ibu terdaftar sebagai member.\n{Kalau ada barang yang sedang dicari, cukup balas pesan ini, nanti saya bantu cek.|Saya siap bantu bila ada kebutuhan bahan bangunan atau perlengkapan rumah.}\n\nBalas STOP bila tidak ingin dihubungi lagi.'}
];
function salam(){const h=+new Date().toLocaleString('en-US',{hour:'numeric',hour12:false,timeZone:'Asia/Jakarta'})%24;return h<11?'Selamat pagi':h<15?'Selamat siang':h<18?'Selamat sore':'Selamat malam'}
function firstName(full){const w=String(full||'').replace(/\./g,'. ').trim().split(/\s+/).filter(Boolean);const f=w.find(x=>x.replace(/\W/g,'').length>2)||w[0]||'';return titleCase(f.replace(/\.$/,''))}
function renderMsg(isi,c){
  const v={salam:salam(),nama:titleCase(c.n)||'Bapak/Ibu',sales:firstName(NAME)};
  let t=String(isi).replace(/\{(salam|nama|sales)\}/g,(m,k)=>v[k]);
  t=t.replace(/\{([^{}]*\|[^{}]*)\}/g,(m,o)=>{const a=o.split('|');return a[Math.floor(Math.random()*a.length)]});
  return t.trim();
}

/* ---------- Penyimpanan lokal (hanya hari ini) ---------- */
let K='',T='',SID='',NAME='',DB=null,ST={uploaded:0,contacted:0,limit:40},TAB='todo',QQ=null,RR=0,SHOW=60;
const lsKey=()=>'fu_db_'+SID;
function loadLocal(){
  DB=null;
  try{const x=JSON.parse(localStorage.getItem(lsKey())||'null');
    if(x&&x.day===today()&&Array.isArray(x.rows))DB=x;else localStorage.removeItem(lsKey());}catch(e){}
  // bersihkan sisa database salesperson lain / hari lain di browser ini
  try{Object.keys(localStorage).filter(k=>k.startsWith('fu_db_')&&k!==lsKey()).forEach(k=>{try{const x=JSON.parse(localStorage.getItem(k));if(!x||x.day!==today())localStorage.removeItem(k)}catch(e){localStorage.removeItem(k)}})}catch(e){}
}
function saveLocal(){try{if(DB)localStorage.setItem(lsKey(),JSON.stringify(DB));else localStorage.removeItem(lsKey())}catch(e){}}

/* ---------- Server: hanya angka ---------- */
async function day(args){
  const {data,error}=await SB.rpc('fu_sp_day',Object.assign({p_key:K,p_token:T},args||{}));
  if(error)throw error;return data;
}
async function refresh(){
  const card=ensureCard();
  try{const r=await day();if(!r||!r.ok){card.hidden=true;return}ST=r;card.hidden=false;loadLocal();renderCard()}
  catch(e){card.hidden=true}
}

/* ---------- Unggah file ---------- */
function loadXlsx(){return window.XLSX?Promise.resolve():new Promise((res,rej)=>{const s=document.createElement('script');s.src=XLSX_URL;s.onload=res;s.onerror=()=>rej(new Error('Gagal memuat pembaca Excel'));document.head.appendChild(s)})}
// Kolom dikenali dari judul: nama, no HP, no member
function parseRows(aoa){
  let hi=-1,map={};
  for(let i=0;i<Math.min(15,aoa.length);i++){
    const m={};(aoa[i]||[]).forEach((h,j)=>{const k=String(h==null?'':h).toLowerCase().replace(/[^a-z]/g,'');if(!k)return;
      if(!('m' in m)&&/member/.test(k))m.m=j;
      else if(!('hp' in m)&&/(hp|telp|telepon|phone|whatsapp|^wa|handphone|nomor|kontak)/.test(k))m.hp=j;
      else if(!('n' in m)&&/(nama|name|customer|pelanggan)/.test(k))m.n=j;});
    if('hp' in m){hi=i;map=m;break}
  }
  if(hi<0)return null;
  const seen=new Set(),rows=[];let bad=0;
  aoa.slice(hi+1).forEach(r=>{if(!r)return;const hp=waNum(r[map.hp]);if(!hp){if(r.some(v=>v!=null&&String(v).trim()!==''))bad++;return}
    if(seen.has(hp))return;seen.add(hp);
    rows.push({n:String('n' in map&&r[map.n]!=null?r[map.n]:'').replace(/\s+/g,' ').trim(),hp,m:'m' in map&&r[map.m]!=null?String(r[map.m]).trim():'',s:0});});
  return {rows,bad};
}
async function onFile(f){
  if(!f)return;
  try{
    await loadXlsx();
    const wb=XLSX.read(await f.arrayBuffer(),{type:'array'});
    const p=parseRows(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:false,defval:null}));
    if(!p||!p.rows.length){cardMsg('Kolom No HP tidak ditemukan atau tidak ada nomor yang valid. Pakai tombol "Unduh template".','err');return}
    DB={day:today(),rows:p.rows};saveLocal();
    const r=await day({p_uploaded:p.rows.length});if(r&&r.ok)ST=r;
    renderCard();cardMsg(`${nf.format(p.rows.length)} customer siap dihubungi hari ini.${p.bad?` ${nf.format(p.bad)} baris dilewati karena nomor tidak valid.`:''} Data hanya tersimpan di perangkat ini dan terhapus otomatis besok.`,'ok');
  }catch(e){cardMsg('Gagal membaca file: '+(e.message||e),'err')}
}
async function downloadTemplate(){
  try{await loadXlsx()}catch(e){cardMsg(e.message,'err');return}
  const wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['No Member','Nama Customer','No HP'],['2010000000000','Budi Santoso','081234567890']]),'Customer');
  XLSX.writeFile(wb,'template-follow-up.xlsx');
}

/* ---------- Kartu ---------- */
function ensureCard(){
  let c=$('fu-card');if(c)return c;
  c=document.createElement('div');c.className='card';c.id='fu-card';c.hidden=true;
  c.innerHTML='<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap"><div><h2>Task Follow Up Customer Daily</h2><p class="note" style="margin:4px 0 0">Database hanya berlaku hari ini dan tersimpan di perangkat ini saja.</p></div><span class="fu-badge" id="fu-badge"></span></div><div id="fu-body"></div><div class="fu-msg" id="fu-cmsg" hidden></div><input type="file" id="fu-file" accept=".xlsx,.xls,.csv" hidden>';
  const ref=$('mb-card');ref.parentNode.insertBefore(c,ref);
  $('fu-file').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';onFile(f)});
  return c;
}
function cardMsg(t,k){const m=$('fu-cmsg');if(!m)return;m.hidden=!t;m.className='fu-msg '+(k||'info');m.textContent=t||''}
const left=()=>Math.max(0,ST.limit-ST.contacted);
function renderCard(){
  const n=DB?DB.rows.length:0,sent=DB?DB.rows.filter(r=>r.s).length:0,pct=Math.min(100,ST.contacted/ST.limit*100);
  const b=$('fu-badge');b.textContent=`Hari ini ${ST.contacted}/${ST.limit}`;b.className='fu-badge'+(ST.contacted>=ST.limit?' full':'');
  $('fu-body').innerHTML=`
    <div class="fu-sum">
      <div class="hero"><small>Database hari ini</small><b>${nf.format(n)}</b></div>
      <div><small>Sudah dikontak</small><b>${nf.format(ST.contacted)}</b></div>
      <div><small>Belum dikontak</small><b>${nf.format(Math.max(0,n-sent))}</b></div>
      <div><small>Sisa kuota</small><b>${nf.format(left())}</b></div>
    </div>
    <div class="fu-prog"><div class="row"><span>Target kontak hari ini</span><b>${ST.contacted} dari ${ST.limit}</b></div><div class="bar"><i style="width:${pct}%"></i></div></div>
    <div class="fu-act">
      ${n?`<button class="btn wa" type="button" id="fu-go"${!left()||sent>=n?' disabled':''}>${!left()?'Kuota hari ini habis':'Mulai kirim (sisa '+left()+')'}</button><button class="btn ghost" type="button" id="fu-det">Detail database</button>`:''}
      <button class="btn ${n?'ghost':''}" type="button" id="fu-up">${n?'Ganti file':'Unggah database hari ini'}</button>
      <button class="btn ghost" type="button" id="fu-tpl">Unduh template</button>
      ${n?'<button class="btn ghost" type="button" id="fu-clear">Hapus data</button>':''}
    </div>`;
  $('fu-up').onclick=()=>$('fu-file').click();
  $('fu-tpl').onclick=downloadTemplate;
  if(n){
    $('fu-go').onclick=()=>{openPop('todo');startQueue()};
    $('fu-det').onclick=()=>openPop('todo');
    $('fu-clear').onclick=e=>{if(e.target.dataset.arm){DB=null;saveLocal();renderCard();cardMsg('Data customer dihapus dari perangkat ini.','ok')}else{e.target.dataset.arm=1;e.target.textContent='Klik lagi untuk menghapus'}};
  }
}

/* ---------- Popup ---------- */
function waMode(){let m='';try{m=localStorage.getItem('fu_wa_mode')||''}catch(e){}return m==='web'||m==='app'?m:(isMobile()?'app':'web')}
function msg(t,k){const m=$('fu-msg');if(!m)return;m.hidden=!t;m.className='fu-msg '+(k||'info');m.textContent=t||''}
function openPop(tab){
  TAB=tab;SHOW=60;
  const o=document.createElement('div');o.className='ovl';o.id='fu-ovl';
  o.innerHTML=`<div class="dlg" role="dialog" aria-modal="true" aria-labelledby="fu-pt">
    <div class="hd"><div><h2 id="fu-pt">Follow Up · ${esc(NAME)}</h2><div class="per" id="fu-pper"></div></div><button class="x" type="button" id="fu-x" aria-label="Tutup">×</button></div>
    <div class="bd">
      <div class="fu-ctl">
        <label>Template pesan<select id="fu-tplsel"><option value="rr">Acak bergilir (${TEMPLATES.length} template)</option>${TEMPLATES.map((t,i)=>`<option value="${i}">${esc(t.judul)}</option>`).join('')}</select></label>
        <label>Buka WhatsApp lewat<select id="fu-mode"><option value="web">WhatsApp Web (laptop/PC)</option><option value="app">Aplikasi WhatsApp (HP)</option></select></label>
      </div>
      <div class="fu-q" id="fu-q" hidden></div>
      <div class="fu-msg" id="fu-msg" hidden></div>
      <div class="fu-tabs" id="fu-tabs"></div>
      <div class="fu-list" id="fu-list"></div>
    </div></div>`;
  document.body.appendChild(o);
  o.addEventListener('click',e=>{if(e.target===o)closePop()});
  $('fu-x').onclick=closePop;
  $('fu-mode').value=waMode();
  $('fu-mode').onchange=e=>{try{localStorage.setItem('fu_wa_mode',e.target.value)}catch(x){}};
  document.addEventListener('keydown',escClose);
  renderPop();
}
function escClose(e){if(e.key==='Escape')closePop()}
function closePop(){const o=$('fu-ovl');if(o)o.remove();if(QQ)clearInterval(QQ.tm);QQ=null;document.removeEventListener('keydown',escClose);renderCard()}
function renderPop(){
  if(!$('fu-ovl'))return;
  const R=DB?DB.rows:[],sent=R.filter(r=>r.s).length;
  $('fu-pper').textContent=`${SID} · ${nf.format(R.length)} customer hari ini · dikontak ${ST.contacted}/${ST.limit}`;
  $('fu-tabs').innerHTML=[['todo','Belum dikontak',R.length-sent],['done','Sudah terkirim',sent]].map(([v,l,n])=>`<button type="button" data-t="${v}" aria-pressed="${TAB===v}">${l} (${nf.format(n)})</button>`).join('');
  $('fu-tabs').querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{TAB=b.dataset.t;SHOW=60;renderPop()});
  const L=R.map((r,i)=>({r,i})).filter(x=>TAB==='done'?x.r.s:!x.r.s),part=L.slice(0,SHOW),full=!left();
  $('fu-list').innerHTML=(part.length?part.map(({r,i})=>`<div class="fu-row${r.s?' done':''}"><div class="who"><b>${esc(r.n||'(tanpa nama)')}</b><small>${r.m?'No. member '+esc(r.m)+' · ':''}${esc(r.hp)}</small></div>
      <div class="acts">${r.s?'<span class="fu-sent">✓ Sudah terkirim</span>':`<button type="button" class="wa" data-i="${i}"${full?' disabled':''}>Kirim WA</button>`}</div></div>`).join('')
    :'<p class="note" style="text-align:center;padding:16px">Tidak ada customer di daftar ini.</p>')
    +(L.length>SHOW?`<button type="button" class="btn ghost" id="fu-more" style="align-self:center">Tampilkan lebih banyak (${nf.format(L.length-SHOW)} lagi)</button>`:'');
  $('fu-list').querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>send(+b.dataset.i,b));
  const m=$('fu-more');if(m)m.onclick=()=>{SHOW+=60;renderPop()};
  renderQueue();
}
async function send(i,btn){
  const c=DB&&DB.rows[i];if(!c||c.s)return false;
  if(!left()){msg(`Kuota ${ST.limit} kontak hari ini sudah habis. Lanjutkan besok.`,'err');return false}
  const sel=$('fu-tplsel').value,t=sel==='rr'?TEMPLATES[RR++%TEMPLATES.length]:TEMPLATES[+sel];
  const text=renderMsg(t.isi,c),mode=$('fu-mode').value;
  if(btn)btn.disabled=true;
  const w=window.open('',mode==='web'?'wa_blast':'_blank');
  let r;try{r=await day({p_contact:true})}catch(e){r=null}
  if(!r||!r.ok){
    try{if(w)w.close()}catch(e){}
    if(r&&r.err==='limit')ST.contacted=r.contacted;
    if(btn)btn.disabled=false;
    msg(r&&r.err==='limit'?`Kuota ${r.limit} kontak hari ini sudah habis. Lanjutkan besok.`:'Gagal mencatat, coba lagi.','err');renderPop();return false;
  }
  ST=r;
  const url=(mode==='web'?'https://web.whatsapp.com/send?phone=':'https://api.whatsapp.com/send?phone=')+c.hp+'&text='+encodeURIComponent(text);
  if(w)w.location.href=url;else location.href=url;
  c.s=Date.now();saveLocal();
  msg(`Pesan ke ${c.n||c.hp} siap (${r.contacted}/${r.limit}). Tekan Kirim di WhatsApp.`,'ok');
  renderPop();return true;
}

/* ---------- Antrean dengan jeda aman ---------- */
function startQueue(){
  const ids=DB.rows.map((r,i)=>r.s?-1:i).filter(i=>i>=0).slice(0,left());
  if(!ids.length){msg(left()?'Semua customer sudah dikontak.':`Kuota ${ST.limit} kontak hari ini sudah habis.`,'info');return}
  QQ={ids,i:0,sent:0,skip:0,wait:0,busy:false,tm:null};
  msg(`Antrean ${ids.length} customer siap. Klik "Buka chat pertama". Setelah menekan Kirim di WhatsApp, kembali ke halaman ini.`,'info');
  renderQueue();
}
function renderQueue(){
  const b=$('fu-q');if(!b)return;if(!QQ){b.hidden=true;return}
  b.hidden=false;const n=QQ.ids.length,i=QQ.i,done=i>=n,c=done?null:DB.rows[QQ.ids[i]];
  b.innerHTML=`<div class="qrow"><div>${done?`<b>Selesai.</b> ${QQ.sent} chat dibuka, ${QQ.skip} dilewati.`:`<b>${i+1} dari ${n}</b> · berikutnya: <b>${esc(c.n||c.hp)}</b>`}</div>
    <div class="row">${done?'':`<button type="button" class="btn wa" id="fq-next"${QQ.wait>0||QQ.busy?' disabled':''}>${QQ.wait>0?`Jeda aman… ${QQ.wait} dtk`:(i===0?'Buka chat pertama':'Buka chat berikutnya')}</button><button type="button" class="btn ghost" id="fq-skip">Lewati</button>`}<button type="button" class="btn ghost" id="fq-stop">${done?'Tutup':'Berhenti'}</button></div></div>
    <div class="bar"><i style="width:${n?Math.round(i/n*100):0}%"></i></div>`;
  const nx=$('fq-next');if(nx)nx.onclick=async()=>{
    if(!QQ||QQ.busy||QQ.wait>0)return;QQ.busy=true;renderQueue();
    const ok=await send(QQ.ids[QQ.i]);if(!QQ)return;QQ.busy=false;
    if(!ok){if(!left())QQ.i=QQ.ids.length;renderQueue();return}
    QQ.sent++;QQ.i++;
    if(QQ.i<QQ.ids.length&&left()){QQ.wait=GAP[0]+Math.floor(Math.random()*(GAP[1]-GAP[0]+1));renderQueue();
      QQ.tm=setInterval(()=>{if(!QQ)return;QQ.wait--;if(QQ.wait<=0){clearInterval(QQ.tm);QQ.wait=0}renderQueue()},1000)}
    else{QQ.i=QQ.ids.length;renderQueue()}
  };
  const sk=$('fq-skip');if(sk)sk.onclick=()=>{QQ.skip++;QQ.i++;renderQueue()};
  $('fq-stop').onclick=()=>{if(QQ)clearInterval(QQ.tm);QQ=null;renderQueue()};
}

window.addEventListener('sp:render',e=>{const d=e.detail||{};if(!SB||!d.key||!d.code)return;
  const same=K===d.key&&T===d.code&&SID===d.id;K=d.key;T=d.code;SID=d.id||'';NAME=d.name||'';if(!same)refresh()});
const sw=$('switch');if(sw)sw.addEventListener('click',()=>{K=T=SID='';DB=null;const c=$('fu-card');if(c)c.hidden=true;closePop()});
const rl=$('reload');if(rl)rl.addEventListener('click',()=>setTimeout(refresh,300));

// self-check parser & nomor (sekali saat dimuat)
console.assert(waNum('0812-3456-7890')==='6281234567890'&&waNum('xxxxx')===''&&waNum('81234567890')==='6281234567890','waNum');
console.assert((parseRows([['Nama','No HP'],['A','0812345678'],['B','0812345678'],['C','abc']])||{}).rows.length===1,'parseRows');
})();
