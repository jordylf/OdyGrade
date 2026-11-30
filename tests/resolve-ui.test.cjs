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
test('confirm is a native OdyGrade dialog from main, not window.confirm',()=>{
 const js=read(path.join(ui,'ui.js')),main=read(path.join(plugin,'main.js'));
 assert.ok(!js.includes('window.confirm'));assert.ok(js.includes('B.confirm('));
 assert.ok(main.includes("app.setName('OdyGrade')"));
 assert.ok(main.includes("title: 'OdyGrade'")&&main.includes('showMessageBox'));
 assert.ok(main.includes("Your current grade is saved and can be restored."));
 assert.ok(read(path.join(plugin,'preload.js')).includes('ody:confirm')&&read(path.join(plugin,'resolve-bridge.js')).includes('"confirm"'));
});
test('switches and Before/After are blocked while Create Grade runs',()=>{
 const js=read(path.join(ui,'ui.js'));
 assert.ok(/function buttons\(\)\{[^}]*beforeAfter[^}]*swNR/.test(js),'buttons() disables them');
 assert.ok(/\$\("beforeAfter"\)\.addEventListener\("click",function\(\)\{\s*if\(busy\)return;/.test(js));
 assert.ok(/addEventListener\("change",function\(\)\{\s*if\(busy\)return;/.test(js));
});
test('Before/After button state resets after create and restore',()=>{
 const js=read(path.join(ui,'ui.js'));
 assert.ok(js.includes('function resetBeforeAfter'));
 assert.ok((js.match(/resetBeforeAfter\(/g)||[]).length>=3);
});
test('Create Grade shows the switch states the host actually set',()=>{
 const js=read(path.join(ui,'ui.js'));
 assert.ok(js.includes('shot.switches'));
});
test('grade controls without a pinned grade say so instead of doing nothing',()=>{
 const js=read(path.join(ui,'ui.js'));
 assert.ok(js.includes('Press Create Grade first.'));
 assert.ok(!/await B\.pin\(\)/.test(js),'no re-pin after Create Grade');
});
