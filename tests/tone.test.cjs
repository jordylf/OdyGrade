'use strict';
// Highlights / Shadows: OKLab L lift weighted toward bright / dark tones.
const {test}=require('node:test'),assert=require('node:assert/strict');
const E=require('../src/engine.js');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
const L=(s,p)=>E.toLab(E.createTransform(null,s)(p))[0];
test('tone defaults are neutral',()=>{
 const a=E.createTransform(null,{}),b=E.createTransform(null,{highlights:0,shadows:0});
 let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 for(let i=0;i<200;i++){const p=[rnd(),rnd(),rnd()];assert.deepEqual(a(p),b(p));}
 assert.ok(E.DEFAULTS.highlights===0&&E.DEFAULTS.shadows===0);
});
test('highlights lift bright, leave dark',()=>{
 assert.ok(L({highlights:1},[0.9,0.9,0.9])-L({},[0.9,0.9,0.9])>0.05);
 assert.ok(Math.abs(L({highlights:1},[0.05,0.05,0.05])-L({},[0.05,0.05,0.05]))<0.005);
});
test('shadows lift dark, leave bright',()=>{
 assert.ok(L({shadows:1},[0.05,0.05,0.05])-L({},[0.05,0.05,0.05])>0.05);
 assert.ok(Math.abs(L({shadows:1},[0.9,0.9,0.9])-L({},[0.9,0.9,0.9]))<0.005);
});
test('tone settings clamp',()=>{
 assert.equal(E.settings({highlights:5}).highlights,1);
 assert.throws(()=>E.settings({shadows:NaN}),/Invalid setting: shadows/);
});
test('zero tone keeps old recipe version and omits tone line',()=>{
 const t=require('../src/native-recipe.js').compile(E.parse(E.serialize(null,{},{})));
 assert.ok(!/^tone /m.test(t)&&!t.split('\n')[0].includes('10'));
});
const N=require('../src/native-recipe.js'),exe=require('../tools/native.cjs').executable();
test('native matches JS tone',{skip:!fs.existsSync(exe)},()=>{
 const w=64,h=48,data=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=Math.round(x*255/(w-1));data.set([v,Math.min(255,v+y),Math.max(0,v-y),255],(y*w+x)*4);}
 const img={width:w,height:h,data},settings={highlights:0.6,shadows:-0.4},dir=fs.mkdtempSync(path.join(os.tmpdir(),'odygrade-tone-'));
 try{
  const text=N.compile(E.parse(E.serialize(null,settings,{})));assert.match(text.split('\n')[0],/10/);assert.match(text,/^tone 0\.6 -0\.4$/m);
  const file=path.join(dir,'g.odyn');fs.writeFileSync(file,text);
  const out=cp.spawnSync(exe,[file,String(w),String(h),'rgba8','rgba8','0'],{input:Buffer.from(data),windowsHide:true,maxBuffer:1<<24});
  assert.equal(out.status,0,out.stderr?.toString());
  const expected=E.render(img,null,settings).data;let max=0;
  for(let i=0;i<expected.length;i++)max=Math.max(max,Math.abs(out.stdout[i]-expected[i]));
  assert.ok(max<=1,'max diff '+max);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
