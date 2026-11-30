'use strict';
// Shifter: 8 colour bands, each with a hue rotation (rad) and a saturation change.
const {test}=require('node:test'),assert=require('node:assert/strict');
const E=require('../src/engine.js');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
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
test('neutral default is identical to the pre-shifter engine (no +-0.3 clip of saturated blue)',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'odygrade-base-'));
 try{
  const src=path.join(__dirname,'..','src');
  fs.copyFileSync(path.join(src,'color-management.js'),path.join(dir,'color-management.js'));
  fs.writeFileSync(path.join(dir,'engine.js'),cp.execFileSync('git',['show','5987099:src/engine.js'],{cwd:path.join(__dirname,'..'),maxBuffer:1<<24}));
  const B=require(path.join(dir,'engine.js')),a=E.createTransform(null,{}),b=B.createTransform(null,{});
  for(const p of [[0,0,1],[0.05,0.05,1],[0.1,0.2,0.9]])assert.deepEqual(a(p),b(p));
  assert.ok(E.toLab(a([0,0,1]))[2]<-0.3,'OKLab b below -0.3 survives');
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
const N=require('../src/native-recipe.js'),exe=require('../tools/native.cjs').executable();
function strips(colors,w=64,h=48){
 const data=new Uint8ClampedArray(w*h*4),n=colors.length;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const c=colors[Math.floor(x*n/w)],v=((x*7+y*13)%11-5);data.set([c[0]+v,c[1]+v,c[2]+v,255],(y*w+x)*4);}
 return {width:w,height:h,data};
}
test('native shifter matches JS',{skip:!fs.existsSync(exe)},()=>{
 const img=strips([[200,40,40],[230,140,40],[220,220,40],[40,200,60],[40,200,200],[40,70,230],[140,60,220],[220,50,200],[128,128,128]]);
 const z=zeros();z[5]=[0.3,0];z[3]=[0,-0.5];const settings={shifter:z},dir=fs.mkdtempSync(path.join(os.tmpdir(),'odygrade-shift-'));
 try{
  const text=N.compile(E.parse(E.serialize(null,settings,{})));assert.match(text.split('\n')[0],/9/);
  const file=path.join(dir,'g.odyn');fs.writeFileSync(file,text);
  const out=cp.spawnSync(exe,[file,String(img.width),String(img.height),'rgba8','rgba8','0'],{input:Buffer.from(img.data),windowsHide:true,maxBuffer:1<<24});
  assert.equal(out.status,0,out.stderr?.toString());
  const expected=E.render(img,null,settings).data;let max=0;
  for(let i=0;i<expected.length;i++)max=Math.max(max,Math.abs(out.stdout[i]-expected[i]));
  assert.ok(max<=1,'max diff '+max);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('zero shifter keeps old recipe version',()=>{
 const first=N.compile(E.parse(E.serialize(null,{},{}))).split('\n')[0];
 assert.ok(!first.includes('9'),first);
});
