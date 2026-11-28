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

const crypto=require('node:crypto'),vm=require('node:vm'),os=require('node:os');
const SAMPLE='C:/ProgramData/Blackmagic Design/DaVinci Resolve/Support/Developer/Workflow Integrations/Examples/SamplePlugin/WorkflowIntegration.node';
const sha=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const sdkOk=fs.existsSync(SAMPLE);
test('staged node is the SamplePlugin build',{skip:!sdkOk&&'SDK absent'},()=>{
 cp.execFileSync(process.execPath,[path.join(root,'tools','resolve.cjs')],{cwd:root,stdio:'pipe'});
 assert.equal(sha(path.join(stage,'WorkflowIntegration.node')),sha(SAMPLE));
});
test('staged manifest and package carry root version',{skip:!sdkOk&&'SDK absent'},()=>{
 cp.execFileSync(process.execPath,[path.join(root,'tools','resolve.cjs')],{cwd:root,stdio:'pipe'});
 const v=require('../package.json').version;
 assert.ok(fs.readFileSync(path.join(stage,'manifest.xml'),'utf8').includes('<Version>'+v+'</Version>'));
 assert.equal(JSON.parse(fs.readFileSync(path.join(stage,'package.json'),'utf8')).version,v);
});
test('validators reject bad input and accept a valid cube',()=>{
 const v=require('../resolve/plugin/validate.js');
 const bad=(f,...a)=>assert.throws(()=>f(...a),/Invalid request/);
 bad(v.checkCube,123);bad(v.checkCube,'#'+'x'.repeat(8*1024*1024));bad(v.checkCube,'hello world');
 bad(v.checkBool,'yes','on');bad(v.checkBool,1,'confirmed');
 bad(v.checkKind,'../x');bad(v.checkKind,'');bad(v.checkKind,7);
 assert.equal(v.checkCube('# c\nLUT_3D_SIZE 2\n'),'# c\nLUT_3D_SIZE 2\n');
 assert.equal(v.checkBool(true,'on'),true);assert.equal(v.checkKind('cube'),'cube');
});
test('pngDataUrl returns a data URL and always deletes the file',async()=>{
 const v=require('../resolve/plugin/validate.js'),f=path.join(os.tmpdir(),'ody-t-'+Date.now()+'.png');
 fs.writeFileSync(f,Buffer.from([1,2,3]));
 assert.equal(await v.pngDataUrl(f),'data:image/png;base64,AQID');assert.ok(!fs.existsSync(f));
 await assert.rejects(()=>v.pngDataUrl(f));
});
function loadBridge(r){const w={odyResolve:r};vm.runInNewContext(fs.readFileSync(path.join(root,'resolve','plugin','resolve-bridge.js'),'utf8'),{window:w,Promise,Error});return w.OdyBridge;}
test('bridge unwraps IPC results and apply is refused',async()=>{
 const b=loadBridge({info:async()=>({ok:true,value:{name:'R'}}),pin:async()=>({ok:false,error:'Open the Color page.'})});
 assert.deepEqual(await b.info(),{name:'R'});
 await assert.rejects(b.pin(),e=>e.message==='Open the Color page.');
 await assert.rejects(b.apply({},{}),e=>e.message==='In Resolve, use Create Grade.');
});
test('main.js navigation, sender and init hardening',()=>{
 const m=fs.readFileSync(path.join(root,'resolve','plugin','main.js'),'utf8');
 for(const s of ['will-navigate','setWindowOpenHandler','senderFrame','ok: false','resolvePromise'])assert.ok(m.includes(s),s);
});
test('which validator, bridge and IPC carry the film-only toggle',async()=>{
 const v=require('../resolve/plugin/validate.js');
 assert.equal(v.checkWhich('all'),'all');assert.equal(v.checkWhich('film'),'film');
 for(const w of ['match',1,undefined,null,''])assert.throws(()=>v.checkWhich(w),/Invalid request/);
 let got;const b=loadBridge({setEnabled:async(...a)=>{got=a;return {ok:true,value:{ok:true}};}});
 await b.setEnabled(false,'film');assert.deepEqual(got,[false,'film']);
 await b.setEnabled(true);assert.deepEqual(got,[true,'all']);
 const rp=n=>fs.readFileSync(path.join(root,'resolve','plugin',n),'utf8');
 assert.ok(rp('preload.js').includes("(on, which) => ipcRenderer.invoke('ody:setEnabled', on, which)"));
 assert.ok(rp('main.js').includes('v.checkWhich('));
});
