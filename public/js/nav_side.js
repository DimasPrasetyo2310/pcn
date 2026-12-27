/* Navigasi samping (sidebar): pindah dashboard, lompat ke bagian, menu admin. Di HP jadi laci (tombol Menu). */
(function(){
  const PAGES=[
    ['index.html','Beranda','<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'],
    ['dashboard.html','Pencapaian Salesperson','<circle cx="9" cy="8" r="4"/><path d="M2 21v-1a6 6 0 0 1 12 0v1M16 4a4 4 0 0 1 0 8M22 21v-1a6 6 0 0 0-4-5.6"/>'],
    ['monitoring.html','Monitoring Sales Bulanan','<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>'],
    ['ytd.html','Monitoring YTD','<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/>']
  ];
  const ADMIN=[['mpb-adm','Daftar MPP & budget','<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'],
    ['promo-adm','Materi promo','<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15 9a3 3 0 0 1 0 6M18 6a7 7 0 0 1 0 12"/>'],
    ['pw-adm','Akun & password tim','<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.8-9.8M17 6l3 3M14 9l2 2"/>'],
    ['pin-sl','PIN link salesperson','<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'],
    ['pin-adm','Atur PIN tim','<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M12 15v2"/>'],
    ['aa-akun','Akun & password tim','<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.8-9.8M17 6l3 3M14 9l2 2"/>'],
    ['aa-pin','PIN link salesperson','<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'],
    ['dap-btn','Approval dokumen','<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 14l2 2 4-4"/>'],
    ['pin-chg','Ganti PIN saya','<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>']];
  const SHORT={'Peringkat penjualan':'Peringkat','Penjualan Mitra10 Proteksi':'Mitra10 Proteksi','Summary pencapaian per MPP':'Summary MPP','Summary MTD salesperson':'Summary MTD',
    'Tampilan salesperson (validasi)':'Validasi TL / MOD','Task Order Movement harian':'Order Movement','Detail per salesperson':'Detail salesperson','Salesperson di bawah 60% (MTD)':'Di bawah 60%','Target vs actual · MITRA10 Percetakan Negara':'Target vs actual','Pencapaian per Source Type Name':'Per Source Type','Pencapaian per Master Type Brand':'Per Master Brand','Daily Report Closing Region 1':'Closing Region 1'};
  // Halaman Salesperson terpisah (salesperson-app/) menautkan Monitoring & YTD ke folder induk
  const BASE=(window.APP_CONFIG||{}).LEGACY_BASE||'';
  if(BASE) PAGES.forEach(p=>{ if(p[0]==='monitoring.html'||p[0]==='ytd.html') p[0]=BASE+p[0]; });
  const cur=(location.pathname.split('/').pop()||'index.html');
  const W=262;
  const css=`
.sidenav{position:fixed;top:0;left:0;bottom:0;width:${W}px;z-index:55;display:flex;flex-direction:column;background:var(--navy,#0f2547);color:#dce6f6;font-family:var(--font-ui,system-ui);overflow-y:auto;scrollbar-width:thin}
.sidenav .sn-hd{padding:20px 18px 18px;position:relative}
.sidenav .sn-hd::after{content:"";position:absolute;left:0;right:0;bottom:0;height:6px;background:repeating-linear-gradient(135deg,var(--amber,#f5a800) 0 10px,var(--navy,#0f2547) 10px 20px)}
.sidenav .sn-t{font-family:var(--font-display,inherit);font-weight:700;font-size:17px;color:#fff;line-height:1.2}
.sidenav .sn-s{font-size:12px;color:#a9b9d3;margin-top:2px}
.sidenav .sn-g{padding:14px 12px 4px}
.sidenav .sn-l{font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;color:#8ea2c4;font-weight:700;padding:0 10px 8px}
.sidenav a,.sidenav button.sn-a{display:flex;align-items:center;gap:11px;width:100%;box-sizing:border-box;padding:9px 10px;border-radius:10px;border:0;background:none;color:#dce6f6;font:inherit;font-size:13.5px;font-weight:500;text-decoration:none;text-align:left;cursor:pointer;min-height:40px}
.sidenav a svg,.sidenav button.sn-a svg{width:17px;height:17px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;opacity:.9}
.sidenav a:hover,.sidenav button.sn-a:hover{background:rgba(255,255,255,.08);color:#fff}
.sidenav a[aria-current=page]{background:#fff;color:var(--navy,#0f2547);font-weight:700;box-shadow:inset 4px 0 0 var(--amber,#f5a800)}
.sidenav .sn-sec a{min-height:34px;padding:7px 10px 7px 38px;font-size:13px;color:#b9c8e0;position:relative}
.sidenav .sn-sec a::before{content:"";position:absolute;left:18px;top:50%;width:6px;height:6px;margin-top:-3px;border-radius:50%;background:#5d769f}
.sidenav .sn-sec a.on{color:#fff;background:rgba(245,168,0,.14)}
.sidenav .sn-sec a.on::before{background:var(--amber,#f5a800);box-shadow:0 0 0 3px rgba(245,168,0,.25)}
.sidenav .sn-b{margin-left:auto;font-size:11px;font-weight:700;background:var(--amber,#f5a800);color:#2a1d00;border-radius:999px;padding:1px 8px}
.sidenav [hidden]{display:none!important}
.sidenav .sn-ft{margin-top:auto;padding:14px 12px 18px;border-top:1px solid rgba(255,255,255,.1)}
.sidenav .sn-me{display:flex;align-items:center;gap:10px;padding:6px 10px 10px}
.sidenav .sn-av{width:34px;height:34px;border-radius:50%;background:var(--amber,#f5a800);color:#2a1d00;display:grid;place-items:center;font-weight:700;flex:none}
.sidenav .sn-me b{display:block;color:#fff;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:170px}
.sidenav .sn-me small{color:#a9b9d3;font-size:11.5px}
body.has-sidenav{padding-left:calc(${W}px + 24px)!important}
.sn-top{display:none}
.sn-ov{position:fixed;inset:0;background:rgba(10,20,40,.45);z-index:59}
.totop{position:fixed;left:calc(${W}px + 16px);bottom:calc(18px + env(safe-area-inset-bottom,0px));z-index:45;display:inline-flex;align-items:center;gap:6px;padding:10px 14px;border:0;border-radius:999px;background:var(--navy,#0f2547);color:#fff;font:inherit;font-weight:600;font-size:13px;cursor:pointer;box-shadow:0 6px 18px -6px rgba(15,37,71,.6)}
.totop[hidden],.sn-ov[hidden]{display:none}
[data-navsec]{scroll-margin-top:16px}

.sidenav .sn-hd{display:flex;align-items:flex-start;gap:8px}
.sidenav .sn-x{margin-left:auto;flex:none;width:30px;height:30px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:#dce6f6;cursor:pointer;display:grid;place-items:center;font-size:15px;line-height:1}
.sidenav .sn-x:hover{background:rgba(255,255,255,.15)}
body.sn-mini .sidenav{width:68px}
body.sn-mini.has-sidenav{padding-left:calc(68px + 24px)!important}
body.sn-mini .totop{left:84px}
body.sn-mini .sidenav .t,body.sn-mini .sidenav .sn-l,body.sn-mini .sidenav .sn-sec,body.sn-mini .sidenav .sn-tt,body.sn-mini .sidenav .sn-me span:last-child,body.sn-mini .sidenav .sn-b{display:none}
body.sn-mini .sidenav .sn-hd{flex-direction:column;align-items:center;padding:16px 8px 18px}
body.sn-mini .sidenav .sn-x{margin:0}
body.sn-mini .sidenav .sn-g{padding:10px 8px 2px}
body.sn-mini .sidenav a,body.sn-mini .sidenav button.sn-a{justify-content:center;padding:10px 0}
body.sn-mini .sidenav .sn-me{justify-content:center;padding:6px 0 10px}
@media (min-width:901px){body.has-sidenav #admin-btns{display:none!important}body.has-sidenav header .who a[href$=".html"],body.has-sidenav header #logout{display:none!important}body.has-sidenav #psdock .psbtn,body.has-sidenav #psdock .psdl{display:none!important}}

.sn-hb{display:none}
.sn-fab{display:none}
@media (max-width:900px){
  .sidenav,.sn-ov,.sn-hb,.sn-fab,.totop{display:none!important}
  body.has-sidenav,body.sn-mini.has-sidenav{padding-left:max(16px,env(safe-area-inset-left,0px))!important}
}
@media print{.sidenav,.sn-top,.sn-ov,.totop{display:none!important}body.has-sidenav{padding-left:0!important}}`;
  const ic=p=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+p+'</svg>';
  function build(){
    const wrap=document.querySelector('.wrap'); if(!wrap||document.querySelector('.sidenav')) return;
    const st=document.createElement('style'); st.textContent=css; document.head.appendChild(st);
    const nav=document.createElement('nav'); nav.className='sidenav'; nav.id='sidenav'; nav.setAttribute('aria-label','Menu dashboard');
    let h='<div class="sn-hd"><div class="sn-tt"><div class="sn-t">MITRA10</div><div class="sn-s">Percetakan Negara · 10005</div></div><button type="button" class="sn-x" id="sn-x" aria-label="Ciutkan menu" title="Ciutkan / lebarkan menu">«</button></div>';
    h+='<div class="sn-g"><div class="sn-l">Dashboard</div>'+PAGES.map(p=>'<a href="'+p[0]+'"'+(p[0]===cur?' aria-current="page"':'')+' title="'+p[1]+'">'+ic(p[2])+'<span class="t">'+p[1]+'</span></a>').join('')+'</div>';
    // bagian halaman ini
    const secs=[]; let n=0;
    const kp=wrap.querySelector('.kpis'); if(kp){ if(!kp.id) kp.id='sec-ringkasan'; kp.dataset.navsec=kp.id; secs.push({s:kp,t:'Ringkasan'}); }
    wrap.querySelectorAll('h2').forEach(x=>{ if(x.closest('.pop,[role=dialog],.ov')) return; const s=x.closest('section,.card'); const t=(x.textContent||'').trim(); if(!s||!t||secs.some(y=>y.s===s)) return; if(!s.id) s.id='sec'+(++n); s.dataset.navsec=s.id; secs.push({s,t:SHORT[t]||t}); });
    if(secs.length>2) h+='<div class="sn-g sn-sec"><div class="sn-l">Di halaman ini</div><div id="sn-secs"></div></div>';
    h+='<div class="sn-g" id="sn-adm" hidden></div>';

    const TOOLS=[['ps','Print Screen tabel detail','<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3"/>'],['ps-dl','Unduh PNG tabel detail','<path d="M12 4v11M7 10l5 5 5-5"/><path d="M4 20h16"/>'],['open-mtd-ppt','Mode presentasi','<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'],['open-ppt','Mode presentasi','<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>']].filter(a=>document.getElementById(a[0]));
    if(TOOLS.length) h+='<div class="sn-g"><div class="sn-l">Alat</div>'+TOOLS.map(a=>'<button type="button" class="sn-a" data-btn="'+a[0]+'" title="'+a[1]+'">'+ic(a[2])+'<span class="t">'+a[1]+'</span></button>').join('')+'</div>';

    h+='<div class="sn-ft" id="sn-ft"></div>';
    nav.innerHTML=h; document.body.appendChild(nav); document.body.classList.add('has-sidenav');
    const esc=t=>String(t||'').replace(/[<&>"]/g,c=>({'<':'&lt;','&':'&amp;','>':'&gt;','"':'&quot;'}[c]));
    let lastDyn='';
    const dynFill=()=>{
      const adm=ADMIN.filter(a=>{ const b=document.getElementById(a[0]); return b&&!b.hidden&&!(b.closest('[hidden]')&&!b.closest('#admin-btns')); });
      const seen={}; const items=adm.filter(a=>{ if(seen[a[1]]) return false; seen[a[1]]=1; return true; }).map(a=>{ const b=document.getElementById(a[0]); const m=(b.textContent||'').match(/\((\d+)\)|·\s*(\d+)|(\d+)\s*$/); const cnt=m?(m[1]||m[2]||m[3]):''; return [a[0],a[1],a[2],cnt&&cnt!=='0'?cnt:'']; });
      const nm=(document.getElementById('who-name')||{}).textContent||'', rl=(document.getElementById('who-role')||{}).textContent||'';
      const key=JSON.stringify([items,nm,rl]); if(key===lastDyn) return; lastDyn=key;
      const g=nav.querySelector('#sn-adm'); g.hidden=!items.length;
      g.innerHTML=items.length?'<div class="sn-l">Admin</div>'+items.map(a=>'<button type="button" class="sn-a" data-btn="'+a[0]+'" title="'+esc(a[1])+'">'+ic(a[2])+'<span class="t">'+esc(a[1])+'</span>'+(a[3]?'<span class="sn-b">'+a[3]+'</span>':'')+'</button>').join(''):'';
      nav.querySelector('#sn-ft').innerHTML='<div class="sn-me"><span class="sn-av">'+esc((nm.trim()[0]||'?').toUpperCase())+'</span><span style="min-width:0"><b>'+esc(nm)+'</b><small>'+esc(rl)+'</small></span></div><button type="button" class="sn-a" data-btn="logout" title="Keluar">'+ic('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>')+'<span class="t">Keluar</span></button>';
    };
    dynFill(); setInterval(dynFill,1500);

    const ov=document.createElement('div'); ov.className='sn-ov'; ov.hidden=true; document.body.appendChild(ov);
    const close=()=>{ nav.classList.remove('open'); ov.hidden=true; }; ov.addEventListener('click',close);
    nav.addEventListener('click',e=>{ const b=e.target.closest('[data-btn]'); if(b){ const t=document.getElementById(b.dataset.btn); if(t) t.click(); close(); } });
    const open=()=>{ nav.classList.add('open'); ov.hidden=false; };
    const burger='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>Menu';
    const hd=wrap.querySelector('header');
    if(hd){ const hb=document.createElement('button'); hb.type='button'; hb.className='sn-hb'; hb.setAttribute('aria-controls','sidenav'); hb.innerHTML=burger; hb.addEventListener('click',open); hd.appendChild(hb); }
    const fab=document.createElement('button'); fab.type='button'; fab.className='sn-fab'; fab.hidden=true; fab.setAttribute('aria-controls','sidenav'); fab.innerHTML=burger; fab.addEventListener('click',open); document.body.appendChild(fab);
    addEventListener('scroll',()=>{ const b=hd?hd.getBoundingClientRect().bottom:0; fab.hidden=b>0; },{passive:true});
    const setMini=v=>{ document.body.classList.toggle('sn-mini',v); const x=document.getElementById('sn-x'); if(x){ x.textContent=v?'»':'«'; x.setAttribute('aria-label',v?'Lebarkan menu':'Ciutkan menu'); } try{localStorage.setItem('sn_mini',v?'1':'0')}catch(e){} };
    let mini=false; try{ mini=localStorage.getItem('sn_mini')==='1'; }catch(e){} setMini(mini);
    nav.querySelector('#sn-x').addEventListener('click',()=>setMini(!document.body.classList.contains('sn-mini')));
    if(secs.length>2){ const box=nav.querySelector('#sn-secs');
      secs.forEach(x=>{ const a=document.createElement('a'); a.href='#'+x.s.id; a.textContent=x.t; a.addEventListener('click',e=>{ e.preventDefault(); close(); x.s.scrollIntoView({behavior:'smooth',block:'start'}); }); box.appendChild(a); x.a=a; });
      const upd=()=>{ secs.forEach(x=>{ x.a.hidden=!!x.s.closest('[hidden]'); }); let on=null; secs.forEach(x=>{ if(!x.a.hidden&&x.s.getBoundingClientRect().top<140) on=x; }); secs.forEach(x=>x.a.classList.toggle('on',x===on)); };
      addEventListener('scroll',()=>requestAnimationFrame(upd),{passive:true}); setInterval(upd,1500); upd(); }
    const tt=document.createElement('button'); tt.type='button'; tt.className='totop'; tt.hidden=true; tt.textContent='↑ Ke atas'; tt.addEventListener('click',()=>scrollTo({top:0,behavior:'smooth'})); document.body.appendChild(tt);
    addEventListener('scroll',()=>{ tt.hidden=window.scrollY<600; },{passive:true});
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',build); else build();
})();
