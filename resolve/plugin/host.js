'use strict';
// Main-process logic for the Resolve plugin. No Electron import; paths are supplied by the caller.
// SAFETY: never create/load/close/save/switch/delete projects or timelines. Only GetCurrentProject is used.
const fs=require('node:fs'),path=require('node:path');
const cdl=require('./cdl.js');
const LABELS=['OdyGrade NR','OdyGrade Match','OdyGrade Balance','OdyGrade Skin','OdyGrade Glow','OdyGrade Film','OdyGrade Out'];
const [NR,MATCH,BALANCE,SKIN,GLOW,FILM]=LABELS,SCRATCH='OdyGrade Scratch';
const SWITCH={nr:NR,glow:GLOW,film:FILM};
const unknown=()=>({nr:null,glow:null,film:null});
const DEFAULTS={nr:false,glow:false,film:true}; // template defaults after Create Grade
// counter is time-seeded so a new session never reuses a name an older session may have bound to a clip.
// written: files THIS session wrote (only these are ever deleted). files: itemId -> current LUT file.
// sws: itemId -> switch states (true/false/null=unknown; Resolve has no enable getter). orig: itemId -> saved original DRX.
// all: false while Before/After has the whole tree off.
const state={item:null,id:null,name:null,counter:Date.now(),all:true,sws:new Map(),orig:new Map(),files:new Map(),written:new Set()};
const sw=()=>{if(!state.sws.has(state.id))state.sws.set(state.id,unknown());return state.sws.get(state.id);};

const project=async r=>(await r.GetProjectManager()).GetCurrentProject();
async function pin(r){
 const p=await project(r),tl=p&&await p.GetCurrentTimeline(),item=tl&&await tl.GetCurrentVideoItem();
 if(!item)throw new Error('Open the Color page and put the playhead on a clip.');
 const id=String(await item.GetUniqueId());
 if(id!==state.id){ // Before/After is per clip: never leave the clip we are leaving switched off
  if(!state.all&&state.item){state.all=true;try{await applyAll(state.item);}catch{}} // best effort: the old clip may be gone
  state.all=true;
 }
 state.item=item;state.id=id;state.name=await item.GetName();
 const g=await item.GetNodeGraph();
 return {clipName:state.name,itemId:id,hasTree:!!g&&!!(await find(g,BALANCE)),switches:{...sw()}};
}
async function graph(r){
 if(!state.item)await pin(r);
 const g=await state.item.GetNodeGraph();
 if(!g)throw new Error('No node graph on the pinned clip.');
 return g;
}
async function find(g,label){ // 1-based node index, or 0
 const n=await g.GetNumNodes();
 for(let i=1;i<=n;i++)if(await g.GetNodeLabel(i)===label)return i;
 return 0;
}
// [[index,label]] for the OdyGrade nodes present in the graph.
async function nodes(g){
 return (await Promise.all(LABELS.map(async l=>[await find(g,l),l]))).filter(x=>x[0]);
}
// What the panel wants a node to be: everything off under Before/After, else its switch (callers settle unknowns first).
const wanted=l=>state.all&&Object.keys(SWITCH).every(k=>SWITCH[k]!==l||sw()[k]!==false);
// Switch name for a node label whose state is unknown, else undefined.
const unknownKey=l=>Object.keys(SWITCH).find(k=>SWITCH[k]===l&&sw()[k]===null);
// No known enable getter in the API: fall back to the wanted state.
const wasEnabled=async(g,i,l)=>typeof g.GetNodeEnabled==='function'?!!(await g.GetNodeEnabled(i)):wanted(l);
const rmFile=f=>{try{if(fs.lstatSync(f).isFile())fs.rmSync(f,{force:true});}catch{}};

