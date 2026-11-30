'use strict';
const {test,beforeEach}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const HP=require.resolve('../resolve/plugin/host.js');
const fresh=()=>{delete require.cache[HP];return require(HP);};
let host=fresh();beforeEach(()=>{host=fresh();});
const FORBID=['CreateProject','LoadProject','CloseProject','SaveProject','DeleteProject','SetCurrentTimeline','ImportProject','ArchiveProject'];
const tmp=()=>fs.mkdtempSync(path.join(os.tmpdir(),'odyhost-'));
const LABELS=['Base',...host.LABELS]; // Match is node 3 here: tests never assume fixed indices beyond that
const FIRST=['Base','OdyGrade Match','OdyGrade Film'];   // first-build clip: no tree
const ALLON=LABELS.map(()=>true);
const DEFAULT=LABELS.map(l=>l!=='OdyGrade NR'&&l!=='OdyGrade Glow'); // unknown switches settle to the template defaults
const idx=l=>LABELS.indexOf(l)+1;
// Mock Resolve: async methods that record calls.
function mkItem(id,calls,{labels=LABELS,setLut=true,getter=true,initial,cdl=true}={}){
 labels=[...labels];const en=labels.map((_,i)=>initial?initial[i]:true);
 // Applying a DRX replaces the grade: Resolve invalidates the old graph proxy, GetNodeGraph() hands out a fresh one.
 const mk=()=>{
  let stale=false;
  const live=f=>async(...a)=>{if(stale)throw new Error('Unable to find proxy object for proxyId 692');return f(...a);};
  const g={
   GetNumNodes:live(async()=>labels.length),
   GetNodeLabel:live(async i=>labels[i-1]),
   SetNodeEnabled:live(async(i,b)=>{calls.push(['SetNodeEnabled',id,i,b]);en[i-1]=b;return true;}),
   SetLUT:live(async(i,f)=>{calls.push(['SetLUT',id,i,f]);return setLut;}),
   ApplyGradeFromDRX:live(async(p,m)=>{calls.push(['ApplyGradeFromDRX',id,p,m]);if(/t\.drx$/.test(p)){labels.splice(0,labels.length,...LABELS);en.splice(0,en.length,...LABELS.map(()=>true));}stale=true;cur=mk();return true;}),
  };
  if(getter)g.GetNodeEnabled=live(async i=>en[i-1]);
  return g;
 };
 let cur=mk();
 return {en,get graph(){return cur;},item:{GetUniqueId:async()=>id,GetName:async()=>'clip-'+id,GetNodeGraph:async()=>cur,SetCDL:async c=>{calls.push(['SetCDL',id,c]);return cdl;}}};
}
let exp=0;
const wrap=(o,touched)=>new Proxy(o,{get:(t,k)=>FORBID.includes(k)?()=>{touched.push(k);throw new Error('unsafe '+k);}:t[k]});
function mkResolve({name='OdyGrade Scratch',items=[],exportFails=false,labels,getter,initial,cdl}={}){
 const calls=[],touched=[];
 const made=items.map(id=>mkItem(id,calls,{labels,getter,initial,cdl}));
 let cur=0;
 const project={
  GetName:async()=>name,GetSetting:async k=>k==='colorScienceMode'?'davinciYRGB':'',
  GetCurrentTimeline:async()=>wrap({GetCurrentVideoItem:async()=>made[cur]?made[cur].item:null,GrabStill:async()=>{calls.push(['GrabStill']);return {still:1};}},touched),
  GetGallery:async()=>({GetCurrentStillAlbum:async()=>({
   ExportStills:async(st,dir,prefix,fmt)=>{calls.push(['ExportStills',dir,prefix,fmt]);fs.writeFileSync(path.join(dir,prefix+'_1.1.1.drx'),'drx'+(++exp));return true;},
   DeleteStills:async st=>{calls.push(['DeleteStills']);return true;}})}),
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
 assert.equal(s.length,1);assert.equal(s[0][1],'A');assert.equal(s[0][2],idx('OdyGrade Match'));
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
 assert.deepEqual(await host.ensureNodes(m.resolve,'t.drx',false,tmp()),{needsConfirm:true});
 assert.deepEqual(m.calls,[]);
 assert.deepEqual(await host.ensureNodes(m.resolve,'t.drx',true,tmp()),{ok:true});
 assert.deepEqual(m.calls.find(c=>c[0]==='ApplyGradeFromDRX').slice(2),['t.drx',0]);
});
test('ensureNodes ok when nodes exist',async()=>{
 const m=mkResolve({items:['E']});await host.pin(m.resolve);
 assert.deepEqual(await host.ensureNodes(m.resolve,'t.drx',false,tmp()),{ok:true});
});
test('capture restores nodes on failure',async()=>{
 const m=mkResolve({items:['C'],exportFails:true});
 await host.pin(m.resolve);
 await assert.rejects(host.capture(m.resolve,tmp()),/export boom/);
 assert.deepEqual(m.made[0].en,DEFAULT);
 assert.ok(m.calls.some(c=>c[0]==='SetNodeEnabled'&&c[3]===false));
});
test('capture writes a png path and restores',async()=>{
 const m=mkResolve({items:['C2']}),dir=tmp();
 const r=await host.capture(m.resolve,dir);
 assert.match(r.path,/odygrade-\d+-\d+\.png$/);assert.equal(path.dirname(r.path),dir);
 assert.deepEqual(m.made[0].en,DEFAULT);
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
 await host.ensureNodes(m.resolve,'t.drx',false,root);await host.ensureNodes(m.resolve,'t.drx',true,root);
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
 assert.deepEqual(m.made[0].en,LABELS.map(l=>l==='Base'));
});
test('capture restores an initially disabled node exactly after export failure',async()=>{
 const m=mkResolve({items:['H'],exportFails:true,initial:LABELS.map(l=>l!=='OdyGrade Skin')});await host.pin(m.resolve);
 await assert.rejects(host.capture(m.resolve,tmp()),/export boom/);
 assert.deepEqual(m.made[0].en,DEFAULT.map((on,i)=>LABELS[i]==='OdyGrade Skin'?false:on));
});
test('restore error does not hide the export error and other nodes still restore',async()=>{
 const m=mkResolve({items:['J'],exportFails:true});await host.pin(m.resolve);
 const g=m.made[0].graph,orig=g.SetNodeEnabled;
 g.SetNodeEnabled=async(i,b)=>{if(b&&i===idx('OdyGrade Match'))throw new Error('restore boom');return orig(i,b);};
 await assert.rejects(host.capture(m.resolve,tmp()),/export boom/);
 assert.equal(m.made[0].en[idx('OdyGrade Film')-1],true);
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
 const m=mkResolve({items:['N'],labels:FIRST});await host.pin(m.resolve);
 assert.deepEqual(await host.ensureNodes(m.resolve,'t.drx',false,tmp()),{needsConfirm:true});
 m.made[0].graph.ApplyGradeFromDRX=async()=>false;
 await assert.rejects(host.ensureNodes(m.resolve,'t.drx',true,tmp()),/Resolve could not apply the OdyGrade node template\./);
});
const sws=async(m)=>(await host.pin(m.resolve)).switches;
const enOf=(m,l)=>m.made[0].en[idx(l)-1];
test('ensureNodes treats a first-build clip as no tree',async()=>{
 const m=mkResolve({items:['T'],labels:FIRST});
 assert.equal((await host.pin(m.resolve)).hasTree,false);
 assert.deepEqual(await host.ensureNodes(m.resolve,'t.drx',false,tmp()),{needsConfirm:true});
 assert.deepEqual(m.calls,[]);
});
test('confirmed ensureNodes saves original, applies, sets switch defaults',async()=>{
 const m=mkResolve({items:['U'],labels:FIRST}),dir=tmp();await host.pin(m.resolve);
 assert.deepEqual(await host.ensureNodes(m.resolve,'t.drx',true,dir),{ok:true});
 const names=m.calls.map(c=>c[0]);
 assert.deepEqual(names.slice(0,4),['GrabStill','ExportStills','DeleteStills','ApplyGradeFromDRX']);
 assert.deepEqual(m.calls[1].slice(1),[dir,'odygrade-orig-U','drx']);
 assert.deepEqual(m.calls.filter(c=>c[0]==='SetNodeEnabled').map(c=>[c[2],c[3]]),[[idx('OdyGrade NR'),false],[idx('OdyGrade Glow'),false],[idx('OdyGrade Film'),true]]);
 const p=await host.pin(m.resolve);
 assert.deepEqual(p.switches,{nr:false,glow:false,film:true});assert.equal(p.hasTree,true);
});
test('pin on a clip with an existing tree reports unknown switches',async()=>{
 const m=mkResolve({items:['V']});
 const p=await host.pin(m.resolve);
 assert.deepEqual(p,{clipName:'clip-V',itemId:'V',hasTree:true,switches:{nr:null,glow:null,film:null}});
});
const NEUTRAL={exposure:0,contrast:1,temperature:0,tint:0,saturation:1};
test('setBalance calls SetCDL on the Balance node',async()=>{
 const m=mkResolve({items:['W']});await host.pin(m.resolve);
 await host.setBalance(m.resolve,NEUTRAL);
 const c=m.calls.find(c=>c[0]==='SetCDL');
 assert.equal(c[2].NodeIndex,String(idx('OdyGrade Balance')));assert.equal(c[2].Slope,'1.000000 1.000000 1.000000');
 await host.setSkinTone(m.resolve,1);
 assert.equal(m.calls.filter(c=>c[0]==='SetCDL')[1][2].NodeIndex,String(idx('OdyGrade Skin')));
});
test('setBalance throws when SetCDL returns false',async()=>{
 const m=mkResolve({items:['X1'],cdl:false});await host.pin(m.resolve);
 await assert.rejects(host.setBalance(m.resolve,NEUTRAL),/Resolve rejected the CDL\./);
 await assert.rejects(host.setSkinTone(m.resolve,0),/Resolve rejected the CDL\./);
});
test('restore without saved original throws and touches nothing',async()=>{
 const m=mkResolve({items:['Y']});await host.pin(m.resolve);
 await assert.rejects(host.restoreOriginal(m.resolve),/Nothing to restore for this clip\./);
 assert.deepEqual(m.calls,[]);
});
test('restore applies the saved DRX with mode 0 and clears switches',async()=>{
 const m=mkResolve({items:['Z1'],labels:FIRST}),dir=tmp();await host.pin(m.resolve);
 await host.ensureNodes(m.resolve,'t.drx',true,dir);
 await host.restoreOriginal(m.resolve);
 const a=m.calls.filter(c=>c[0]==='ApplyGradeFromDRX').pop();
 assert.match(path.basename(a[2]),/^odygrade-orig-Z1_.*\.drx$/);assert.equal(a[3],0);
 assert.deepEqual(await sws(m),{nr:null,glow:null,film:null});
});
test('saveOriginal, restore and saveStill refuse when the playhead moved',async()=>{
 const m=mkResolve({items:['P1','Q1']});await host.pin(m.resolve);m.next();
 await assert.rejects(host.saveOriginal(m.resolve,tmp()),/Move the playhead back to clip-P1, or pin this clip again\./);
 await assert.rejects(host.restoreOriginal(m.resolve),/Move the playhead back/);
 await assert.rejects(host.saveStill(m.resolve),/Move the playhead back/);
 assert.deepEqual(m.calls,[]);
});
test('saveOriginal replaces a stale export for the same clip',async()=>{
 const m=mkResolve({items:['S1']}),dir=tmp();await host.pin(m.resolve);
 const a=await host.saveOriginal(m.resolve,dir),b=await host.saveOriginal(m.resolve,dir);
 assert.equal(a.file,b.file);assert.deepEqual(fs.readdirSync(dir),[path.basename(b.file)]);
});
test('Before/After off then on restores switch states',async()=>{
 const m=mkResolve({items:['BA'],labels:FIRST,getter:false}),dir=tmp();await host.pin(m.resolve);
 await host.ensureNodes(m.resolve,'t.drx',true,dir);
 await host.setEnabled(m.resolve,false);
 assert.ok(host.LABELS.every(l=>enOf(m,l)===false));
 await host.setEnabled(m.resolve,true);
 assert.equal(enOf(m,'OdyGrade NR'),false);assert.equal(enOf(m,'OdyGrade Glow'),false);
 assert.equal(enOf(m,'OdyGrade Film'),true);assert.equal(enOf(m,'OdyGrade Match'),true);assert.equal(enOf(m,'OdyGrade Out'),true);
});
test('Before/After never flips a node whose switch is unknown',async()=>{
 const off=['OdyGrade NR','OdyGrade Glow'],initial=LABELS.map(l=>!off.includes(l));
 const m=mkResolve({items:['UK'],getter:false,initial});await host.pin(m.resolve);
 await host.setEnabled(m.resolve,false);await host.setEnabled(m.resolve,true);
 assert.deepEqual(m.made[0].en,initial);
});
test('capture on an old-session clip sets NR and Glow off, Film on, and reports them',async()=>{
 const m=mkResolve({items:['OS'],getter:false});await host.pin(m.resolve);
 const r=await host.capture(m.resolve,tmp());
 assert.deepEqual(r.switches,{nr:false,glow:false,film:true});
 assert.equal(enOf(m,'OdyGrade NR'),false);assert.equal(enOf(m,'OdyGrade Glow'),false);
 assert.equal(enOf(m,'OdyGrade Film'),true);assert.equal(enOf(m,'OdyGrade Match'),true);
 assert.deepEqual(await sws(m),{nr:false,glow:false,film:true});
});
test('moving to another clip re-enables the clip left in Before',async()=>{
 const m=mkResolve({items:['A','B'],labels:FIRST}),dir=tmp();await host.pin(m.resolve);
 await host.ensureNodes(m.resolve,'t.drx',true,dir);
 await host.setEnabled(m.resolve,false);assert.ok(host.LABELS.every(l=>enOf(m,l)===false));
 m.next();await host.pin(m.resolve);
 assert.equal(enOf(m,'OdyGrade Match'),true);assert.equal(enOf(m,'OdyGrade Film'),true);
 assert.equal(enOf(m,'OdyGrade NR'),false);assert.equal(enOf(m,'OdyGrade Glow'),false);
});
test('setSwitch toggles one node and is remembered',async()=>{
 const m=mkResolve({items:['SW']});await host.pin(m.resolve);
 await host.setSwitch(m.resolve,'glow',false);
 assert.equal(enOf(m,'OdyGrade Glow'),false);assert.deepEqual(await sws(m),{nr:null,glow:false,film:null});
 await host.setEnabled(m.resolve,false);await host.setSwitch(m.resolve,'glow',true); // tree is off: only remembered
 assert.equal(enOf(m,'OdyGrade Glow'),false);
 await host.setEnabled(m.resolve,true);assert.equal(enOf(m,'OdyGrade Glow'),true);
});
test('capture disables the whole tree and restores switch states without a getter',async()=>{
 const m=mkResolve({items:['CP'],getter:false});await host.pin(m.resolve);
 await host.setSwitch(m.resolve,'nr',false);
 await host.capture(m.resolve,tmp());
 assert.equal(enOf(m,'OdyGrade NR'),false);assert.equal(enOf(m,'OdyGrade Match'),true);
});
test('saveStill grabs a still and does not delete it',async()=>{
 const m=mkResolve({items:['ST']});await host.pin(m.resolve);
 assert.deepEqual(await host.saveStill(m.resolve),{ok:true});
 assert.deepEqual(m.calls.map(c=>c[0]),['GrabStill']);
});
test('cleanup removes this session\'s saved originals and the cube a restored clip no longer uses',async()=>{
 const m=mkResolve({items:['RC'],labels:FIRST}),dir=tmp(),root=tmp();await host.pin(m.resolve);
 await host.ensureNodes(m.resolve,'t.drx',true,dir);
 const g=await host.applyGrade(m.resolve,'x',root);
 await host.restoreOriginal(m.resolve);await host.cleanup(root);
 assert.ok(!fs.existsSync(g.file));assert.deepEqual(fs.readdirSync(dir),[]);
});
