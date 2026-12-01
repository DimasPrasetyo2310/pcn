// Hemat egress Supabase: cek penanda kecil (uploaded_at) dulu, unduh isi hanya bila berubah.

// Antre panggilan supaya dua penyegaran yang bersamaan tidak mengunduh dua kali.
function antre(fn){ let ekor=Promise.resolve(); return ()=>{ const p=ekor.then(fn,fn); ekor=p.catch(()=>{}); return p; }; }

// Banyak baris per tanggal (dashboard_days). stamps() -> [{sale_date,uploaded_at}], docs(tanggal[]) -> [{sale_date,uploaded_at,doc}]
function daysSync(stamps, docs){
  const cache=new Map();
  return antre(async()=>{
    const s=await stamps(); if(s.error) return {error:s.error};
    const list=s.data||[];
    const need=list.filter(r=>{ const c=cache.get(r.sale_date); return !c||c.u!==r.uploaded_at; }).map(r=>r.sale_date);
    if(need.length){
      const d=await docs(need); if(d.error) return {error:d.error};
      (d.data||[]).forEach(r=>cache.set(r.sale_date,{u:r.uploaded_at,doc:r.doc}));
    }
    const ada=new Set(list.map(r=>r.sale_date)), days={};
    for(const k of [...cache.keys()]) if(!ada.has(k)) cache.delete(k);
    list.forEach(r=>{ const c=cache.get(r.sale_date); if(c&&c.doc) days[r.sale_date]=c.doc; });
    return {days};
  });
}

// Satu dokumen (dashboard_schedule). stamp() -> {uploaded_at}|null, full() -> {uploaded_at,doc}|null
function docSync(stamp, full){
  let c=null;
  return antre(async()=>{
    const s=await stamp(); if(s.error) return {error:s.error};
    if(!s.data){ c=null; return {doc:null}; }
    if(!c||c.u!==s.data.uploaded_at){
      const f=await full(); if(f.error) return {error:f.error};
      c=f.data?{u:f.data.uploaded_at,doc:f.data.doc}:null;
    }
    return {doc:(c&&c.doc)||null};
  });
}

// Jadwal yang dipakai bersama bagian lain di satu halaman. Hasil berbentuk sama dengan select('doc')...maybeSingle().
const jadwalCache=new Map();
async function jadwal(SB, store){
  if(!jadwalCache.has(store)){
    const q=cols=>SB.from('dashboard_schedule').select(cols).eq('store_code',store).maybeSingle();
    jadwalCache.set(store,docSync(()=>q('uploaded_at'), ()=>q('uploaded_at,doc')));
  }
  const r=await jadwalCache.get(store)();
  return r.error?{data:null,error:r.error}:{data:r.doc?{doc:r.doc}:null,error:null};
}

// Paket besar (store_ytd_pack) disimpan di browser. stamp() -> string|null, full() -> string|null
async function packRead(key, stamp, full, store){
  const s=await stamp(); if(!s) return null;
  try{ const c=await store.get(key); if(c&&c.s===s) return c.v; }catch(e){}
  const v=await full();
  if(v!=null){ try{ await store.set(key,{s,v}); }catch(e){} }
  return v;
}

// Simpanan IndexedDB; koneksi ditutup tiap operasi agar bisa dihapus saat keluar.
const idbStore=(()=>{
  const run=(mode,op)=>new Promise((ok,ko)=>{
    const o=indexedDB.open('pcn-ytd',1);
    o.onupgradeneeded=()=>o.result.createObjectStore('pack');
    o.onerror=()=>ko(o.error);
    o.onsuccess=()=>{
      const db=o.result;
      try{
        const t=db.transaction('pack',mode), r=op(t.objectStore('pack'));
        t.oncomplete=()=>{ db.close(); ok(r.result); };
        t.onerror=t.onabort=()=>{ db.close(); ko(t.error); };
      }catch(e){ db.close(); ko(e); }
    };
  });
  return { get:k=>run('readonly',s=>s.get(k)), set:(k,v)=>run('readwrite',s=>s.put(v,k)) };
})();

if(typeof module!=='undefined') module.exports={daysSync,docSync,packRead,idbStore,jadwal};
