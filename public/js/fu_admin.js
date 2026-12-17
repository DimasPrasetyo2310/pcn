// Rekap Follow Up harian dari link salesperson: hanya angka (diunggah, dikontak) per sales per hari.
(function(){
'use strict';
const CFG=window.APP_CONFIG||{};
if(!window.supabase||!CFG.SUPABASE_URL)return;
const SB=window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_PUBLISHABLE_KEY);
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const nf=new Intl.NumberFormat('id-ID');
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Jakarta'});
const ref=$('sp-card');if(!ref)return;
const card=document.createElement('section');card.className='card';card.id='fu-adm';card.hidden=true;
card.innerHTML='<div class="hd"><div><h2>Follow Up Customer harian</h2><p class="hint">Dari link salesperson. Hanya jumlah: member yang diunggah dan yang sudah dikontak (batas 40/hari). Data customer tidak disimpan.</p></div><div class="ctl"><input type="date" id="fu-adm-d"></div></div><div id="fu-adm-body"></div>';
ref.parentNode.insertBefore(card,ref.nextSibling);
$('fu-adm-d').value=today();
async function load(){
  const d=$('fu-adm-d').value||today();
  const [{data:rows,error},{data:sc}]=await Promise.all([
    SB.from('fu_daily').select('sales_id,uploaded,contacted,updated_at').eq('day',d),
    SB.from('dashboard_schedule').select('doc').eq('store_code','10005').maybeSingle()]);
  if(error){card.hidden=true;return}
  card.hidden=false;
  const P=new Map(((sc&&sc.doc&&sc.doc.people)||[]).map(p=>[String(p.id||'').toUpperCase(),p]));
  const L=(rows||[]).map(r=>{const p=P.get(String(r.sales_id).toUpperCase())||{};return {...r,name:p.name||'',zona:p.zona||''}})
    .sort((a,b)=>b.contacted-a.contacted||a.sales_id.localeCompare(b.sales_id));
  const U=L.reduce((s,r)=>s+r.uploaded,0),C=L.reduce((s,r)=>s+r.contacted,0);
  $('fu-adm-body').innerHTML=`<p style="margin:0 0 10px"><b>${nf.format(L.length)}</b> salesperson aktif · <b>${nf.format(U)}</b> member diunggah · <b>${nf.format(C)}</b> dikontak${U?` (${(C/U*100).toFixed(1).replace('.',',')}%)`:''}</p>`+
    (L.length?`<div style="overflow:auto"><table class="pt" style="width:100%"><thead><tr><th>Salesperson ID</th><th>Nama</th><th>Zonasi</th><th class="rt">Diunggah</th><th class="rt">Dikontak</th><th class="rt">% dikontak</th></tr></thead><tbody>${
      L.map(r=>`<tr><td>${esc(r.sales_id)}</td><td>${esc(r.name)}</td><td>${esc(r.zona)}</td><td class="rt">${nf.format(r.uploaded)}</td><td class="rt">${nf.format(r.contacted)}</td><td class="rt">${r.uploaded?(r.contacted/r.uploaded*100).toFixed(0)+'%':'–'}</td></tr>`).join('')
    }</tbody></table></div>`:'<p class="hint">Belum ada salesperson yang memakai fitur ini di tanggal tersebut.</p>');
}
$('fu-adm-d').addEventListener('change',load);
SB.auth.getSession().then(({data})=>{if(data&&data.session)load()});
})();
