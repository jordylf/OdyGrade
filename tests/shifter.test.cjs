'use strict';
// Shifter: 8 colour bands, each with a hue rotation (rad) and a saturation change.
const {test}=require('node:test'),assert=require('node:assert/strict');
const E=require('../src/engine.js');
const zeros=()=>Array.from({length:8},()=>[0,0]);
const withBand=(i,h,s)=>{const z=zeros();z[i]=[h,s];return {shifter:z};};
const hueOf=l=>Math.atan2(l[2],l[1]);
const wrap=d=>d-2*Math.PI*Math.round(d/(2*Math.PI));
test('shifter defaults are neutral',()=>{
 const a=E.createTransform(null,{}),b=E.createTransform(null,{shifter:zeros()});
 let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 for(let i=0;i<200;i++){const p=[rnd(),rnd(),rnd()],x=a(p),y=b(p);
  for(let k=0;k<3;k++)assert.ok(Math.abs(x[k]-y[k])<1e-12);}
 assert.deepEqual(E.DEFAULTS.shifter,zeros());
 assert.equal(E.SHIFTER_COLORS.join(),'red,orange,yellow,green,cyan,blue,purple,magenta');
});
test('shifter does not share its default array between calls',()=>{
 const s=E.settings({});s.shifter[0][0]=0.4;
 assert.deepEqual(E.DEFAULTS.shifter,zeros());assert.deepEqual(E.settings({}).shifter,zeros());
});
test('shifter rotates only its band',()=>{
 const t=E.createTransform(null,withBand(5,0.3,0)),n=E.createTransform(null,{});
 const dh=p=>Math.abs(wrap(hueOf(E.toLab(t(p)))-hueOf(E.toLab(n(p)))));
 assert.ok(dh([0.1,0.2,0.9])>0.2);
 assert.ok(dh([0.9,0.2,0.1])<0.01);
});
test('shifter sat -1 greys the band',()=>{
 const o=E.toLab(E.createTransform(null,withBand(3,0,-1))([0.1,0.8,0.1]));
 assert.ok(Math.hypot(o[1],o[2])<0.02,'chroma '+Math.hypot(o[1],o[2]));
});
test('settings clamps and rejects bad shifter',()=>{
 const s=E.settings({shifter:withBand(0,2,-3).shifter}).shifter[0];
 assert.deepEqual(s,[0.5,-1]);
 assert.throws(()=>E.settings({shifter:zeros().slice(0,7)}),/Invalid setting: shifter/);
 const nan=zeros();nan[2]=[NaN,0];assert.throws(()=>E.settings({shifter:nan}),/Invalid setting: shifter/);
 assert.throws(()=>E.settings({shifter:'x'}),/Invalid setting: shifter/);
 const str=zeros();str[1]=['0.1',0];assert.throws(()=>E.settings({shifter:str}),/Invalid setting: shifter/);
});
test('older recipes without shifter still parse as neutral',()=>{
 const r=JSON.parse(E.serialize(null,{}));delete r.settings.shifter;
 assert.deepEqual(E.parse(JSON.stringify(r)).settings.shifter,zeros());
});
