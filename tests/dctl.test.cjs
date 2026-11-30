'use strict';
// resolve/OdyFilm.dctl compiled off-GPU by resolve/tests/dctl_host.cpp, checked against src/film.js.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),cp=require('node:child_process'),F=require('../src/film.js');
const exe=require('../tools/native.cjs').executable('odygrade-dctl-host'),skip=!fs.existsSync(exe);
// DEFINE_UI_PARAMS order in OdyFilm.dctl; combos are enum indices.
const ORDER=['grainOn','bleachOn','vignetteOn','labOn','ratioOn','formatOn','grain','bleach','vignette','bloom','halation','weave','flicker','dust','gauge','iso','ratio','format','perfs'];
const GAUGE=[0,8,16,35,65],RATIO=[1.33,1.85,2.39];
// film.js options -> DCTL params (On switches follow the non-zero controls).
function params(o){
 const p={iso:200,gauge:GAUGE.indexOf(o.gauge||0),ratio:Math.max(0,RATIO.indexOf(o.ratio)),format:Math.max(0,(o.format||0)-1)};
 for(const k of ['grain','bleach','vignette','bloom','halation','weave','flicker','dust','perfs'])p[k]=o[k]||0;
 if(o.iso)p.iso=o.iso;
 p.grainOn=+!!o.grain;p.bleachOn=+!!o.bleach;p.vignetteOn=+!!o.vignette;p.labOn=+!!(o.bloom||o.halation);p.ratioOn=+!!o.ratio;p.formatOn=+!!o.format;
 return ORDER.map(k=>String(p[k]));
}
function dctl(image,o,frame=0){
 const out=cp.spawnSync(exe,[String(image.width),String(image.height),String(frame),...params(o)],{input:Buffer.from(image.data),windowsHide:true,maxBuffer:1<<24});
 assert.equal(out.status,0,out.stderr?.toString());assert.equal(out.stdout.length,image.width*image.height*3);
 return out.stdout;
}
function maxDiff(rgb,rgba){let m=0;for(let i=0,n=rgb.length/3;i<n;i++)for(let c=0;c<3;c++)m=Math.max(m,Math.abs(rgb[i*3+c]-rgba[i*4+c]));return m;}
// Horizontal luminance gradient over the top half, colour patches (incl. highlights) below.
function testFrame(w=96,h=54){
 const data=new Uint8ClampedArray(w*h*4),patches=[[250,240,230],[255,60,40],[40,200,90],[30,60,250],[250,250,120],[128,128,128]];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const c=y<h/2?[x*255/(w-1),x*235/(w-1)+10,255-x*200/(w-1)]:patches[Math.floor(x*patches.length/w)];
  data.set([c[0],c[1],c[2],255],(y*w+x)*4);
 }
 return {width:w,height:h,data};
}
const flat=(v,w,h)=>{const data=new Uint8ClampedArray(w*h*4).fill(v);for(let i=3;i<data.length;i+=4)data[i]=255;return {width:w,height:h,data};};
const neutral=flat(100,32,18);

