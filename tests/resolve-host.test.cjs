'use strict';
const {test,beforeEach}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const HP=require.resolve('../resolve/plugin/host.js');
const fresh=()=>{delete require.cache[HP];return require(HP);};
let host=fresh();beforeEach(()=>{host=fresh();});
const FORBID=['CreateProject','LoadProject','CloseProject','SaveProject','DeleteProject','SetCurrentTimeline','ImportProject','ArchiveProject'];
const tmp=()=>fs.mkdtempSync(path.join(os.tmpdir(),'odyhost-'));
const LABELS=['Base','OdyGrade Match','OdyGrade Film'];
// Mock Resolve: async methods that record calls.
function mkItem(id,calls,{labels=LABELS,setLut=true,getter=true,initial}={}){
 const en=labels.map((_,i)=>initial?initial[i]:true);
 const graph={
  GetNumNodes:async()=>labels.length,
  GetNodeLabel:async i=>labels[i-1],
  SetNodeEnabled:async(i,b)=>{calls.push(['SetNodeEnabled',id,i,b]);en[i-1]=b;return true;},
  SetLUT:async(i,f)=>{calls.push(['SetLUT',id,i,f]);return setLut;},
  ApplyGradeFromDRX:async(p,m)=>{calls.push(['ApplyGradeFromDRX',id,p,m]);return true;},
 };
 if(getter)graph.GetNodeEnabled=async i=>en[i-1];
 return {en,graph,item:{GetUniqueId:async()=>id,GetName:async()=>'clip-'+id,GetNodeGraph:async()=>graph}};
}
const wrap=(o,touched)=>new Proxy(o,{get:(t,k)=>FORBID.includes(k)?()=>{touched.push(k);throw new Error('unsafe '+k);}:t[k]});
function mkResolve({name='OdyGrade Scratch',items=[],exportFails=false,labels,getter,initial,restoreFails}={}){
 const calls=[],touched=[];
 const made=items.map(id=>mkItem(id,calls,{labels,getter,initial}));
 let cur=0;
 const project={
  GetName:async()=>name,GetSetting:async k=>k==='colorScienceMode'?'davinciYRGB':'',
  GetCurrentTimeline:async()=>wrap({GetCurrentVideoItem:async()=>made[cur]?made[cur].item:null},touched),
  SetCurrentTimeline:async()=>{},CreateProject:async()=>{},
  RefreshLUTList:async()=>{calls.push(['RefreshLUTList']);return true;},
  ExportCurrentFrameAsStill:async f=>{calls.push(['Export',f]);if(exportFails)throw new Error('export boom');return true;},
 };
 const pm=wrap({GetCurrentProject:async()=>wrap(project,touched)},touched);
 return {calls,touched,made,next(){cur++;},resolve:wrap({GetProductName:async()=>'DaVinci Resolve',GetVersionString:async()=>'20.1',GetProjectManager:async()=>pm,LoadProject:async()=>{}},touched)};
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
 assert.match(r.path,/odygrade-\d+-\d+\.png$/);assert.equal(path.dirname(r.path),dir);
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
test('cleanup keeps current and foreign files',async()=>{
 const m=mkResolve({items:['K']}),root=tmp();
 await host.pin(m.resolve);
 const {file}=await host.applyGrade(m.resolve,'x',root);
 const stale=path.join(root,'OdyGrade','old-1.cube'),other=path.join(root,'OdyGrade','keep.txt');
 fs.writeFileSync(stale,'');fs.writeFileSync(other,'');
 await host.cleanup(root);
 assert.ok(fs.existsSync(file));assert.ok(fs.existsSync(stale));assert.ok(fs.existsSync(other));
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

test('static: host.js names no project/timeline lifecycle API',()=>{
 const src=fs.readFileSync(HP,'utf8');
 for(const n of FORBID)assert.ok(!src.includes(n),n);
});
test('file names do not collide across sessions',async()=>{
 const root=tmp();
 const m1=mkResolve({items:['X']});await host.pin(m1.resolve);
 const a=await host.applyGrade(m1.resolve,'1',root);
 await new Promise(r=>setTimeout(r,5));
 host=fresh();
 const m2=mkResolve({items:['X']});await host.pin(m2.resolve);
 const b=await host.applyGrade(m2.resolve,'2',root);
 assert.notEqual(a.file,b.file);assert.ok(fs.existsSync(a.file),'earlier session file survives');
 await host.cleanup(root);assert.ok(fs.existsSync(a.file));assert.ok(fs.existsSync(b.file));
});
test('capture refuses when playhead moved off the pinned clip',async()=>{
 const m=mkResolve({items:['P','Q']});await host.pin(m.resolve);m.next();
 await assert.rejects(host.capture(m.resolve,tmp()),/Move the playhead back to clip-P, or pin this clip again\./);
 assert.equal(m.calls.length,0);
});
test('capture restores last setEnabled value when no getter exists',async()=>{
 const m=mkResolve({items:['G'],getter:false});await host.pin(m.resolve);
 await host.setEnabled(m.resolve,false);
 await host.capture(m.resolve,tmp());
 assert.deepEqual(m.made[0].en,[true,false,false]);
});
test('capture restores an initially disabled node exactly after export failure',async()=>{
 const m=mkResolve({items:['H'],exportFails:true,initial:[true,true,false]});await host.pin(m.resolve);
 await assert.rejects(host.capture(m.resolve,tmp()),/export boom/);
 assert.deepEqual(m.made[0].en,[true,true,false]);
});
test('restore error does not hide the export error and other nodes still restore',async()=>{
 const m=mkResolve({items:['J'],exportFails:true});await host.pin(m.resolve);
 const g=m.made[0].graph,orig=g.SetNodeEnabled;
 g.SetNodeEnabled=async(i,b)=>{if(b&&i===2)throw new Error('restore boom');return orig(i,b);};
 await assert.rejects(host.capture(m.resolve,tmp()),/export boom/);
 assert.equal(m.made[0].en[2],true);
});
test('SetLUT failure removes the new file, keeps the previous, throws',async()=>{
 const m=mkResolve({items:['L']}),root=tmp();await host.pin(m.resolve);
 const a=await host.applyGrade(m.resolve,'1',root);
 m.made[0].graph.SetLUT=async()=>false;
 await assert.rejects(host.applyGrade(m.resolve,'2',root));
 assert.deepEqual(fs.readdirSync(path.join(root,'OdyGrade')),[path.basename(a.file)]);
});
test('pre-existing cubes survive applyGrade and cleanup',async()=>{
 const m=mkResolve({items:['M']}),root=tmp(),dir=path.join(root,'OdyGrade');
 fs.mkdirSync(dir,{recursive:true});const old=path.join(dir,'M-1.cube');fs.writeFileSync(old,'old');
 fs.mkdirSync(path.join(dir,'dir.cube'));
 await host.pin(m.resolve);
 await host.applyGrade(m.resolve,'1',root);await host.applyGrade(m.resolve,'2',root);
 await host.cleanup(root);
 assert.ok(fs.existsSync(old));assert.equal(fs.readdirSync(dir).length,3);
});
test('DRX failure throws; Film alone is not enough',async()=>{
 const m=mkResolve({items:['N'],labels:['Base','OdyGrade Film']});await host.pin(m.resolve);
 assert.deepEqual(await host.ensureNodes(m.resolve,'t.drx',false),{needsConfirm:true});
 m.made[0].graph.ApplyGradeFromDRX=async()=>false;
 await assert.rejects(host.ensureNodes(m.resolve,'t.drx',true),/Resolve could not apply the OdyGrade node template\./);
});
test('setEnabled film touches only the film node and its remembered state',async()=>{
 const m=mkResolve({items:['F'],getter:false});await host.pin(m.resolve);
 await host.setEnabled(m.resolve,false,'film');assert.deepEqual(m.made[0].en,[true,true,false]);
 await host.capture(m.resolve,tmp());
 assert.deepEqual(m.made[0].en,[true,true,false]);  // restored from per-node memory: match on, film off
 await host.setEnabled(m.resolve,false);await host.setEnabled(m.resolve,true,'film');
 assert.deepEqual(m.made[0].en,[true,false,true]);
});
