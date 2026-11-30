'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const M=require('../resolve/plugin/ui/model.js'),E=require('../src/engine.js'),CM=require('../src/color-management.js');
test('every camera profile exists in CM.PROFILES and every CM profile is listed once',()=>{
 const ids=M.CAMERAS.flatMap(c=>c.profiles.map(p=>p.id));
 assert.equal(new Set(ids).size,ids.length);
 assert.deepEqual([...ids].sort(),Object.keys(CM.PROFILES).sort());
 assert.equal(M.CAMERAS[0].brand,'Standard');
});
test('defaults match the spec',()=>{
 const d=M.defaults();
 assert.equal(d.strength,70);assert.equal(d.protectSkin,true);assert.equal(d.separateSkin,true);
 assert.equal(d.profile,'srgb');assert.equal(d.shifter.length,8);
 assert.doesNotThrow(()=>E.settings(M.lutSettings(d)));
});
test('lutSettings forces balance neutral',()=>{
 const s=Object.assign(M.defaults(),{exposure:2,contrast:1.4,temperature:30,tint:-10,saturation:1.5,highlights:0.2,filmLook:0.5});
 const l=M.lutSettings(s);
 assert.deepEqual([l.exposure,l.contrast,l.temperature,l.tint,l.saturation],[0,1,0,0,1]);
 assert.equal(l.highlights,0.2);assert.equal(l.stockAmount,0.5);
 assert.doesNotThrow(()=>E.settings(l));
 assert.deepEqual(M.balanceValues(s),{exposure:2,contrast:1.4,temperature:30,tint:-10,saturation:1.5});
 assert.deepEqual(M.fitOptions(s),{separateSkin:true});
});
test('protect skin maps to 0.65 / 0',()=>{
 assert.equal(M.lutSettings(Object.assign(M.defaults(),{protectSkin:true})).preserveSkin,0.65);
 assert.equal(M.lutSettings(Object.assign(M.defaults(),{protectSkin:false})).preserveSkin,0);
});
test('strength percent maps to 0..1',()=>{
 for(const [p,v] of [[0,0],[70,0.7],[100,1]])assert.equal(M.lutSettings(Object.assign(M.defaults(),{strength:p})).strength,v);
});
test('default stock is print and Film Look changes the LUT',()=>{
 const d=M.defaults();assert.equal(d.stock,'print');assert.equal(d.filmLook,0);
 const img=(r,g,b)=>{const w=16,h=16,data=new Uint8ClampedArray(w*h*4);for(let i=0;i<w*h;i++){const t=i/(w*h);data.set([Math.round(r*t)+20,Math.round(g*t)+20,Math.round(b*t)+20,255],i*4);}return {width:w,height:h,data};};
 const model=E.fit(img(200,150,100),img(120,160,220),Object.assign(M.lutSettings(d),M.fitOptions(d)));
 const at=v=>E.cube(model,M.lutSettings(Object.assign(M.defaults(),{filmLook:v})),17);
 assert.notEqual(at(0),at(1));
});
