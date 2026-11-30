'use strict';
// Static checks on the Resolve panel (resolve/plugin/ui/). Reads files only.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),plugin=path.join(root,'resolve','plugin'),ui=path.join(plugin,'ui');
const read=f=>fs.readFileSync(f,'utf8');
const ids=('ref refName brand profile strength separateSkin protectSkin create progress progressPct status restore toGrade '+
 'exposure highlights shadows contrast temperature tint saturation band shiftHue shiftSat skinTone filmLook filmStock '+
 'swNR swGlow swFilm beforeAfter still reset toMatch').split(' ');
test('panel has every control id listed in the plan',()=>{
 const html=read(path.join(ui,'index.html'));
 for(const id of ids)assert.equal(html.split('id="'+id+'"').length-1,1,id);
 assert.match(html,/id="ref"[^>]*accept="\.jpg,\.jpeg,\.png"/);
 for(const s of ['../src/engine.js','../src/color-management.js','../src/live-apply.js','../resolve-bridge.js','model.js','ui.js','ui.css'])assert.ok(html.includes(s),s);
 assert.ok(!html.includes('app.js')&&!html.includes('src/bridge.js'),'old panel scripts');
});
test('no third-party product names',()=>{
 const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
 for(const f of walk(plugin))assert.doesNotMatch(read(f),/Pocket|Sotoi|PG_|CopyCat/i,f);
});
test('ui.css has no hex colours outside a :root block that reuses src/style.css variables',()=>{
 const css=read(path.join(ui,'ui.css')),base=read(path.join(root,'src','style.css'));
 const vars=s=>Object.fromEntries([...s.matchAll(/(--[\w-]+)\s*:\s*([^;}]+)/g)].map(m=>[m[1],m[2].trim()]));
 const baseVars=vars(base.match(/:root\{[^}]*\}/)[0]);
 const block=(css.match(/:root\{[^}]*\}/)||[''])[0];
 for(const [k,v] of Object.entries(vars(block)))assert.equal(baseVars[k],v,k);
 assert.doesNotMatch(css.replace(block,''),/#[0-9a-f]{3,8}\b/i);
});
test('confirm message mentions restore',()=>{
 const js=read(path.join(ui,'ui.js'));
 assert.ok(js.includes("OdyGrade will replace this clip's grade with its seven nodes. Your current grade is saved and can be restored. Continue?"));
});
test('grade controls without a pinned grade say so instead of doing nothing',()=>{
 const js=read(path.join(ui,'ui.js'));
 assert.ok(js.includes('Press Create Grade first.'));
 assert.ok(!/await B\.pin\(\)/.test(js),'no re-pin after Create Grade');
});
