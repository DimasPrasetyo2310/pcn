// Jadwal zona: tanggal yang kosong untuk SEMUA salesperson (toko tutup, mis. 1 Januari) dianggap OFF; kosong sebagian tetap ditolak
const assert=require('assert');const fs=require('fs'),src=fs.readFileSync(__dirname+'/../public/js/dashboard.js','utf8');
const {parseZona}=new Function(src.slice(0,src.indexOf("if(typeof module!=='undefined')")).replace('(function(){','return (function(){')+'return {parseZona};})();')(); // hanya bagian parser, tanpa DOM
const hd=['SALESPERSON ID','NAMA','BRAND','ZONA',...Array.from({length:31},(_,i)=>i+1)];
const row=(id,nm,d1)=>[id,nm,'TOTO','ZONA 2',d1,...Array(30).fill('S')];
const X=rows=>({read:()=>({SheetNames:['JANUARI 2027'],Sheets:{s:rows}}),utils:{sheet_to_json:ws=>ws}});
const fix=rows=>{const x=X(rows);x.read=()=>({SheetNames:['JANUARI 2027'],Sheets:{'JANUARI 2027':rows}});return x};
const ok=parseZona(fix([hd,row('S10005-0000000101','ENJEL',''),row('S10005-0000000102','TAUFIQ','')]),null,'10005');
const ppl=ok.people||ok.rows||ok;
assert.strictEqual(JSON.stringify(ppl).includes('"OFF"'),true,'tanggal 1 kosong semua harus jadi OFF');
assert.throws(()=>parseZona(fix([hd,row('S10005-0000000101','ENJEL',''),row('S10005-0000000102','TAUFIQ','S')]),null,'10005'),/tanggal 1\) kosong/);
console.log('zonalibur ok');
