const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const root=path.join(__dirname,'..'),stage=path.join(root,'release','OdyGrade-Resolve','com.odyworks.odygrade.resolve');
const sdk=require('../tools/resolve.cjs').findSdkNode();
test('resolve build stages a runnable plugin',{skip:!sdk&&'Resolve SDK WorkflowIntegration.node not found'},()=>{
 cp.execFileSync(process.execPath,[path.join(root,'tools','resolve.cjs')],{cwd:root,stdio:'pipe'});
 for(const f of ['manifest.xml','main.js','preload.js','resolve-bridge.js','host.js','src/engine.js','OdyFilm.dctl','WorkflowIntegration.node'])assert.ok(fs.existsSync(path.join(stage,f)),f);
 assert.ok(fs.readFileSync(path.join(stage,'main.js'),'utf8').includes('contextIsolation: true'));
 assert.ok(fs.readFileSync(path.join(stage,'manifest.xml'),'utf8').includes('<Id>com.odyworks.odygrade.resolve</Id>'));
});
test('staged plugin has ui/index.html and no root index.html',{skip:!sdk&&'Resolve SDK WorkflowIntegration.node not found'},()=>{
 cp.execFileSync(process.execPath,[path.join(root,'tools','resolve.cjs')],{cwd:root,stdio:'pipe'});
 assert.ok(!fs.existsSync(path.join(stage,'index.html')),'root index.html');
 for(const f of ['ui/index.html','ui/ui.js','ui/ui.css','ui/model.js','src/live-apply.js','src/color-management.js'])assert.ok(fs.existsSync(path.join(stage,f)),f);
 assert.ok(!fs.existsSync(path.join(stage,'src','app.js'))||!fs.readFileSync(path.join(stage,'ui','index.html'),'utf8').includes('app.js'));
 const m=fs.readFileSync(path.join(stage,'main.js'),'utf8');
 assert.ok(m.includes("loadFile('ui/index.html')")&&m.includes('width: 360, height: 760'));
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
 const v=(p=>p.resolveVersion||p.version)(require('../package.json'));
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
test('resolve release zip excludes Blackmagic binary',{skip:!sdkOk&&'SDK absent'},()=>{
 const out=fs.mkdtempSync(path.join(os.tmpdir(),'ody-zip-')),v=(p=>p.resolveVersion||p.version)(require('../package.json')),top='OdyGrade-Resolve-'+v;
 const run=()=>cp.spawnSync(process.execPath,[path.join(root,'tools','release-resolve.cjs'),out],{cwd:root,encoding:'utf8'});
 const r=run();assert.equal(r.status,0,r.stdout+r.stderr);
 const zip=path.join(out,top+'-win64.zip');assert.ok(fs.existsSync(zip));
 const list=cp.execFileSync(path.join(process.env.SystemRoot||'C:/Windows','System32','tar.exe'),['-tf',zip],{encoding:'utf8'}).split(/\r?\n/).filter(Boolean);
 assert.ok(!list.some(f=>/WorkflowIntegration\.node$/.test(f)),'no Blackmagic binary');
 for(const f of ['com.odyworks.odygrade.resolve/manifest.xml','com.odyworks.odygrade.resolve/OdyGrade.drx','OdyFilm.dctl','Install.ps1','Install.cmd','Uninstall.ps1','Uninstall.cmd','README.txt'])assert.ok(list.includes(top+'/'+f),f);
 assert.ok(list.every(f=>f.startsWith(top+'/')),'single top folder');
 assert.notEqual(run().status,0,'refuses to overwrite');
 fs.rmSync(out,{recursive:true,force:true});
});
test('validators reject out-of-range balance, extra keys, bad switch names',()=>{
 const v=require('../resolve/plugin/validate.js'),bad=(f,...a)=>assert.throws(()=>f(...a),/Invalid request/);
 const ok={exposure:0,contrast:1,temperature:0,tint:0,saturation:1};
 assert.deepEqual(v.checkBalance(ok),ok);
 assert.deepEqual(v.checkBalance({exposure:-4,contrast:1.8,temperature:1,tint:-1,saturation:2}),{exposure:-4,contrast:1.8,temperature:1,tint:-1,saturation:2});
 for(const [k,x] of [['exposure',4.01],['exposure',-5],['contrast',0.4],['contrast',1.9],['temperature',1.1],['tint',-1.1],['saturation',-0.1],['saturation',2.1],['exposure','1'],['exposure',NaN],['exposure',Infinity],['tint',null]])bad(v.checkBalance,{...ok,[k]:x});
 bad(v.checkBalance,{...ok,extra:1});bad(v.checkBalance,{exposure:0});bad(v.checkBalance,null);bad(v.checkBalance,[]);bad(v.checkBalance,'x');
 assert.equal(v.checkTone(-1),-1);assert.equal(v.checkTone(1),1);
 for(const t of [1.01,-1.01,'0',NaN,undefined,null])bad(v.checkTone,t);
 for(const n of ['nr','glow','film'])assert.equal(v.checkSwitch(n),n);
 for(const n of ['match','all','','NR',1,undefined,'__proto__'])bad(v.checkSwitch,n);
 assert.equal(v.checkWhich,undefined);
});
test('bridge and IPC carry the new Resolve calls',async()=>{
 const got={};const mk=n=>async(...a)=>{got[n]=a;return {ok:true,value:{ok:true}};};
 const names=['setBalance','setSkinTone','setSwitch','restoreOriginal','saveStill','setEnabled'];
 const b=loadBridge(Object.fromEntries(names.map(n=>[n,mk(n)])));
 const bal={exposure:1,contrast:1,temperature:0,tint:0,saturation:1};
 await b.setBalance(bal);await b.setSkinTone(0.5);await b.setSwitch('nr',1);await b.restoreOriginal();await b.saveStill();await b.setEnabled(false,'film');
 assert.deepEqual(got.setBalance,[bal]);assert.deepEqual(got.setSkinTone,[0.5]);assert.deepEqual(got.setSwitch,['nr',true]);
 assert.deepEqual(got.restoreOriginal,[]);assert.deepEqual(got.saveStill,[]);assert.deepEqual(got.setEnabled,[false]);
 const rp=n=>fs.readFileSync(path.join(root,'resolve','plugin',n),'utf8');
 for(const n of names)assert.ok(rp('preload.js').includes("'ody:"+n+"'"),n);
 const m=rp('main.js');
 for(const s of ['v.checkBalance(','v.checkTone(','v.checkSwitch(','TEMPLATE, v.checkBool(confirmed, \'confirmed\'), TMP_DIR'])assert.ok(m.includes(s),s);
 assert.ok(!m.includes('checkWhich'));
});
