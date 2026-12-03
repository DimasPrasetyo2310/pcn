/* Akses halaman YTD: hanya admin, Store Manager, dan Asst Manager (tabel sp_appr_managers).
   Tautan YTD tersembunyi sampai akun terbukti berhak (body.ytd-ok). Ini penyaring tampilan untuk hemat egress,
   bukan pengaman data: hak baca database tidak berubah. */
(function(){
  const st=document.createElement('style'); st.textContent='body:not(.ytd-ok) a[href$="ytd.html"]{display:none!important}'; document.head.appendChild(st);
  window.ytdAkses=async function(SB){
    let ok=false;
    try{
      const {data:{session}}=await SB.auth.getSession();
      if(session){
        const {data:r}=await SB.from('user_roles').select('role').eq('user_id',session.user.id).maybeSingle();
        if(r&&r.role==='admin') ok=true;
        else if(r){
          const {data}=await SB.from('sp_appr_managers').select('email,jabatan');
          const email=String(session.user.email||'').toLowerCase();
          ok=(data||[]).some(m=>String(m.email).toLowerCase()===email);
        }
      }
    }catch(e){}
    document.body.classList.toggle('ytd-ok',ok);
    return ok;
  };
  // Beranda tidak punya skrip halaman sendiri: periksa sesi di sini
  const C=window.APP_CONFIG||{};
  if(document.querySelector('nav.menu')&&window.supabase&&C.SUPABASE_URL&&C.SUPABASE_PUBLISHABLE_KEY&&!/YOUR-/.test(C.SUPABASE_URL))
    window.ytdAkses(window.supabase.createClient(C.SUPABASE_URL,C.SUPABASE_PUBLISHABLE_KEY));
})();