test('dctl with every control off is identity',{skip},()=>assert.equal(maxDiff(dctl(neutral,{}),neutral.data),0));
for(const o of [{bleach:.7},{vignette:.6},{ratio:2.39},{bloom:.5},{halation:.5}]){
 test('dctl deterministic parity '+JSON.stringify(o),{skip},()=>{
  const img=testFrame(),d=maxDiff(dctl(img,o),F.apply(img,o).data);
  console.log('max diff',JSON.stringify(o),d);assert.ok(d<=2,'max diff '+d);
 });
}
// Real resolutions: 1080 short side (r = 19), where the DCTL uses 13x13 jittered taps, not every pixel.
// Hard highlights on a dark ground: a 12 px square, a 2 px line and a disc.
function highlights(w=1080,h=1080){
 const img=flat(20,w,h),d=img.data,put=(x,y)=>d.set([255,250,240],(y*w+x)*4);
 for(let y=300;y<312;y++)for(let x=200;x<212;x++)put(x,y);
 for(let y=100;y<980;y++)for(let x=700;x<702;x++)put(x,y);
 for(let y=760;y<840;y++)for(let x=260;x<340;x++)if(Math.hypot(x+.5-300,y+.5-800)<40)put(x,y);
 return img;
}
test('dctl bloom and halation at 1080 lines stay within the ruled bounds and are smooth',{skip},()=>{
 const img=highlights(),o={bloom:1,halation:1},out=dctl(img,o),js=F.apply(img,o).data,w=img.width;
 let sum=0;for(let i=0;i<out.length/3;i++)for(let c=0;c<3;c++)sum+=Math.abs(out[i*3+c]-js[i*4+c]);
 const d=maxDiff(out,js),mean=sum/out.length;
 // Largest adjacent step along the square's centre row, over pixel pairs outside the square (its falloff).
 const step=(get)=>{let m=0;for(let x=170;x<245;x++){if(x+1>=200&&x<212)continue;for(let c=0;c<3;c++)m=Math.max(m,Math.abs(get(306*w+x+1,c)-get(306*w+x,c)));}return m;};
 const sd=step((i,c)=>out[i*3+c]),sj=step((i,c)=>js[i*4+c]);
 // The same on every row: largest step between two dark-ground pixels (glow only), DCTL vs film.js.
 let rowExcess=0;for(let y=0;y<img.height;y++){let a=0,b=0;for(let x=0;x+1<w;x++){if(img.data[(y*w+x)*4]>20||img.data[(y*w+x+1)*4]>20)continue;
  for(let c=0;c<3;c++){a=Math.max(a,Math.abs(out[(y*w+x+1)*3+c]-out[(y*w+x)*3+c]));b=Math.max(b,Math.abs(js[(y*w+x+1)*4+c]-js[(y*w+x)*4+c]));}}rowExcess=Math.max(rowExcess,a-b);}
 console.log('1080 lines max diff',d,'mean',mean.toFixed(3),'falloff step dctl',sd,'film.js',sj,'worst row excess',rowExcess);
 assert.ok(mean<=.3,'mean '+mean);assert.ok(d<=8,'max '+d);assert.ok(sd<=sj+3,'step '+sd+' vs '+sj);assert.ok(rowExcess<=3,'row step excess '+rowExcess);
});
function std(rgbOrRgba,step){let s=0,n=0;for(let i=0;i<rgbOrRgba.length;i+=step)for(let c=0;c<3;c++){const v=rgbOrRgba[i+c]-128;s+=v*v;n++;}return Math.sqrt(s/n);}
test('dctl grain statistics',{skip},()=>{
 const img=flat(128,128,72),o={grain:.5,gauge:35,iso:200};
 const a=dctl(img,o,1),b=dctl(img,o,2),js=std(F.apply(img,o,1).data,4),ds=std(a,3);
 console.log('grain std dctl',ds.toFixed(3),'film.js',js.toFixed(3));
 assert.ok(Math.abs(ds/js-1)<=.25,'std '+ds+' vs '+js);
 let diff=0;for(let i=0;i<a.length;i+=3)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])diff++;
 console.log('frame 1 vs 2 differing pixels',(diff/(a.length/3)).toFixed(3));
 assert.ok(diff>.9*a.length/3,'frames differ in '+diff+' pixels');
});
test('dctl grain mean and cell size at 540 lines',{skip},()=>{
 const img=flat(128,960,540),o={grain:.5,gauge:35,iso:200},w=960,h=540;
 const stats=(px,step)=>{let s=0,n=0,num=0,den=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let c=0;c<3;c++){const v=px[(y*w+x)*step+c]-128;s+=v;n++;den+=v*v;if(x+1<w)num+=v*(px[(y*w+x+1)*step+c]-128);}
  return {mean:s/n,lag1:num/den};};
 const a=stats(dctl(img,o,1),3),j=stats(F.apply(img,o,1).data,4);
 console.log('grain mean dctl',a.mean.toFixed(3),'lag-1 dctl',a.lag1.toFixed(3),'film.js',j.lag1.toFixed(3));
 assert.ok(Math.abs(a.mean)<=.5,'mean '+a.mean);assert.ok(Math.abs(a.lag1-j.lag1)<=.1,'lag1 '+a.lag1+' vs '+j.lag1);
});
test('dctl classic grain statistics',{skip},()=>{
 const img=flat(128,64,36),o={grain:.6},ds=std(dctl(img,o,3),3),js=std(F.apply(img,o,3).data,4);
 assert.ok(Math.abs(ds/js-1)<=.25,'std '+ds+' vs '+js);
});
test('dctl format draws 35 mm perforations like film.js',{skip},()=>{
 const img=flat(40,96,54),o={format:5,perfs:1},out=dctl(img,o),js=F.apply(img,o).data;
 let edge=0;for(let y=0;y<54;y++)for(let x=0;x<6;x++)if(out[(y*96+x)*3]>40)edge++;
 assert.ok(edge>0,'no perforation coverage at the left edge');
 assert.ok(maxDiff(out,js)<=2,'perforation max diff '+maxDiff(out,js));
});
test('dctl dust, flicker and gate weave change with the frame index',{skip},()=>{
 const img=flat(128,96,54),count=(a,b)=>{let n=0;for(let i=0;i<a.length;i++)if(a[i]!==b[i])n++;return n;};
 const d7=dctl(img,{format:1,dust:1},7),d8=dctl(img,{format:1,dust:1},8),still=new Uint8Array(d7.length).fill(128);
 assert.ok(count(d7,still)>0&&count(d7,d8)>0,'dust specks');
 const f=[1,2,3,4].map(n=>dctl(img,{format:1,flicker:1},n)[0]);assert.ok(new Set(f).size>1,'flicker gain '+f);
 const g=testFrame(),w7=dctl(g,{format:1,weave:1},7),w8=dctl(g,{format:1,weave:1},8);assert.ok(count(w7,w8)>0,'gate weave');
});
