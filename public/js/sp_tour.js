// Tutorial langkah demi langkah ala game: menyorot satu elemen, menampilkan penjelasan, tombol Kembali / Lanjut / Lewati.
// spTour(steps,{key}) — steps: [{el:'selector', t:'judul', d:'penjelasan'}]; langkah yang elemennya tidak ada dilewati.
// key: localStorage penanda "sudah pernah dilihat"; spTour.seen(key) untuk mengecek.
(function(root){
const CSS='.spt-hole{position:fixed;z-index:2147482000;border-radius:10px;box-shadow:0 0 0 3px #f5a800,0 0 0 9999px rgba(10,20,40,.62);transition:all .25s ease;pointer-events:none}'
 +'.spt-block{position:fixed;inset:0;z-index:2147481999}'
 +'.spt-tip{position:fixed;z-index:2147482001;width:min(320px,calc(100vw - 24px));background:#fff;color:#0e1a2b;border-radius:14px;padding:14px 16px 12px;box-shadow:0 18px 40px -12px rgba(0,0,0,.5);border-top:4px solid #f5a800;font:14px/1.45 system-ui,Segoe UI,Arial,sans-serif;transition:top .25s ease,left .25s ease}'
 +'.spt-tip h4{margin:0 0 4px;font-size:15.5px;color:#0f2547}.spt-tip p{margin:0;color:#4a576b}'
 +'.spt-ft{display:flex;align-items:center;gap:8px;margin-top:12px}.spt-ft .n{font-size:12px;color:#7a8699;margin-right:auto}'
 +'.spt-ft button{border:1px solid #c9d2e3;background:#fff;color:#0f2547;border-radius:9px;padding:7px 12px;font:600 13px system-ui,sans-serif;cursor:pointer}'
 +'.spt-ft .go{background:#0f2547;border-color:#0f2547;color:#fff}.spt-ft .skip{border:0;color:#7a8699;padding:7px 4px}'
 +'.spt-dots{display:flex;gap:4px;margin-top:10px}.spt-dots i{height:4px;flex:1;border-radius:2px;background:#e3e8f1}.spt-dots i.on{background:#f5a800}';
const get=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const set=k=>{try{localStorage.setItem(k,'1')}catch(e){}};
function spTour(steps,o){
  o=o||{};
  if(!document.getElementById('spt-css')){const s=document.createElement('style');s.id='spt-css';s.textContent=CSS;document.head.appendChild(s)}
  if(document.querySelector('.spt-tip'))return; // satu panduan saja dalam satu waktu
  const list=steps.filter(s=>document.querySelector(s.el));if(!list.length)return;
  const blk=document.createElement('div');blk.className='spt-block';
  const hole=document.createElement('div');hole.className='spt-hole';
  const tip=document.createElement('div');tip.className='spt-tip';tip.setAttribute('role','dialog');tip.setAttribute('aria-live','polite');
  document.body.append(blk,hole,tip);
  let i=0,tgt=null;
  const place=()=>{
    if(!tgt||!tgt.isConnected)return;
    const r=tgt.getBoundingClientRect(),p=6,W=innerWidth,H=innerHeight;
    Object.assign(hole.style,{left:(r.left-p)+'px',top:(r.top-p)+'px',width:(r.width+p*2)+'px',height:(r.height+p*2)+'px'});
    const th=tip.offsetHeight,tw=tip.offsetWidth;
    let top=r.bottom+p+10; if(top+th>H-8) top=Math.max(8,r.top-p-10-th);
    const left=Math.min(Math.max(8,r.left+r.width/2-tw/2),W-tw-8);
    tip.style.top=top+'px';tip.style.left=left+'px';
  };
  const end=()=>{set(o.key||'spt');blk.remove();hole.remove();tip.remove();window.removeEventListener("resize",place);window.removeEventListener("scroll",place,true);document.removeEventListener('keydown',key,true)};
  const key=e=>{if(e.key==='Escape'){e.stopImmediatePropagation();e.preventDefault();end()}else if(e.key==='ArrowRight'||e.key==='Enter'){e.preventDefault();go(1)}else if(e.key==='ArrowLeft'){e.preventDefault();go(-1)}};
  const go=d=>{i+=d;if(i>=list.length)return end();if(i<0)i=0;show()};
  const show=()=>{
    const s=list[i];tgt=document.querySelector(s.el);
    if(!tgt){list.splice(i,1);if(i>=list.length)return end();return show()}
    tgt.scrollIntoView({block:'center',inline:'nearest'});
    tip.innerHTML='<h4></h4><p></p><div class="spt-dots">'+list.map((_,k)=>'<i'+(k<=i?' class="on"':'')+'></i>').join('')+'</div>'
      +'<div class="spt-ft"><span class="n">'+(i+1)+' / '+list.length+'</span><button type="button" class="skip">Lewati</button>'
      +(i?'<button type="button" class="bk">Kembali</button>':'')+'<button type="button" class="go">'+(i===list.length-1?'Selesai ✓':'Lanjut →')+'</button></div>';
    tip.querySelector('h4').textContent=s.t;tip.querySelector('p').textContent=s.d;
    tip.querySelector('.skip').onclick=end;tip.querySelector('.go').onclick=()=>go(1);
    const bk=tip.querySelector('.bk');if(bk)bk.onclick=()=>go(-1);
    requestAnimationFrame(place);tip.querySelector('.go').focus({preventScroll:true});
  };
  window.addEventListener("resize",place);window.addEventListener("scroll",place,true);document.addEventListener('keydown',key,true);
  blk.onclick=()=>go(1);
  show();
}
spTour.seen=k=>get(k)==='1';
root.spTour=spTour;
})(window);
