'use strict';
// IPC argument validation and capture helper. No Electron import, so tests can require it.
const fs=require('node:fs');
const MAX=8*1024*1024;
const bad=m=>{throw new Error('Invalid request: '+m);};
function checkCube(t){
 if(typeof t!=='string')bad('cubeText must be a string');
 if(t.length>=MAX)bad('cubeText must be under 8 MB');
 if(!/^\s*(#|TITLE\b|LUT_(1D|3D)_SIZE\b|DOMAIN_M(IN|AX)\b)/.test(t))bad('cubeText is not a .cube file');
 return t;
}
function checkBool(v,name){if(typeof v!=='boolean')bad(name+' must be a boolean');return v;}
const inRange=(x,lo,hi,name)=>{if(typeof x!=='number'||!Number.isFinite(x)||x<lo||x>hi)bad(`${name} must be a number from ${lo} to ${hi}`);return x;};
const RANGE={exposure:[-4,4],contrast:[0.5,1.8],temperature:[-1,1],tint:[-1,1],saturation:[0,2]};
function checkBalance(o){
 if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).sort().join()!==Object.keys(RANGE).sort().join())bad('balance needs exactly '+Object.keys(RANGE).join(', '));
 const out={};for(const k of Object.keys(RANGE))out[k]=inRange(o[k],...RANGE[k],k);
 return out;
}
const checkTone=t=>inRange(t,-1,1,'tone');
function checkSwitch(n){if(n!=='nr'&&n!=='glow'&&n!=='film')bad('switch must be nr, glow or film');return n;}
function checkText(t){if(typeof t!=='string'||t.length>=MAX)bad('text must be a string under 8 MB');return t;}
function checkKind(k){if(typeof k!=='string'||!/^[a-z0-9]{1,8}$/i.test(k))bad('kind must be a short file extension');return k;}
// Reads the exported PNG as a data URL and deletes it, even when reading fails.
async function pngDataUrl(file){
 try{return 'data:image/png;base64,'+(await fs.promises.readFile(file)).toString('base64');}
 finally{try{fs.rmSync(file,{force:true});}catch(e){}}
}
module.exports={checkCube,checkBool,checkBalance,checkTone,checkSwitch,checkText,checkKind,pngDataUrl};
