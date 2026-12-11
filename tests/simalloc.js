const assert=require('assert');const {simAlloc}=require('../public/js/simbudget.js');
let r=simAlloc(100,[{w:1,m:null},{w:1,m:null},{w:2,m:null}]);
assert.deepStrictEqual(r.plan,[25,25,50]);
r=simAlloc(100,[{w:1,m:40},{w:1,m:null},{w:2,m:null}]);
assert.deepStrictEqual(r.plan,[40,20,40]);assert.strictEqual(r.bagi,60);
r=simAlloc(100,[{w:1,m:150},{w:1,m:null}]);
assert.deepStrictEqual(r.plan,[150,0]);assert.strictEqual(r.bagi,-50);
console.log('simAlloc ok');
