// Simulasi budget: bagi sisa target ke hari ke depan. Hari bernominal manual (m) dikunci; sisanya dibagi sesuai bobot (w).
function simAlloc(sisa,days){
  let lock=0,ws=0;
  days.forEach(x=>{if(x.m!=null)lock+=x.m;else ws+=x.w});
  const bagi=sisa-lock;
  return {bagi,plan:days.map(x=>x.m!=null?x.m:ws?Math.max(0,bagi)*x.w/ws:0)};
}
if(typeof module!=='undefined')module.exports={simAlloc};
