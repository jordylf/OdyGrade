'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const host=require('../resolve/plugin/host.js');
const tmp=()=>fs.mkdtempSync(path.join(os.tmpdir(),'odyhost-'));
const LABELS=['Base','OdyGrade Match','OdyGrade Film'];
// Mock Resolve: async methods that record calls.
function mkItem(id,calls,{labels=LABELS,setLut=true}={}){
 const en=labels.map(()=>true);
 const graph={
  GetNumNodes:async()=>labels.length,
  GetNodeLabel:async i=>labels[i-1],
  SetNodeEnabled:async(i,b)=>{calls.push(['SetNodeEnabled',id,i,b]);en[i-1]=b;return true;},
  GetNodeEnabled:async i=>en[i-1],
  SetLUT:async(i,f)=>{calls.push(['SetLUT',id,i,f]);return setLut;},
  ApplyGradeFromDRX:async(p,m)=>{calls.push(['ApplyGradeFromDRX',id,p,m]);return true;},
 };
 return {en,graph,item:{GetUniqueId:async()=>id,GetName:async()=>'clip-'+id,GetNodeGraph:async()=>graph}};
}
function mkResolve({name='OdyGrade Scratch',items=[],exportFails=false,labels}={}){
 const calls=[],touched=[];
 const made=items.map(id=>mkItem(id,calls,{labels}));
 let cur=0;
 const project={
  GetName:async()=>name,GetSetting:async k=>k==='colorScienceMode'?'davinciYRGB':'',
  GetCurrentTimeline:async()=>({GetCurrentVideoItem:async()=>made[cur]?made[cur].item:null,
   SetCurrentTimeline:async()=>{touched.push('SetCurrentTimeline');throw new Error('unsafe');}}),
  RefreshLUTList:async()=>{calls.push(['RefreshLUTList']);return true;},
  ExportCurrentFrameAsStill:async f=>{calls.push(['Export',f]);if(exportFails)throw new Error('export boom');return true;},
 };
 const pm=new Proxy({GetCurrentProject:async()=>project},{get:(t,k)=>k in t?t[k]:k==='then'?undefined:()=>{touched.push(k);throw new Error('unsafe '+String(k));}});
 return {calls,touched,made,next(){cur++;},resolve:{GetProductName:async()=>'DaVinci Resolve',GetVersionString:async()=>'20.1',GetProjectManager:async()=>pm}};
}

test('applyGrade targets the pinned item',async()=>{
 const m=mkResolve({items:['A','B']}),root=tmp();
 await host.pin(m.resolve);m.next();
 await host.applyGrade(m.resolve,'LUT',root);
 const s=m.calls.filter(c=>c[0]==='SetLUT');
 assert.equal(s.length,1);assert.equal(s[0][1],'A');assert.equal(s[0][2],2);
});
test('applyGrade rotates files',async()=>{
 const m=mkResolve({items:['R']}),root=tmp();
 await host.pin(m.resolve);
 const a=await host.applyGrade(m.resolve,'1',root),b=await host.applyGrade(m.resolve,'2',root);
 assert.notEqual(a.file,b.file);
 assert.deepEqual(fs.readdirSync(path.join(root,'OdyGrade')),[path.basename(b.file)]);
 const seq=m.calls.map(c=>c[0]).filter(n=>n==='RefreshLUTList'||n==='SetLUT');
 assert.deepEqual(seq,['RefreshLUTList','SetLUT','RefreshLUTList','SetLUT']);
});
test('applyGrade throws when SetLUT fails',async()=>{
 const m=mkResolve({items:['F']}),root=tmp();
 await host.pin(m.resolve);
 m.made[0].graph.SetLUT=async()=>false;
 await assert.rejects(host.applyGrade(m.resolve,'x',root));
});
test('declined template leaves graph untouched',async()=>{
 const m=mkResolve({items:['D'],labels:['Base']});
 await host.pin(m.resolve);
 assert.deepEqual(await host.ensureNodes(m.resolve,'t.drx',false),{needsConfirm:true});
 assert.equal(m.calls.filter(c=>c[0]==='ApplyGradeFromDRX').length,0);
 assert.deepEqual(await host.ensureNodes(m.resolve,'t.drx',true),{ok:true});
 assert.deepEqual(m.calls.find(c=>c[0]==='ApplyGradeFromDRX').slice(2),['t.drx',0]);
});
test('ensureNodes ok when nodes exist',async()=>{
 const m=mkResolve({items:['E']});await host.pin(m.resolve);
 assert.deepEqual(await host.ensureNodes(m.resolve,'t.drx',false),{ok:true});
});
test('capture restores nodes on failure',async()=>{
 const m=mkResolve({items:['C'],exportFails:true});
 await host.pin(m.resolve);
 await assert.rejects(host.capture(m.resolve,tmp()),/export boom/);
 assert.deepEqual(m.made[0].en,[true,true,true]);
 assert.ok(m.calls.some(c=>c[0]==='SetNodeEnabled'&&c[3]===false));
});
test('capture writes a png path and restores',async()=>{
 const m=mkResolve({items:['C2']}),dir=tmp();
 const r=await host.capture(m.resolve,dir);
 assert.match(r.path,/odygrade-\d+\.png$/);assert.equal(path.dirname(r.path),dir);
 assert.deepEqual(m.made[0].en,[true,true,true]);
});
test('pin throws with no clip',async()=>{
 const m=mkResolve({items:[]});
 await assert.rejects(host.pin(m.resolve),/Open the Color page and put the playhead on a clip\./);
});
test('info flags non-scratch',async()=>{
 const a=await host.info(mkResolve({name:'Untitled Project'}).resolve);
 assert.deepEqual(a,{name:'DaVinci Resolve',version:'20.1',project:'Untitled Project',colorScience:'davinciYRGB',scratch:false});
 assert.equal((await host.info(mkResolve().resolve)).scratch,true);
});
test('setEnabled toggles both nodes',async()=>{
 const m=mkResolve({items:['S']});await host.pin(m.resolve);
 await host.setEnabled(m.resolve,false);assert.deepEqual(m.made[0].en,[true,false,false]);
 await host.setEnabled(m.resolve,true);assert.deepEqual(m.made[0].en,[true,true,true]);
});
test('cleanup deletes only unreferenced cube files',async()=>{
 const m=mkResolve({items:['K']}),root=tmp();
 await host.pin(m.resolve);
 const {file}=await host.applyGrade(m.resolve,'x',root);
 const stale=path.join(root,'OdyGrade','old-1.cube'),other=path.join(root,'OdyGrade','keep.txt');
 fs.writeFileSync(stale,'');fs.writeFileSync(other,'');
 await host.cleanup(root);
 assert.ok(fs.existsSync(file));assert.ok(!fs.existsSync(stale));assert.ok(fs.existsSync(other));
 await host.cleanup(path.join(root,'missing'));
});
test('never touches project/timeline lifecycle APIs',async()=>{
 const m=mkResolve({items:['Z']}),root=tmp();
 await host.info(m.resolve);await host.pin(m.resolve);
 await host.ensureNodes(m.resolve,'t.drx',false);await host.ensureNodes(m.resolve,'t.drx',true);
 await host.capture(m.resolve,root);await host.applyGrade(m.resolve,'x',root);
 await host.setEnabled(m.resolve,false);await host.cleanup(root);
 assert.deepEqual(m.touched,[]);
});
