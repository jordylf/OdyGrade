// Runs Install.ps1 / Uninstall.ps1 against a temp tree. Never touches the real ProgramData.
const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process');
const inst=path.join(__dirname,'..','resolve','installer'),id='com.odyworks.odygrade.resolve';
const ps=cp.spawnSync('powershell',['-NoProfile','-Command','1'],{encoding:'utf8'});
const run=(script,args)=>cp.spawnSync('powershell',['-NoProfile','-ExecutionPolicy','Bypass','-File',path.join(inst,script),...args],{encoding:'utf8'});
const w=(f,s)=>{fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,s);};
const rd=f=>fs.readFileSync(f,'utf8');
test('install and uninstall touch only their own paths',{skip:(ps.status!==0)&&'powershell unavailable'},()=>{
 const t=fs.mkdtempSync(path.join(os.tmpdir(),'ody-inst-')),sup=path.join(t,'Support'),pkg=path.join(t,'pkg'),bk=path.join(t,'backup');
 w(path.join(pkg,id,'manifest.xml'),'<m/>');w(path.join(pkg,id,'OdyFilm.dctl'),'v1');w(path.join(pkg,id,'OdyGrade.drx'),'drx');
 w(path.join(sup,'Developer','Workflow Integrations','Examples','SamplePlugin','WorkflowIntegration.node'),'SDKNODE');
 w(path.join(sup,'LUT','Other','keep.cube'),'other');w(path.join(sup,'Workflow Integration Plugins','other.plugin','x'),'x');
 const A=['-ResolveSupport',sup,'-BackupRoot',bk,'-PackageRoot',pkg];
 const plugin=path.join(sup,'Workflow Integration Plugins',id),lut=path.join(sup,'LUT','OdyGrade');
 // Resolve (or any process named Resolve) running => refuse without the test switch is not asserted here; the switch is explicit.
 let r=run('Install.ps1',[...A,'-TestSkipResolveCheck']);assert.equal(r.status,0,r.stdout+r.stderr);
 assert.ok(r.stdout.includes(plugin)&&r.stdout.includes(path.join(lut,'OdyFilm.dctl')),'prints paths');
 assert.equal(rd(path.join(plugin,'WorkflowIntegration.node')),'SDKNODE');
 assert.ok(fs.existsSync(path.join(plugin,'OdyGrade.drx'))&&fs.existsSync(path.join(plugin,'manifest.xml')));
 assert.equal(rd(path.join(lut,'OdyFilm.dctl')),'v1');
 assert.ok(!fs.existsSync(bk),'no backup on a clean install');
 // second install backs up the old plugin and DCTL
 w(path.join(pkg,id,'OdyFilm.dctl'),'v2');w(path.join(lut,'a.cube'),'cube');
 r=run('Install.ps1',[...A,'-TestSkipResolveCheck']);assert.equal(r.status,0,r.stdout+r.stderr);
 const b=fs.readdirSync(bk);assert.equal(b.length,1);assert.match(b[0],/^resolve-backup-\d{8}-\d{6}$/);
 assert.equal(rd(path.join(bk,b[0],'OdyFilm.dctl')),'v1');assert.ok(fs.existsSync(path.join(bk,b[0],id,'manifest.xml')));
 assert.equal(rd(path.join(lut,'OdyFilm.dctl')),'v2');
 // missing SDK node => refuses, changes nothing
 const bad=path.join(t,'NoSdk');r=run('Install.ps1',['-ResolveSupport',bad,'-BackupRoot',bk,'-PackageRoot',pkg,'-TestSkipResolveCheck']);
 assert.notEqual(r.status,0);assert.ok(!fs.existsSync(bad));
 // uninstall keeps .cube by default
 r=run('Uninstall.ps1',['-ResolveSupport',sup,'-Yes','-TestSkipResolveCheck']);assert.equal(r.status,0,r.stdout+r.stderr);
 assert.ok(!fs.existsSync(plugin)&&!fs.existsSync(path.join(lut,'OdyFilm.dctl')));
 assert.ok(fs.existsSync(path.join(lut,'a.cube')),'cube survives');
 // cube deleted only on request; empty folder then removed
 r=run('Uninstall.ps1',['-ResolveSupport',sup,'-Yes','-DeleteLuts','-TestSkipResolveCheck']);assert.equal(r.status,0,r.stdout+r.stderr);
 assert.ok(!fs.existsSync(lut));
 // nothing else touched
 assert.equal(rd(path.join(sup,'LUT','Other','keep.cube')),'other');assert.ok(fs.existsSync(path.join(sup,'Workflow Integration Plugins','other.plugin','x')));
 assert.ok(fs.existsSync(path.join(sup,'Developer','Workflow Integrations','Examples','SamplePlugin','WorkflowIntegration.node')));
 fs.rmSync(t,{recursive:true,force:true});
});
