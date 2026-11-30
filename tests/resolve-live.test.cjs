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
// createGrade sequencing: pinned stays false unless pin, ensureNodes and the first apply all succeed.
function rig({needsConfirm=false,confirmYes=true,ensureFails=false,applyFails=false}={}){
 const log=[];let pinned=true;
 const bridge={pin:async()=>{log.push('pin');return {clipName:'A',itemId:'1',hasTree:!needsConfirm,switches:{nr:null,glow:null,film:null}};},ensureNodes:async c=>{log.push('ensure'+c);if(ensureFails)throw Error('nodes boom');return needsConfirm&&!c?{needsConfirm:true}:{ok:true};}};
 const o={bridge,message:'Replace it? It can be restored.',confirm:async m=>{log.push('confirm');r.asked=m;return confirmYes;},setPinned:v=>{pinned=v;log.push('pinned='+v);},
  flush:async()=>{log.push('flush');},fit:async()=>{log.push('fit');},
  apply:async()=>{log.push('apply');if(applyFails)throw Error('apply boom');}};
 const r={o,log,get pinned(){return pinned;}};return r;
}
const {createGrade}=require('../src/live-apply.js');
test('createGrade unpins and flushes before pinning, pins only after the first apply',async()=>{
 const r=rig();const res=await createGrade(r.o);assert.equal(res.cancelled,false);assert.equal(res.clip.clipName,'A');assert.equal(res.replaced,false);
 assert.deepEqual(r.log,['pinned=false','flush','pin','ensurefalse','fit','apply','pinned=true']);
});
test('createGrade with a node confirm asks once and then adds the nodes',async()=>{
 const r=rig({needsConfirm:true});await createGrade(r.o);
 assert.deepEqual(r.log.slice(2,6),['pin','ensurefalse','confirm','ensuretrue']);assert.equal(r.pinned,true);
});
test('cancelled confirm leaves pinned false and never applies',async()=>{
 const r=rig({needsConfirm:true,confirmYes:false});
 assert.deepEqual(await createGrade(r.o),{cancelled:true});
 assert.equal(r.pinned,false);assert.ok(!r.log.includes('apply')&&!r.log.includes('fit'));
});
test('throwing ensureNodes or apply leaves pinned false',async()=>{
 let r=rig({ensureFails:true});await assert.rejects(createGrade(r.o),/nodes boom/);
 assert.equal(r.pinned,false);assert.ok(!r.log.includes('apply'));
 r=rig({applyFails:true});await assert.rejects(createGrade(r.o),/apply boom/);assert.equal(r.pinned,false);
});
test('createGrade uses the supplied message',async()=>{
 const r=rig({needsConfirm:true});await createGrade(r.o);assert.equal(r.asked,'Replace it? It can be restored.');
});
test('createGrade returns the clip it pinned and whether the tree was replaced',async()=>{
 const r=rig({needsConfirm:true});const res=await createGrade(r.o);
 assert.equal(res.clip.clipName,'A');assert.equal(res.replaced,true);assert.equal(r.log.filter(x=>x==='pin').length,1);
});
