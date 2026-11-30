// Builds the Resolve-only package: OdyGrade-Resolve-<version>-win64.zip (default ../, or argv[2] output dir).
// Stages via tools/resolve.cjs, then zips WITHOUT Blackmagic's WorkflowIntegration.node (Install.ps1 copies it from the user's SDK).
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..'),version=(p=>p.resolveVersion||p.version)(require('../package.json')),name='OdyGrade-Resolve-'+version;
const id='com.odyworks.odygrade.resolve',outDir=path.resolve(process.argv[2]||path.join(root,'..'));
const zip=path.join(outDir,name+'-win64.zip'),stage=path.join(root,'release',name);
if(fs.existsSync(zip))throw Error('Refusing to overwrite '+zip);
cp.execFileSync(process.execPath,[path.join(__dirname,'resolve.cjs')],{stdio:'inherit'});
const staged=path.join(root,'release','OdyGrade-Resolve',id);
if(!fs.existsSync(path.join(staged,'OdyGrade.drx')))throw Error('Staged OdyGrade.drx is missing; expected resolve/template/OdyGrade.drx.');
fs.rmSync(stage,{recursive:true,force:true});  // generated folder under release/ only
fs.mkdirSync(stage,{recursive:true});
fs.cpSync(staged,path.join(stage,id),{recursive:true});
fs.rmSync(path.join(stage,id,'WorkflowIntegration.node'),{force:true});
fs.copyFileSync(path.join(staged,'OdyFilm.dctl'),path.join(stage,'OdyFilm.dctl'));
const inst=path.join(root,'resolve','installer');
for(const f of ['Install.cmd','Install.ps1','Uninstall.cmd','Uninstall.ps1','README.txt'])fs.copyFileSync(path.join(inst,f),path.join(stage,f));
fs.mkdirSync(outDir,{recursive:true});
cp.execFileSync(path.join(process.env.SystemRoot||'C:/Windows','System32','tar.exe'),['-a','-c','-f',zip,'-C',path.join(root,'release'),name],{stdio:'inherit'});
console.log('Package:',zip,'('+fs.statSync(zip).size+' bytes)');
