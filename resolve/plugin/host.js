'use strict';
// Main-process logic for the Resolve plugin. No Electron import; paths are supplied by the caller.
// SAFETY: never create/load/close/save/switch/delete projects or timelines. Only GetCurrentProject is used.
const fs=require('node:fs'),path=require('node:path');
const MATCH='OdyGrade Match',FILM='OdyGrade Film',SCRATCH='OdyGrade Scratch';
const state={item:null,id:null,counter:0,files:new Map()}; // files: itemId -> current cube path

const project=async r=>(await r.GetProjectManager()).GetCurrentProject();
async function pin(r){
 const p=await project(r),tl=p&&await p.GetCurrentTimeline(),item=tl&&await tl.GetCurrentVideoItem();
 if(!item)throw new Error('Open the Color page and put the playhead on a clip.');
 state.item=item;state.id=String(await item.GetUniqueId());
 return {clipName:await item.GetName(),itemId:state.id};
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
async function nodes(g){return (await Promise.all([MATCH,FILM].map(l=>find(g,l)))).filter(Boolean);}
// ponytail: Graph has no known enable getter; if GetNodeEnabled is absent we assume nodes were enabled.
const wasEnabled=async(g,i)=>typeof g.GetNodeEnabled==='function'?!!(await g.GetNodeEnabled(i)):true;

async function info(r){
 const p=await project(r),name=await p.GetName();
 return {name:await r.GetProductName(),version:await r.GetVersionString(),project:name,
  colorScience:await p.GetSetting('colorScienceMode'),scratch:name===SCRATCH};
}
async function capture(r,tmpDir){
 const g=await graph(r),p=await project(r),idx=await nodes(g),prev=[];
 for(const i of idx)prev.push([i,await wasEnabled(g,i)]);
 try{
  for(const i of idx)await g.SetNodeEnabled(i,false);
  const file=path.join(tmpDir,`odygrade-${Date.now()}.png`);
  if(!(await p.ExportCurrentFrameAsStill(file)))throw new Error('Resolve could not export the current frame.');
  return {path:file};
 }finally{
  for(const [i,on] of prev)await g.SetNodeEnabled(i,on);
 }
}
async function ensureNodes(r,templatePath,confirmed){
 const g=await graph(r);
 if(await find(g,MATCH)||await find(g,FILM))return {ok:true};
 if(!confirmed)return {needsConfirm:true};
 return (await g.ApplyGradeFromDRX(templatePath,0))?{ok:true}:{declined:true};
}
async function applyGrade(r,cubeText,lutRoot){
 const g=await graph(r),p=await project(r),i=await find(g,MATCH);
 if(!i)throw new Error('OdyGrade Match node not found. Add the nodes first.');
 const dir=path.join(lutRoot,'OdyGrade'),file=path.join(dir,`${state.id}-${++state.counter}.cube`);
 fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(file,cubeText);
 await p.RefreshLUTList();
 if(!(await g.SetLUT(i,file))){fs.rmSync(file,{force:true});throw new Error('Resolve rejected the LUT.');}
 const old=state.files.get(state.id);
 if(old&&old!==file)fs.rmSync(old,{force:true});
 state.files.set(state.id,file);
 return {file};
}
async function setEnabled(r,on){
 const g=await graph(r);
 for(const i of await nodes(g))await g.SetNodeEnabled(i,!!on);
 return {ok:true};
}
async function cleanup(lutRoot){
 const dir=path.join(lutRoot,'OdyGrade'),keep=new Set(state.files.values());
 let names;try{names=fs.readdirSync(dir);}catch{return {removed:0};}
 let removed=0;
 for(const n of names){
  const f=path.join(dir,n);
  if(n.endsWith('.cube')&&!keep.has(f)){fs.rmSync(f,{force:true});removed++;}
 }
 return {removed};
}
module.exports={info,pin,capture,ensureNodes,applyGrade,setEnabled,cleanup};
