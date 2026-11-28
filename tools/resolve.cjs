// Stages the Resolve plugin into release/OdyGrade-Resolve/ (repo only; never installs).
// WorkflowIntegration.node is copied from the local Resolve SDK; release/ is git-ignored, never commit or redistribute it.
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),SDK='C:/ProgramData/Blackmagic Design/DaVinci Resolve/Support/Developer/Workflow Integrations';
function findSdkNode(){ // SamplePlugin only: it is the sandboxed/contextIsolation build; CompatibleSamplePlugin is the legacy nodeIntegration one.
 const f=path.join(SDK,'Examples','SamplePlugin','WorkflowIntegration.node');
 return fs.existsSync(f)?f:null;
}
function build(){
 const node=findSdkNode();
 if(!node)throw new Error('WorkflowIntegration.node not found at '+SDK+'/Examples/SamplePlugin/. Install the Resolve developer SDK.');
 const out=path.join(root,'release','OdyGrade-Resolve','com.odyworks.odygrade.resolve');
 fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
 const cp=(a,b)=>fs.cpSync(path.join(root,a),path.join(out,b),{recursive:true});
 for(const f of fs.readdirSync(path.join(root,'resolve','plugin')))cp('resolve/plugin/'+f,f);
 const ver=require('../package.json').version;
 for(const f of ['manifest.xml','package.json']){const p=path.join(out,f);fs.writeFileSync(p,fs.readFileSync(p,'utf8').replace(/(<Version>)[^<]*|("version":\s*")[^"]*/,(m,a,b)=>(a||b)+ver));}
 cp('src','src');cp('assets','assets');cp('resolve/OdyFilm.dctl','OdyFilm.dctl');
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 if(!html.includes('src/bridge.js'))throw new Error('index.html has no src/bridge.js script tag');
 fs.writeFileSync(path.join(out,'index.html'),html.replace('src/bridge.js','resolve-bridge.js'));
 if(fs.existsSync(path.join(root,'resolve','template','OdyGrade.drx')))cp('resolve/template/OdyGrade.drx','OdyGrade.drx');
 else console.warn('WARNING: resolve/template/OdyGrade.drx missing; staged without the node template.');
 fs.copyFileSync(node,path.join(out,'WorkflowIntegration.node'));
 console.log('Staged '+out);return out;
}
module.exports={build,findSdkNode};
if(require.main===module){try{build();}catch(e){console.error(e.message);process.exit(1);}}
