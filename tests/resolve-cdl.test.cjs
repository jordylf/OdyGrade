const test=require('node:test'),assert=require('node:assert/strict');
const {balance,skin}=require('../resolve/plugin/cdl.js');
const N={exposure:0,contrast:1,temperature:0,tint:0,saturation:1};
test('balance neutral is identity',()=>{
 assert.deepEqual(balance(3,N),{NodeIndex:3,Slope:'1.000000 1.000000 1.000000',Offset:'0 0 0',Power:'1.000000 1.000000 1.000000',Saturation:'1.000000'});
});
test('exposure +1 doubles slope',()=>{
 assert.equal(balance(3,{...N,exposure:1}).Slope,'2.000000 2.000000 2.000000');
});
test('contrast keeps the pivot',()=>{
 const c=balance(3,{...N,contrast:1.4}),k=0.435**(1/1.4-1);
 assert.equal(c.Power,'1.400000 1.400000 1.400000');
 assert.equal(c.Slope,Array(3).fill(k.toFixed(6)).join(' ')); // 6-decimal output of the exact k
 assert.ok(Math.abs((0.435*k)**1.4-0.435)<1e-9);
});
test('skin tone warms',()=>{
 const s=skin(4,1);
 assert.equal(s.Slope,'1.080000 1.000000 0.920000');assert.equal(s.Power,'1 1 1');assert.equal(s.Saturation,'1.250000');
});
