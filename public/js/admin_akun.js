// Panel admin akun (dipakai di halaman Monitoring Sales Bulanan).
// Tombol "Akun & password tim" dan "PIN link salesperson" hanya muncul untuk akun ber-peran admin
// (dicek di server: pw_admin_list menolak selain admin). Tempatkan <span id="admin-btns"></span> di header.
(function(){
  const CFG=window.APP_CONFIG||{}, STORE=CFG.STORE_CODE||'10005';
  if(!window.supabase||!CFG.SUPABASE_URL) return;
  const SB=window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_PUBLISHABLE_KEY);
  const $=id=>document.getElementById(id);
  const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const fdt=v=>v?new Date(v).toLocaleString('id-ID',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'belum pernah';
  const css=`.aa-ov{position:fixed;inset:0;background:rgba(10,20,40,.55);display:flex;align-items:center;justify-content:center;z-index:9999;padding:16px}.aa-ov[hidden]{display:none}
.aa-box{background:#fff;color:#1b2a41;border-radius:14px;padding:18px;max-width:560px;width:100%;max-height:86vh;overflow:auto;box-shadow:0 12px 40px rgba(0,0,0,.3);font-size:14px}.aa-box h3{margin:0 0 6px;font-size:17px}
.aa-note{color:#5b6b82;font-size:13px;line-height:1.45;margin:4px 0 8px}.aa-row{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid #e3e8f0}.aa-row small{color:#6b7690}
.aa-req{border:1.5px solid #ee9d96;background:#fdf3f2;border-radius:10px;padding:8px 10px;margin:8px 0}.aa-req>b{color:#b4271c;font-size:13.5px}.aa-ok{border-color:#6fc59a;background:#eaf7f0}.aa-ok>b{color:#0e6b49}
.aa-b{font:inherit;font-size:12.5px;font-weight:600;padding:6px 10px;border-radius:8px;border:1px solid #c9d3e3;background:#fff;color:#0f2547;cursor:pointer;white-space:nowrap}.aa-b.go{background:#0e6b49;color:#fff;border-color:#0e6b49}.aa-b:disabled{opacity:.6}
.aa-chip{display:inline-block;padding:1px 7px;border-radius:999px;font-size:11px;font-weight:700}.aa-on{background:#e4f4ec;color:#0e6b49}.aa-off{background:#eceff5;color:#6b7690}
.aa-bt{display:flex;justify-content:flex-end;margin-top:12px}.aa-hot{background:#fdeae8!important;border-color:#ee9d96!important;color:#b4271c!important}`;
  const st=document.createElement('style'); st.textContent=css; document.head.appendChild(st);

  function ov(html){ let o=$('aa-ov'); if(!o){ o=document.createElement('div'); o.id='aa-ov'; o.className='aa-ov';
      o.addEventListener('click',onClick); document.body.appendChild(o); }
    o.innerHTML='<div class="aa-box" role="dialog" aria-modal="true">'+html+'<div class="aa-bt"><button class="aa-b" type="button" data-aax>Tutup</button></div></div>'; o.hidden=false; }
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'){ const o=$('aa-ov'); if(o) o.hidden=true; } });

  let SCH=null;
  async function names(){ if(SCH) return SCH; SCH={};
    try{ const {data}=await SB.from('dashboard_schedule').select('doc').eq('store_code',STORE).maybeSingle();
      ((data&&data.doc&&data.doc.people)||[]).forEach(p=>{ SCH[String(p.id||'').toUpperCase()]={name:p.name||p.id,zona:p.zona||''}; }); }catch(e){}
    return SCH; }

  // ---- Akun & password tim ----
  async function akun(note){
    ov('<h3>Akun &amp; password tim</h3><p class="aa-note">Memuat…</p>');
    let d=null; try{ d=(await SB.rpc('pw_admin_list')).data; }catch(e){}
    if(!d||!d.ok){ ov('<h3>Akun &amp; password tim</h3><p class="aa-note">Gagal memuat (khusus admin).</p>'); return; }
    const rows=d.rows||[], rq=rows.filter(x=>x.req_at), akt=rows.filter(x=>x.active!==false).length, sudah=rows.filter(x=>!x.must_change).length;
    const act=x=>x.me?'':(x.active!==false?'<button class="aa-b" type="button" data-act="0" data-em="'+esc(x.email)+'">Nonaktifkan</button>':'<button class="aa-b go" type="button" data-act="1" data-em="'+esc(x.email)+'">Aktifkan</button>');
    const row=x=>'<div class="aa-row"'+(x.active===false?' style="opacity:.6"':'')+'><div><b>'+esc(x.email)+'</b>'+(x.me?' (Anda)':'')+' <span class="aa-chip '+(x.active!==false?'aa-on">● Aktif':'aa-off">○ Nonaktif')+'</span><br><small>'
      +(x.req_at?'diminta reset '+esc(fdt(x.req_at))+' · ':'')+(x.role==='admin'?'Admin':'Editor')+' · login terakhir '+esc(fdt(x.last_login))+' · '
      +(x.must_change?'<span style="color:#b4271c">'+(x.reason==='password sementara dari admin'?'memakai password sementara':'belum ganti password default')+'</span>':'<span style="color:#0e6b49">password sendiri</span>')+'</small></div>'
      +(x.me?'':'<div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">'+(x.active===false?act(x):(x.req_at?'<button class="aa-b" type="button" data-rej="'+esc(x.email)+'">Tolak</button><button class="aa-b go" type="button" data-rst="'+esc(x.email)+'">Setujui</button>':'<button class="aa-b" type="button" data-rst="'+esc(x.email)+'">Reset password</button>'+act(x)))+'</div>')+'</div>';
    ov('<h3>Akun &amp; password tim</h3>'+(note||'')+'<p class="aa-note">Password tidak disimpan dalam bentuk teks sehingga tidak bisa ditampilkan. <b>Setujui/Reset</b> membuat password sementara (tampil sekali); pemilik akun wajib membuat password baru saat login. <b>Nonaktifkan</b> untuk orang yang sudah keluar dari tim. '+akt+' dari '+rows.length+' akun aktif; '+sudah+' sudah membuat password sendiri.</p>'
      +(rq.length?'<div class="aa-req"><b>Permintaan lupa password ('+rq.length+')</b>'+rq.map(row).join('')+'</div>':'')+rows.filter(x=>!x.req_at).map(row).join(''));
  }
  // ---- PIN link salesperson ----
  async function pin(){
    ov('<h3>PIN link salesperson</h3><p class="aa-note">Memuat…</p>');
    let d=null; try{ d=(await SB.rpc('sp_link_pin_list',{p_store:STORE})).data; }catch(e){}
    if(!d||!d.ok||!d.admin){ ov('<h3>PIN link salesperson</h3><p class="aa-note">Gagal memuat (khusus admin).</p>'); return; }
    const S=await names(), rows=d.rows||{}, req=d.req||{}, nm=id=>(S[id]&&S[id].name)||id;
    const ids=Object.keys(S).sort((a,b)=>String(nm(a)).localeCompare(String(nm(b))));
    const rq=Object.keys(req).sort((a,b)=>String(req[a]).localeCompare(String(req[b])));
    const n=ids.filter(id=>rows[id]).length;
    ov('<h3>PIN link salesperson</h3><p class="aa-note">PIN 4 angka dibuat sendiri oleh salesperson. <b>Setujui</b> menghapus PIN lama; salesperson membuat PIN baru saat membuka link. '+n+' dari '+ids.length+' salesperson sudah membuat PIN.</p>'
      +(rq.length?'<div class="aa-req"><b>Permintaan reset PIN ('+rq.length+')</b>'+rq.map(id=>'<div class="aa-row"><div><b>'+esc(nm(id))+'</b><br><small>'+esc(id)+' · diminta '+esc(fdt(req[id]))+'</small></div><div style="display:flex;gap:6px"><button class="aa-b" type="button" data-prej="'+esc(id)+'">Tolak</button><button class="aa-b go" type="button" data-prst="'+esc(id)+'">Setujui</button></div></div>').join('')+'</div>':'<p class="aa-note">Tidak ada permintaan reset PIN.</p>')
      +ids.map(id=>{ const r=rows[id]; return '<div class="aa-row"><div><b>'+esc(nm(id))+'</b><br><small>'+esc(id)+' · '+(r?(r.locked?'<span style="color:#b4271c">Terkunci</span>':'PIN aktif'):'Belum membuat PIN')+'</small></div>'+(r&&!req[id]?'<button class="aa-b" type="button" data-prst="'+esc(id)+'">Reset</button>':'')+'</div>'; }).join(''));
  }

  async function onClick(ev){ const t=ev.target, o=$('aa-ov');
    if(t===o||t.closest('[data-aax]')){ o.hidden=true; return; }
    const two=(b,txt)=>{ if(b.dataset.sure!=='1'){ b.dataset.sure='1'; b.textContent=txt; return true; } return false; };
    let b;
    if((b=t.closest('[data-rst]'))){ if(two(b,'Yakin? Buat password sementara')) return; b.disabled=true; const em=b.dataset.rst; let d=null; try{ d=(await SB.rpc('pw_admin_reset',{p_email:em})).data; }catch(e){}
      if(d&&d.ok){ badges(); return akun('<div class="aa-req aa-ok"><b>Password sementara untuk '+esc(em)+'</b><div style="display:flex;gap:8px;align-items:center;margin-top:6px"><code id="aa-tmp" style="font-size:20px;font-weight:800;letter-spacing:.06em;user-select:all">'+esc(d.temp)+'</code><button class="aa-b" type="button" data-copy>Salin</button></div><small>Tampil sekali saja. Berikan langsung ke pemilik akun. Saat login ia wajib membuat password baru.</small></div>'); }
      b.disabled=false; b.textContent=d&&d.err==='self'?'Tidak bisa akun sendiri':'Gagal, coba lagi'; return; }
    if((b=t.closest('[data-rej]'))){ b.disabled=true; try{ await SB.rpc('pw_admin_reject',{p_email:b.dataset.rej}); }catch(e){} badges(); return akun(); }
    if((b=t.closest('[data-act]'))){ const on=b.dataset.act==='1'; if(!on&&two(b,'Yakin nonaktifkan?')) return; b.disabled=true; let d=null; try{ d=(await SB.rpc('pw_admin_set_active',{p_email:b.dataset.em,p_active:on})).data; }catch(e){}
      if(d&&d.ok) return akun(); b.disabled=false; b.textContent='Gagal, coba lagi'; return; }
    if((b=t.closest('[data-prst]'))){ if(two(b,'Yakin reset?')) return; b.disabled=true; try{ await SB.rpc('sp_link_pin_reset',{p_store:STORE,p_sales_id:b.dataset.prst}); }catch(e){} badges(); return pin(); }
    if((b=t.closest('[data-prej]'))){ b.disabled=true; try{ await SB.rpc('sp_pin_reset_reject',{p_store:STORE,p_sales_id:b.dataset.prej}); }catch(e){} badges(); return pin(); }
    if((b=t.closest('[data-copy]'))){ const c=$('aa-tmp'); try{ await navigator.clipboard.writeText(c.textContent); b.textContent='✓ Tersalin'; }catch(e){ const r=document.createRange(); r.selectNodeContents(c); const s=getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent='Tekan Ctrl+C'; } }
  }

  async function badges(){
    let n1=0,n2=0; try{ const d=(await SB.rpc('pw_admin_list')).data; if(d&&d.ok) n1=(d.rows||[]).filter(x=>x.req_at).length; }catch(e){}
    try{ const d=(await SB.rpc('sp_link_pin_list',{p_store:STORE})).data; if(d&&d.ok) n2=Object.keys(d.req||{}).length; }catch(e){}
    const a=$('aa-akun'), p=$('aa-pin');
    if(a){ a.textContent='Akun & password tim'+(n1?' · '+n1:''); a.classList.toggle('aa-hot',!!n1); }
    if(p){ p.textContent='PIN salesperson'+(n2?' · '+n2:''); p.classList.toggle('aa-hot',!!n2); }
  }

  async function init(){
    const box=$('admin-btns'); if(!box) return;
    const {data:s}=await SB.auth.getSession(); if(!(s&&s.session)) return;
    let d=null; try{ d=(await SB.rpc('pw_admin_list')).data; }catch(e){}
    if(!d||!d.ok) return;   // bukan admin: tidak ada tombol
    box.innerHTML='<button type="button" class="btn sm" id="aa-akun">Akun &amp; password tim</button><button type="button" class="btn sm" id="aa-pin">PIN salesperson</button>';
    box.hidden=false;
    $('aa-akun').addEventListener('click',()=>akun()); $('aa-pin').addEventListener('click',()=>pin());
    badges();
    if(location.hash==='#reset-akun') akun(); else if(location.hash==='#reset-pin') pin();
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
})();
