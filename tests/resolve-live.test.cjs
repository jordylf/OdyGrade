'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createScheduler}=require('../src/live-apply.js');
// Fake clock: timers fire only when advance() passes their due time.
function clock(){
 let now=0,id=0,list=[];
 return {setTimeout:(f,d)=>{list.push({id:++id,at:now+d,f});return id;},clearTimeout:i=>{list=list.filter(t=>t.id!==i);},
  advance(ms){const end=now+ms;for(;;){list.sort((a,b)=>a.at-b.at);const t=list[0];if(!t||t.at>end)break;list.shift();now=t.at;t.f();}now=end;}};
}
test('live apply coalesces bursts',async()=>{
 const c=clock();let running=0,maxRun=0;const seen=[];
 const s=createScheduler(async p=>{seen.push(p);running++;maxRun=Math.max(maxRun,running);
  await new Promise(r=>setTimeout(r,30));running--;},300,c);
 for(let i=0;i<10;i++){s.schedule(i);c.advance(10);}
 c.advance(1000);await s.flush();c.advance(1000);await s.flush();
 assert.ok(seen.length<=2,'calls '+seen.length);assert.equal(seen[seen.length-1],9);assert.equal(maxRun,1);
});
test('a request made while one is in flight runs after it, latest payload wins',async()=>{
 const c=clock();const seen=[];let release;
 const s=createScheduler(p=>{seen.push(p);return new Promise(r=>{release=r;});},300,c);
 s.schedule('a');c.advance(300);assert.deepEqual(seen,['a']);
 s.schedule('b');s.schedule('c');c.advance(300);assert.deepEqual(seen,['a']);  // still in flight
 release();await new Promise(r=>setImmediate(r));
 c.advance(300);assert.deepEqual(seen,['a','c']);release();await s.flush();
});
test('a failing apply rejects flush but the scheduler keeps working',async()=>{
 const c=clock();let n=0;
 const s=createScheduler(async()=>{if(++n===1)throw Error('boom');},300,c);
 s.schedule(1);c.advance(300);await assert.rejects(s.flush(),/boom/);
 s.schedule(2);c.advance(300);await s.flush();assert.equal(n,2);
});
