/* Resolve transport: same surface as src/bridge.js. capture() resolves {path} (PNG file path, decoded by the panel as file:///); save() resolves {path} or {cancelled:true}. */
window.OdyBridge=(function(){
 var r=window.odyResolve;
 function call(name,args){
  if(!r)return Promise.reject(Error("Open this panel in DaVinci Resolve to use this action."));
  return r[name].apply(r,args||[]);
 }
 return {available:!!r,kind:"resolve",
  info:function(){return call("info");},
  capture:function(){return call("capture");},
  save:function(text,kind){return call("save",[text,kind]);},
  pin:function(){return call("pin");},
  ensureNodes:function(confirmed){return call("ensureNodes",[!!confirmed]);},
  applyGrade:function(cubeText){return call("applyGrade",[cubeText]);},
  setEnabled:function(on){return call("setEnabled",[!!on]);}};
})();
