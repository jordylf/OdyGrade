'use strict';
// Pins the panel's DOM contract (ids src/app.js relies on) and the readability/responsive rules.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8');
const css=fs.readFileSync(path.resolve(__dirname,'../src/style.css'),'utf8');
const ids=('host loadRecipe saveRecipe looks demo sourceInfo sourceDrop sourceCanvas sourceEmpty sourceTag shotControls previousFrame '+
 'shotFrame nextFrame shotHelp capture auto sourceProfile profileHelp referenceDrop referenceCanvas referenceEmpty referenceTag match '+
 'resultInfo viewer resultCanvas resultEmpty viewerLabel graded before split renderTime exportPng splitControl wipe gradeTitle '+
 'gradeDescription gradeChip lutSize exportLut applyNative exportNative status reset stock colorControls filmControls ratio gauge '+
 'format perfs sourceInput referenceInput recipeInput').split(' ');
const count=id=>html.split('id="'+id+'"').length-1;
test('every existing id survives exactly once',()=>{for(const id of ids)assert.equal(count(id),1,id);});
test('action bar holds the main actions',()=>{
 const start=html.indexOf('id="actionBar"');assert.ok(start>0,'actionBar');
 const bar=html.slice(start,html.indexOf('</footer>',start));
 for(const id of ['applyNative','exportLut','exportNative','status'])assert.ok(bar.includes('id="'+id+'"'),id);
});
test('steps are foldable details with status',()=>{
 for(const id of ['stepFrame','stepReference','stepAdjust'])assert.match(html,new RegExp('<details[^>]*id="'+id+'"'));
 for(const id of ['stepFrameState','stepReferenceState'])assert.equal(count(id),1,id);
});
test('text is readable (no font below 11px)',()=>{
 const sizes=[...css.matchAll(/font(?:-size)?:[^;}]*?(\d+(?:\.\d+)?)px/g)].map(m=>Number(m[1]));
 assert.ok(sizes.length>0);for(const s of sizes)assert.ok(s>=11,'font '+s+'px');
});
test('responsive breakpoints for medium and wide panels',()=>{
 assert.ok(css.includes('@media(min-width:640px)'));assert.ok(css.includes('@media(min-width:1100px)'));
 // short docks: the sticky preview must not cover the steps; medium preview row must be able to shrink
 assert.ok(css.includes('@media(max-height:699px){.preview-col{position:static}}'));
 assert.ok(css.includes('grid-template-rows:minmax(0,auto) minmax(140px,1fr)'));
});
test('no buttons nested inside a step summary',()=>{
 for(const m of html.matchAll(/<summary>([\s\S]*?)<\/summary>/g))assert.ok(!m[1].includes('<button'),m[1]);
});
test('shifter section has 8 hue and sat sliders with the brief ranges',()=>{
 const start=html.indexOf('id="shifterControls"');assert.ok(start>0,'shifterControls');
 assert.match(html.slice(html.lastIndexOf('<details',start),start),/<summary>[^<]*Shifter/);
 for(let i=0;i<8;i++){
  assert.match(html,new RegExp('id="shiftHue'+i+'"[^>]*min="-0.5"[^>]*max="0.5"[^>]*step="0.01"'));
  assert.match(html,new RegExp('id="shiftSat'+i+'"[^>]*min="-1"[^>]*max="1"[^>]*step="0.01"'));
 }
});
test('panel loads live-apply and carries the Resolve controls',()=>{
 assert.ok(html.indexOf('src/live-apply.js')>0&&html.indexOf('src/live-apply.js')<html.indexOf('src/app.js'));
 for(const id of ['filmGuide','filmNodeOn','shifterControls'])assert.equal(count(id),1,id);
 const shiftCss=css.slice(css.indexOf('.shifter{'));assert.ok(shiftCss.includes('.shift-row'));
 assert.ok(!/#[0-9a-f]{3,8}/i.test(shiftCss),'shifter CSS uses variables, no hex colours');
});
test('shifter values survive a recipe round trip',()=>{
 const E=require('../src/engine.js'),s=E.settings();
 s.shifter=s.shifter.map((p,i)=>[i/20-.2,i/10-.35]);
 const back=E.parse(E.serialize(null,s,{})).settings.shifter;
 assert.deepEqual(back.map(p=>p.map(x=>+x.toFixed(6))),s.shifter.map(p=>p.map(x=>+x.toFixed(6))));
});
// sync() writes every settings key into a slider; a key without one threw at panel start (0.6.0 in After Effects).
test('every engine setting has a panel slider or is skipped by sync()',()=>{
 const app=fs.readFileSync(path.resolve(__dirname,'../src/app.js'),'utf8');
 const sliders=[...app.slice(app.indexOf('function controls'),app.indexOf('function syncShifter')).matchAll(/\["(\w+)","/g)].map(m=>m[1]);
 const syncLine=app.slice(app.indexOf('function sync()'));const skipped=[...syncLine.slice(0,syncLine.indexOf('syncControl')).matchAll(/k!=="(\w+)"/g)].map(m=>m[1]);
 for(const k of Object.keys(require('../src/engine.js').settings()))assert.ok(sliders.includes(k)||skipped.includes(k),k+' has no slider and is not skipped');
});
