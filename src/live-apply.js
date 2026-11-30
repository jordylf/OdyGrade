(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports&&typeof window==='undefined'&&typeof importScripts==='undefined')module.exports=api;else root.OdyLiveApply=api;})(typeof window!=="undefined"?window:this,function(){
"use strict";
// Debounced single-flight scheduler: schedule(p) waits delayMs of quiet, then calls applyFn(latest p).
// One applyFn call runs at a time; a request made meanwhile replaces any queued one and runs after it.
// flush() resolves when nothing is queued or running; it rejects with the first error since the last flush.
function createScheduler(applyFn,delayMs,timers){
 var t=timers||{setTimeout:function(f,d){return setTimeout(f,d);},clearTimeout:function(i){clearTimeout(i);}};
 var timer=null,queued=false,payload,running=null,error=null;
 function fire(){
  timer=null;
  if(running)return;
  var p=payload;queued=false;
  var r;try{r=Promise.resolve(applyFn(p));}catch(e){r=Promise.reject(e);}
  running=r.catch(function(e){if(!error)error=e;}).then(function(){
   running=null;if(queued&&!timer)timer=t.setTimeout(fire,delayMs);
  });
 }
 function schedule(p){payload=p;queued=true;if(timer!==null)t.clearTimeout(timer);timer=t.setTimeout(fire,delayMs);}
 async function flush(){
  while(timer!==null||running){
   if(timer!==null){t.clearTimeout(timer);fire();}
   if(running)await running;
  }
  var e=error;error=null;if(e)throw e;
 }
 return {schedule:schedule,flush:flush};
}
// Create Grade sequencing for Resolve. o: {bridge,message,confirm,setPinned,flush,fit,apply}; message is the confirm text.
// The panel is unpinned (and queued applies drained) before the host is re-pinned, and pinned
// again only after nodes exist and the first apply succeeded; any failure leaves it unpinned.
// Resolves {cancelled:false,clip,replaced}: clip is the pin result (never re-pinned), replaced is true
// when the template replaced the clip's grade (host switch defaults then apply).
async function createGrade(o){
 o.setPinned(false);await o.flush();
 var clip=await o.bridge.pin();
 var r=await o.bridge.ensureNodes(false);
 if(r.needsConfirm){
  if(!(await o.confirm(o.message)))return {cancelled:true};
  await o.bridge.ensureNodes(true);
 }
 await o.fit();await o.apply();o.setPinned(true);
 return {cancelled:false,clip:clip,replaced:!!r.needsConfirm};
}
return {createScheduler:createScheduler,createGrade:createGrade};
});
