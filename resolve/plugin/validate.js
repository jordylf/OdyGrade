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
function checkWhich(w){if(w!=='all'&&w!=='film')bad('which must be "all" or "film"');return w;}
function checkText(t){if(typeof t!=='string'||t.length>=MAX)bad('text must be a string under 8 MB');return t;}
function checkKind(k){if(typeof k!=='string'||!/^[a-z0-9]{1,8}$/i.test(k))bad('kind must be a short file extension');return k;}
// Reads the exported PNG as a data URL and deletes it, even when reading fails.
async function pngDataUrl(file){
 try{return 'data:image/png;base64,'+(await fs.promises.readFile(file)).toString('base64');}
 finally{try{fs.rmSync(file,{force:true});}catch(e){}}
}
module.exports={checkCube,checkBool,checkWhich,checkText,checkKind,pngDataUrl};
