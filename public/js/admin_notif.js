/* Notifikasi mengambang (khusus admin): permintaan reset PIN link salesperson dan lupa password akun tim.
   Dicek tiap 60 detik memakai sesi login yang sama (tanpa membuat klien Supabase baru). */
(function(){
  const C=window.APP_CONFIG||{}; if(!C.SUPABASE_URL||!C.SUPABASE_PUBLISHABLE_KEY) return;
  const STORE='10005';
  const ref=(String(C.SUPABASE_URL).match(/^https:\/\/([^.]+)\./)||[])[1]||'';
  const tok=()=>{ try{ const s=JSON.parse(localStorage.getItem('sb-'+ref+'-auth-token')||'null'); return s&&(s.access_token||(s.currentSession&&s.currentSession.access_token))||''; }catch(e){ return ''; } };
  async function rpc(fn,args){ const t=tok(); if(!t) return null;
    const r=await fetch(C.SUPABASE_URL+'/rest/v1/rpc/'+fn,{method:'POST',headers:{'apikey':C.SUPABASE_PUBLISHABLE_KEY,'Authorization':'Bearer '+t,'Content-Type':'application/json'},body:JSON.stringify(args||{})});
    if(!r.ok) return null; return r.json(); }
  const css=`
.anotif{position:fixed;top:calc(16px + env(safe-area-inset-top,0px));right:max(16px,env(safe-area-inset-right,0px));z-index:90;width:min(340px,calc(100vw - 32px));background:#b4271c;color:#fff;border-radius:14px;box-shadow:0 14px 34px -10px rgba(120,20,10,.6);font:14px/1.4 var(--font-ui,system-ui,sans-serif);overflow:hidden;animation:anIn .25s ease}
.anotif[hidden]{display:none}
@keyframes anIn{from{transform:translateY(-10px);opacity:0}to{transform:none;opacity:1}}
.anotif .an-hd{display:flex;align-items:center;gap:10px;padding:12px 12px 8px 14px}
.anotif .an-dot{width:10px;height:10px;border-radius:50%;background:#fff;flex:none;animation:anP 1.4s infinite}
@keyframes anP{0%{box-shadow:0 0 0 0 rgba(255,255,255,.7)}70%{box-shadow:0 0 0 9px rgba(255,255,255,0)}100%{box-shadow:0 0 0 0 rgba(255,255,255,0)}}
.anotif .an-t{font-weight:700;flex:1}
.anotif .an-x{border:0;background:rgba(255,255,255,.16);color:#fff;width:30px;height:30px;border-radius:8px;cursor:pointer;font-size:16px;line-height:1}
.anotif .an-x:hover{background:rgba(255,255,255,.28)}
.anotif .an-r{display:flex;align-items:center;gap:10px;padding:8px 14px;border-top:1px solid rgba(255,255,255,.18)}
.anotif .an-r span{flex:1}
.anotif .an-r b{font-size:17px;margin-right:4px}
.anotif .an-go{border:0;background:#fff;color:#b4271c;font:inherit;font-weight:700;font-size:13px;border-radius:9px;padding:7px 12px;min-height:34px;cursor:pointer;white-space:nowrap}
@media (max-width:600px){.anotif{top:auto;bottom:calc(72px + env(safe-area-inset-bottom,0px));right:16px;left:16px;width:auto}}
@media print{.anotif{display:none!important}}`;
  let box=null, last={pin:0,pw:0};
  const DKEY='anotif_dismiss';
  const dismissed=()=>{ try{ return sessionStorage.getItem(DKEY)||''; }catch(e){ return ''; } };
  function open(kind){
    const ids=kind==='pin'?['pin-sl','aa-pin']:['pw-adm','aa-akun'];
    for(const id of ids){ const b=document.getElementById(id); if(b&&!b.closest('[hidden]')){ b.click(); return; } }
    location.href='dashboard.html#'+(kind==='pin'?'reset-pin':'reset-akun');
  }
  function render(){
    const n=last.pin+last.pw, key=last.pin+'|'+last.pw;
    if(!n||dismissed()===key){ if(box) box.hidden=true; return; }
    if(!box){ const st=document.createElement('style'); st.textContent=css; document.head.appendChild(st);
      box=document.createElement('div'); box.className='anotif'; box.setAttribute('role','status'); box.setAttribute('aria-live','polite'); document.body.appendChild(box);
      box.addEventListener('click',e=>{ const g=e.target.closest('[data-an]'); if(g){ open(g.dataset.an); return; }
        if(e.target.closest('.an-x')){ try{ sessionStorage.setItem(DKEY,last.pin+'|'+last.pw); }catch(x){} box.hidden=true; } }); }
    box.innerHTML='<div class="an-hd"><span class="an-dot" aria-hidden="true"></span><span class="an-t">Permintaan menunggu persetujuan</span><button type="button" class="an-x" aria-label="Tutup notifikasi">\u00d7</button></div>'+
      (last.pin?'<div class="an-r"><span><b>'+last.pin+'</b>reset PIN link salesperson</span><button type="button" class="an-go" data-an="pin">Lihat</button></div>':'')+
      (last.pw?'<div class="an-r"><span><b>'+last.pw+'</b>lupa password akun tim</span><button type="button" class="an-go" data-an="pw">Lihat</button></div>':'');
    box.hidden=false;
  }
  function badges(){ // samakan angka di tombol admin yang ada di halaman
    const set=(id,base,n,sfx)=>{ const b=document.getElementById(id); if(!b) return; b.textContent=base+(n?' \u00b7 '+n+sfx:''); b.style.background=n?'#fdeae8':''; b.style.borderColor=n?'#ee9d96':''; b.style.color=n?'#b4271c':''; };
    set('pin-sl','PIN link salesperson',last.pin,' minta reset'); set('pw-adm','Akun & password tim',last.pw,' lupa password');
    set('aa-pin','PIN salesperson',last.pin,''); set('aa-akun','Akun & password tim',last.pw,'');
  }
  let isAdmin=null, busy=false;
  async function check(){
    if(busy||document.hidden) return; busy=true;
    try{
      const a=await rpc('pw_admin_list'); if(!a||!a.ok){ if(a) isAdmin=false; return; } isAdmin=true;
      const p=await rpc('sp_link_pin_list',{p_store:STORE});
      const pw=(a.rows||[]).filter(x=>x.req_at&&!x.me).length, pin=(p&&p.ok)?Object.keys(p.req||{}).length:0;
      const ch=pw!==last.pw||pin!==last.pin; last={pin,pw}; if(ch) badges(); render();
    }catch(e){} finally{ busy=false; }
  }
  setTimeout(check,4000);
  setInterval(()=>{ if(isAdmin!==false) check(); },60000);
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden&&isAdmin!==false) check(); });
})();
