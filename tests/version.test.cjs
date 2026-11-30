'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
test('panel, core and Adobe effect all carry the package.json version',()=>{
 const v=require('../package.json').version,[a,b,c]=v.split('.').map(Number);
 const m=read('CSXS/manifest.xml');
 assert.match(m,new RegExp('ExtensionBundleVersion="'+v+'"'));assert.match(m,new RegExp('panel" Version="'+v+'"'));
 assert.match(read('native/CMakeLists.txt'),new RegExp('VERSION '+v+' LANGUAGES'));
 assert.ok(read('native/adobe/adapter.cpp').includes('PF_VERSION('+a+','+b+','+c+',PF_Stage_RELEASE,0)'),'adapter my_version');
 // AE compares the PiPL version with my_version: PF_VERSION packs vers<<19|subvers<<15|bugfix<<11|stage<<9|build.
 const pipl=(a<<19)|(b<<15)|(c<<11)|(3<<9);
 assert.ok(read('native/adobe/OdyGradePiPL.r').includes('AE_Effect_Version { '+pipl+' }'),'PiPL version '+pipl);
});
test('Resolve build version is above the released 0.5.4 and its plugin files agree',()=>{
 const v=require('../package.json').resolveVersion;assert.ok(v&&v!=='0.5.4');
 assert.ok(read('resolve/plugin/manifest.xml').includes('<Version>'+v+'</Version>'));
 assert.equal(JSON.parse(read('resolve/plugin/package.json')).version,v);
});
test('Resolve installer README describes the seven-node, two-page build',()=>{
 const t=read('resolve/installer/README.txt');
 for(const w of ['seven','Match page','Grade page','Restore original','Save still','OdyGrade NR','OdyGrade Glow'])assert.ok(t.includes(w),w);
 assert.ok(!t.includes('two nodes'));
});