async function info(r){
 const p=await project(r),name=await p.GetName();
 return {name:await r.GetProductName(),version:await r.GetVersionString(),project:name,
  colorScience:await p.GetSetting('colorScienceMode'),scratch:name===SCRATCH};
}
// Returns {g,p,tl}; refuses when the playhead is no longer on the pinned clip.
async function onPinned(r){
 const g=await graph(r),p=await project(r),tl=await p.GetCurrentTimeline(),cur=tl&&await tl.GetCurrentVideoItem();
 if(!cur||String(await cur.GetUniqueId())!==state.id)
  throw new Error(`Move the playhead back to ${state.name}, or pin this clip again.`);
 return {g,p,tl};
}
async function capture(r,tmpDir){
 const {g,p}=await onPinned(r);
 // Nodes from an earlier session have unknown switches: set the template defaults explicitly and record them.
 for(const k of Object.keys(SWITCH)){
  const i=sw()[k]===null&&await find(g,SWITCH[k]);
  if(i){if(!(await g.SetNodeEnabled(i,DEFAULTS[k])))throw new Error('Resolve could not set up the OdyGrade nodes.');sw()[k]=DEFAULTS[k];}
 }
 const idx=await nodes(g),prev=[];
 for(const [i,l] of idx)prev.push([i,await wasEnabled(g,i,l)]);
 let err,out,restoreErr;
 try{
  for(const [i] of idx)await g.SetNodeEnabled(i,false);
  const file=path.join(tmpDir,`odygrade-${Date.now()}-${++state.counter}.png`);
  if(!(await p.ExportCurrentFrameAsStill(file)))throw new Error('Resolve could not export the current frame.');
  out={path:file,switches:{...sw()}};
 }catch(e){err=e;}
 for(const [i,on] of prev){try{await g.SetNodeEnabled(i,on);}catch(e){restoreErr=restoreErr||e;}}
 if(err)throw err;
 if(restoreErr)throw restoreErr;
 return out;
}
const origPrefix=()=>`odygrade-orig-${state.id}`;
// Saves the pinned clip's whole grade as a DRX (via a temporary gallery still, deleted right after export).
async function saveOriginal(r,tmpDir){
 const {p,tl}=await onPinned(r),prefix=origPrefix();
 fs.mkdirSync(tmpDir,{recursive:true});
 const mine=f=>f.startsWith(prefix+'_')&&f.endsWith('.drx');
 for(const f of fs.readdirSync(tmpDir))if(mine(f))rmFile(path.join(tmpDir,f)); // never restore a stale original
 const album=await (await p.GetGallery()).GetCurrentStillAlbum();
 const still=await tl.GrabStill();
 if(!still)throw new Error('Resolve could not grab a still of the current grade.');
 let ok;
 try{ok=await album.ExportStills([still],tmpDir,prefix,'drx');}finally{await album.DeleteStills([still]);}
 const f=fs.readdirSync(tmpDir).filter(mine).map(n=>path.join(tmpDir,n)).sort((a,b)=>fs.statSync(b).mtimeMs-fs.statSync(a).mtimeMs)[0];
 if(!ok||!f)throw new Error('Resolve could not save the original grade.');
 state.orig.set(state.id,f);
 return {file:f};
}
async function restoreOriginal(r){
 const {g}=await onPinned(r),f=state.orig.get(state.id);
 if(!f||!fs.existsSync(f))throw new Error('Nothing to restore for this clip.');
 if(!(await g.ApplyGradeFromDRX(f,0)))throw new Error('Resolve could not restore the original grade.');
 state.sws.set(state.id,unknown());state.all=true;
 state.files.delete(state.id); // the restored grade no longer uses our cube; cleanup may remove it
 return {ok:true};
}
async function saveStill(r){
 const {tl}=await onPinned(r);
 // The still stays in the user's current album on purpose.
 if(!(await tl.GrabStill()))throw new Error('Resolve could not grab a still.');
 return {ok:true};
}
async function ensureNodes(r,templatePath,confirmed,tmpDir){
 const g=await graph(r);
 if(await find(g,BALANCE))return {ok:true}; // Match+Film alone is a first-build clip: no tree
 if(!confirmed)return {needsConfirm:true};
 await saveOriginal(r,tmpDir);
 if(!(await g.ApplyGradeFromDRX(templatePath,0)))throw new Error('Resolve could not apply the OdyGrade node template.');
 const s={nr:false,glow:false,film:true};
 const g2=await graph(r); // applying a DRX invalidates the old graph proxy
 for(const k of Object.keys(s)){
  const i=await find(g2,SWITCH[k]);
  if(!i||!(await g2.SetNodeEnabled(i,s[k])))throw new Error('Resolve could not set up the OdyGrade nodes.');
 }
 state.sws.set(state.id,s);state.all=true;
 return {ok:true};
}
async function setCdl(r,label,make){
 const g=await graph(r),i=await find(g,label);
 if(!i)throw new Error(`${label} node not found. Add the nodes first.`);
 if(!(await state.item.SetCDL(make(String(i)))))throw new Error('Resolve rejected the CDL.');
 return {ok:true};
}
const setBalance=(r,v)=>setCdl(r,BALANCE,i=>cdl.balance(i,v));
const setSkinTone=(r,t)=>setCdl(r,SKIN,i=>cdl.skin(i,t));
async function setSwitch(r,name,on){
 const g=await graph(r),l=SWITCH[name],i=await find(g,l);
 if(!i)throw new Error(`${l} node not found. Add the nodes first.`);
 if(state.all&&!(await g.SetNodeEnabled(i,!!on)))throw new Error('Resolve could not change the node.');
 sw()[name]=!!on;
 return {ok:true};
}
async function applyGrade(r,cubeText,lutRoot){
 const g=await graph(r),p=await project(r),i=await find(g,MATCH);
 if(!i)throw new Error('OdyGrade Match node not found. Add the nodes first.');
 const dir=path.join(lutRoot,'OdyGrade'),file=path.join(dir,`${state.id}-${++state.counter}.cube`);
 fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(file,cubeText);state.written.add(file);
 await p.RefreshLUTList();
 if(!(await g.SetLUT(i,file))){rmFile(file);state.written.delete(file);throw new Error('Resolve rejected the LUT.');}
 const old=state.files.get(state.id);
 if(old&&old!==file){rmFile(old);state.written.delete(old);}
 state.files.set(state.id,file);
 return {file};
}
// Nodes whose switch is unknown are left exactly as they are (no getter to read them back).
async function applyAll(item){
 const g=await item.GetNodeGraph();
 if(!g)return;
 for(const [i,l] of await nodes(g))if(!unknownKey(l))await g.SetNodeEnabled(i,wanted(l));
}
async function setEnabled(r,on){
 await graph(r);
 state.all=!!on;
 await applyAll(state.item);
 return {ok:true};
}
// Deletes only cubes this session wrote and no longer references; earlier sessions' files may still be bound to clips.
async function cleanup(lutRoot){
 for(const f of state.orig.values())rmFile(f); // saved originals last only until the panel closes
 state.orig.clear();
 const dir=path.join(lutRoot,'OdyGrade'),keep=new Set(state.files.values());
 let removed=0;
 for(const f of [...state.written]){
  if(keep.has(f)||path.dirname(f)!==dir)continue;
  rmFile(f);state.written.delete(f);removed++;
 }
 return {removed};
}
module.exports={LABELS,info,pin,capture,saveOriginal,restoreOriginal,saveStill,ensureNodes,setBalance,setSkinTone,setSwitch,applyGrade,setEnabled,cleanup};
