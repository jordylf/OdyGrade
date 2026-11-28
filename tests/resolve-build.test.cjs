const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.join(__dirname,'..'),stage=path.join(root,'release','OdyGrade-Resolve','com.odyworks.odygrade.resolve');
const sdk=require('../tools/resolve.cjs').findSdkNode();
test('resolve build stages a runnable plugin',{skip:!sdk&&'Resolve SDK WorkflowIntegration.node not found'},()=>{
 cp.execFileSync(process.execPath,[path.join(root,'tools','resolve.cjs')],{cwd:root,stdio:'pipe'});
 for(const f of ['manifest.xml','main.js','preload.js','resolve-bridge.js','host.js','src/engine.js','OdyFilm.dctl','WorkflowIntegration.node'])assert.ok(fs.existsSync(path.join(stage,f)),f);
 const html=fs.readFileSync(path.join(stage,'index.html'),'utf8');
 assert.ok(html.includes('resolve-bridge.js')&&!html.includes('src/bridge.js'));
 assert.ok(fs.readFileSync(path.join(stage,'main.js'),'utf8').includes('contextIsolation: true'));
 assert.ok(fs.readFileSync(path.join(stage,'manifest.xml'),'utf8').includes('<Id>com.odyworks.odygrade.resolve</Id>'));
});
test('main.js hardening',()=>{
 const m=fs.readFileSync(path.join(root,'resolve','plugin','main.js'),'utf8');
 for(const s of ['contextIsolation: true','sandbox: true','nodeIntegration: false','will-quit','host.cleanup','showSaveDialog'])assert.ok(m.includes(s),s);
});
