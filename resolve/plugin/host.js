'use strict';
// Main-process logic for the Resolve plugin. No Electron import; paths are supplied by the caller.
// SAFETY: never create/load/close/save/switch/delete projects or timelines. Only GetCurrentProject is used.
const fs=require('node:fs'),path=require('node:path');
const MATCH='OdyGrade Match',FILM='OdyGrade Film',SCRATCH='OdyGrade Scratch';
// counter is time-seeded so a new session never reuses a name an older session may have bound to a clip.
// written: files THIS session wrote (only these are ever deleted). files: itemId -> current file.
const state={item:null,id:null,name:null,counter:Date.now(),on:{match:true,film:true},files:new Map(),written:new Set()};

const project=async r=>(await r.GetProjectManager()).GetCurrentProject();
async function pin(r){
 const p=await project(r),tl=p&&await p.GetCurrentTimeline(),item=tl&&await tl.GetCurrentVideoItem();
 if(!item)throw new Error('Open the Color page and put the playhead on a clip.');
 const id=String(await item.GetUniqueId());
 if(id!==state.id)state.on={match:true,film:true};
 state.item=item;state.id=id;state.name=await item.GetName();
 return {clipName:state.name,itemId:id};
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
// [[index,key]] for the Resolve nodes OdyGrade owns; which is "all" or "film".
async function nodes(g,which='all'){
 const ls=which==='film'?[[FILM,'film']]:[[MATCH,'match'],[FILM,'film']];
 return (await Promise.all(ls.map(async([l,k])=>[await find(g,l),k]))).filter(x=>x[0]);
}
// No known enable getter in the API: fall back to the last value setEnabled applied (default true).
const wasEnabled=async(g,i,k)=>typeof g.GetNodeEnabled==='function'?!!(await g.GetNodeEnabled(i)):state.on[k];
const rmFile=f=>{try{if(fs.lstatSync(f).isFile())fs.rmSync(f,{force:true});}catch{}};

async function info(r){
 const p=await project(r),name=await p.GetName();
 return {name:await r.GetProductName(),version:await r.GetVersionString(),project:name,
  colorScience:await p.GetSetting('colorScienceMode'),scratch:name===SCRATCH};
}
async function capture(r,tmpDir){
 const g=await graph(r),p=await project(r),tl=await p.GetCurrentTimeline(),cur=tl&&await tl.GetCurrentVideoItem();
 if(!cur||String(await cur.GetUniqueId())!==state.id)
  throw new Error(`Move the playhead back to ${state.name}, or pin this clip again.`);
 const idx=await nodes(g),prev=[];
 for(const [i,k] of idx)prev.push([i,await wasEnabled(g,i,k)]);
 let err,out,restoreErr;
 try{
  for(const [i] of idx)await g.SetNodeEnabled(i,false);
  const file=path.join(tmpDir,`odygrade-${Date.now()}-${++state.counter}.png`);
  if(!(await p.ExportCurrentFrameAsStill(file)))throw new Error('Resolve could not export the current frame.');
  out={path:file};
 }catch(e){err=e;}
 for(const [i,on] of prev){try{await g.SetNodeEnabled(i,on);}catch(e){restoreErr=restoreErr||e;}}
 if(err)throw err;
 if(restoreErr)throw restoreErr;
 return out;
}
async function ensureNodes(r,templatePath,confirmed){
 const g=await graph(r);
 if(await find(g,MATCH))return {ok:true};
 if(!confirmed)return {needsConfirm:true};
 if(!(await g.ApplyGradeFromDRX(templatePath,0)))throw new Error('Resolve could not apply the OdyGrade node template.');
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
async function setEnabled(r,on,which='all'){
 const g=await graph(r);
 for(const [i,k] of await nodes(g,which)){await g.SetNodeEnabled(i,!!on);state.on[k]=!!on;}
 return {ok:true};
}
// Deletes only cubes this session wrote and no longer references; earlier sessions' files may still be bound to clips.
async function cleanup(lutRoot){
 const dir=path.join(lutRoot,'OdyGrade'),keep=new Set(state.files.values());
 let removed=0;
 for(const f of [...state.written]){
  if(keep.has(f)||path.dirname(f)!==dir)continue;
  rmFile(f);state.written.delete(f);removed++;
 }
 return {removed};
}
module.exports={info,pin,capture,ensureNodes,applyGrade,setEnabled,cleanup};
