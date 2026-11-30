/* Resolve transport: same surface as src/bridge.js. capture() resolves {dataUrl}; save() resolves {path} or {cancelled:true}.
   Main replies {ok,value}|{ok:false,error}; unwrapped here so rejections carry the plain host message. */
window.OdyBridge=(function(){
 var r=window.odyResolve;
 function call(name,args){
  if(!r)return Promise.reject(Error("Open this panel in DaVinci Resolve to use this action."));
  return r[name].apply(r,args||[]).then(function(x){
   if(!x||!x.ok)throw Error((x&&x.error)||"Resolve operation failed");
   return x.value;
  });
 }
 return {available:!!r,kind:"resolve",
  info:function(){return call("info");},
  capture:function(){return call("capture");},
  save:function(text,kind){return call("save",[text,kind]);},
  pin:function(){return call("pin");},
  confirm:function(){return call("confirm");},
  ensureNodes:function(confirmed){return call("ensureNodes",[!!confirmed]);},
  applyGrade:function(cubeText){return call("applyGrade",[cubeText]);},
  setEnabled:function(on){return call("setEnabled",[!!on]);},
  setBalance:function(values){return call("setBalance",[values]);},
  setSkinTone:function(tone){return call("setSkinTone",[tone]);},
  setSwitch:function(name,on){return call("setSwitch",[name,!!on]);},
  restoreOriginal:function(){return call("restoreOriginal");},
  saveStill:function(){return call("saveStill");},
  apply:function(){return Promise.reject(Error("In Resolve, use Create Grade."));}};
})();
