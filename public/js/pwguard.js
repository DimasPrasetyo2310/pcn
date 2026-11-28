// Penjaga: akun yang wajib ganti password diarahkan ke halaman login untuk membuat password baru.
(function(){
  try{
    const C=window.APP_CONFIG||{}; if(!window.supabase||!C.SUPABASE_URL) return;
    const sb=window.supabase.createClient(C.SUPABASE_URL,C.SUPABASE_PUBLISHABLE_KEY);
    sb.auth.getSession().then(async ({data})=>{
      if(!(data&&data.session)) return;
      try{ const r=await sb.rpc('pw_must_change'); if(!r.error&&r.data===true){ const pg=(location.pathname.split('/').pop()||'dashboard.html'); location.replace('login.html?next='+encodeURIComponent(pg)); } }catch(e){}
    });
  }catch(e){}
})();
