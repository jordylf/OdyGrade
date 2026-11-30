/* OdyGrade Resolve panel: wiring and Create Grade flow. Pure state mapping lives in model.js. */
(function(){
"use strict";
var B=window.OdyBridge,E=window.OdyColor,LA=window.OdyLiveApply,M=window.OdyResolveModel;
var BALANCE=["exposure","contrast","temperature","tint","saturation"],LUT=["highlights","shadows","filmLook"];
var SW={nr:"swNR",glow:"swGlow",film:"swFilm"};
var $=function(id){return document.getElementById(id);};
var s=M.defaults(),ref=null,model=null,pinned=false,busy=false,warn="",shotSwitches=null,sws={nr:null,glow:null,film:null};

function status(msg,err){var el=$("status");el.textContent=msg+(warn?"\n"+warn:"");el.classList.toggle("error",!!err);}
function fail(e){status(e&&e.message?e.message:String(e),true);}
function buttons(){$("create").disabled=busy||!ref;$("restore").disabled=busy;$("beforeAfter").disabled=busy;$("swNR").disabled=$("swGlow").disabled=$("swFilm").disabled=busy;}
function resetBeforeAfter(){$("beforeAfter").setAttribute("aria-pressed","false");}
function page(name){$("pageMatch").hidden=name!=="match";$("pageGrade").hidden=name!=="grade";}
function option(sel,value,label){var o=document.createElement("option");o.value=value;o.textContent=label;sel.appendChild(o);}

// Each kind of control has its own scheduler; errors land in the status line.
function quiet(fn){return function(p){return Promise.resolve().then(function(){return fn(p);}).catch(fail);};}
var balance=LA.createScheduler(quiet(function(v){return B.setBalance(v);}),30);
var skin=LA.createScheduler(quiet(function(v){return B.setSkinTone(v);}),30);
var lut=LA.createScheduler(quiet(function(p){return B.applyGrade(E.cube(p.model,p.settings,33));}),150);
// The LUT keeps the profile the model was fitted with; a new profile takes effect on the next Create Grade.
function lutFor(m){return Object.assign(M.lutSettings(s),{inputProfile:m.inputProfile});}
function ready(){if(pinned&&model)return true;if(model||!$("pageGrade").hidden)status("Press Create Grade first.",true);return false;}
function applyBalance(){if(ready())balance.schedule(M.balanceValues(s));}
function applySkin(){if(ready())skin.schedule(s.skinTone);}
function applyLut(){if(ready())lut.schedule({model:model,settings:lutFor(model)});}
function flushAll(){return Promise.all([balance.flush(),skin.flush(),lut.flush()]);}

// Images: decode to ImageData via canvas (same pattern as src/app.js).
function loadImage(url){
 return new Promise(function(resolve,reject){var img=new Image();
  img.onload=function(){if(img.naturalWidth*img.naturalHeight>40000000)return reject(Error("Use a still image up to 40 megapixels."));resolve(img);};
  img.onerror=function(){reject(Error("Cannot decode this image. Use PNG or JPG."));};img.src=url;});
}
function pixels(img,maxSize){
 var w=img.naturalWidth,h=img.naturalHeight,scale=Math.min(1,maxSize/w,maxSize*.625/h),c=document.createElement("canvas");
 c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale));
 var ctx=c.getContext("2d");ctx.drawImage(img,0,0,c.width,c.height);return ctx.getImageData(0,0,c.width,c.height);
}

function out(id){var o=$(id).parentElement.querySelector("output");if(o)o.textContent=Number($(id).value).toFixed(2);}
function sync(){
 BALANCE.concat(LUT,["skinTone"]).forEach(function(k){$(k).value=s[k];out(k);});
 $("strength").value=$("strengthValue").value=s.strength;$("filmStock").value=s.stock;
 $("separateSkin").checked=s.separateSkin;$("protectSkin").checked=s.protectSkin;
 $("band").value=String(s.band);$("shiftHue").value=s.shifter[s.band][0];$("shiftSat").value=s.shifter[s.band][1];out("shiftHue");out("shiftSat");
}
function showSwitches(v){sws=Object.assign({},v);Object.keys(SW).forEach(function(k){var b=$(SW[k]);b.indeterminate=v[k]===null;b.checked=v[k]===true;});}
function progress(p){
 $("progress").hidden=false;$("progressPct").textContent=p+"%";$("progressBar").style.width=p+"%";
 return new Promise(function(r){setTimeout(r,16);}); // let the overlay paint between steps
}

async function create(){
 if(busy||!ref)return;
 busy=true;buttons();
 var fitted,cubeText;shotSwitches=null;
 try{
  if($("beforeAfter").getAttribute("aria-pressed")==="true")await B.setEnabled(true); // Before is per clip: show the grade again first
  resetBeforeAfter();
  var r=await LA.createGrade({bridge:B,confirm:function(){return B.confirm();},
   setPinned:function(v){pinned=v;},flush:flushAll,
   fit:async function(){
    await progress(10);
    var shot=await B.capture();shotSwitches=shot.switches;var frame=pixels(await loadImage(shot.dataUrl),512);await progress(40);
    fitted=E.fit(frame,ref,Object.assign(M.lutSettings(s),M.fitOptions(s)));await progress(70);
    cubeText=E.cube(fitted,lutFor(fitted),33);await progress(90);
   },
   apply:async function(){
    await B.applyGrade(cubeText);await B.setBalance(M.balanceValues(s));await B.setSkinTone(s.skinTone);
    model=fitted;await progress(100);
   }});
  if(r.cancelled){status("Cancelled. The clip's grade was not changed.");return;}
  // No re-pin: the playhead may have moved during the fit. Use the clip createGrade pinned.
  showSwitches(r.replaced?{nr:false,glow:false,film:true}:(shotSwitches||r.clip.switches));
  status(["Grade created on "+r.clip.clipName+"."].concat(fitted.warnings||[]).join(" "));
  $("toGrade").hidden=false;page("grade");
 }catch(e){fail(e);}
 finally{
  busy=false;$("progress").hidden=true;buttons();
  if(!pinned){$("toGrade").hidden=true;page("match");} // cancelled or failed: no live grade to edit
 }
}

// Match page
M.CAMERAS.forEach(function(c,i){option($("brand"),i,c.brand);});
function fillProfiles(){var sel=$("profile");sel.textContent="";M.CAMERAS[$("brand").value].profiles.forEach(function(p){option(sel,p.id,p.label);});}
$("brand").value=String(Math.max(0,M.CAMERAS.findIndex(function(c){return c.profiles.some(function(p){return p.id===s.profile;});})));
fillProfiles();$("profile").value=s.profile;
$("brand").addEventListener("change",function(){fillProfiles();s.profile=$("profile").value;});
$("profile").addEventListener("change",function(){s.profile=this.value;if(model)status("Press Create Grade to use the new camera profile.");});
$("ref").addEventListener("change",async function(){
 var f=this.files[0];if(!f)return;
 var url=URL.createObjectURL(f);
 try{ref=pixels(await loadImage(url),960);$("refName").textContent=f.name;status("Reference loaded. Put the playhead on a clip and press Create Grade.");}
 catch(e){ref=null;$("refName").textContent="No reference chosen";fail(e);}
 finally{URL.revokeObjectURL(url);buttons();}
});
function setStrength(v){v=Math.max(0,Math.min(100,Math.round(Number(v)||0)));s.strength=v;$("strength").value=$("strengthValue").value=v;applyLut();}
$("strength").addEventListener("input",function(){setStrength(this.value);});
$("strengthValue").addEventListener("change",function(){setStrength(this.value);});
$("separateSkin").addEventListener("change",function(){s.separateSkin=this.checked;if(model)status("Press Create Grade to match skin again.");});
$("protectSkin").addEventListener("change",function(){s.protectSkin=this.checked;applyLut();});
$("create").addEventListener("click",create);
$("restore").addEventListener("click",async function(){
 if(busy)return;
 var was=pinned;busy=true;buttons();
 try{pinned=false;await flushAll();await B.restoreOriginal();
  model=null;$("toGrade").hidden=true;showSwitches({nr:null,glow:null,film:null});resetBeforeAfter();status("Original grade restored.");}
 catch(e){pinned=was;fail(e);}
 finally{busy=false;buttons();}
});
$("toGrade").addEventListener("click",function(){page("grade");});

// Grade page
E.SHIFTER_COLORS.forEach(function(c,i){option($("band"),i,c.charAt(0).toUpperCase()+c.slice(1));});
function bind(k,apply){$(k).addEventListener("input",function(){s[k]=Number(this.value);out(k);apply();});}
BALANCE.forEach(function(k){bind(k,applyBalance);});
LUT.forEach(function(k){bind(k,applyLut);});
bind("skinTone",applySkin);
Object.keys(E.STOCKS).forEach(function(k){if(k!=="none")option($("filmStock"),k,E.STOCKS[k].name);});
$("filmStock").addEventListener("change",function(){s.stock=this.value;applyLut();});
$("band").addEventListener("change",function(){s.band=Number(this.value);sync();});
["shiftHue","shiftSat"].forEach(function(id,j){$(id).addEventListener("input",function(){s.shifter[s.band][j]=Number(this.value);out(id);applyLut();});});
Object.keys(SW).forEach(function(k){$(SW[k]).addEventListener("change",function(){
 if(busy)return;
 var on=this.checked;
 B.setSwitch(k,on).then(function(){sws[k]=on;}).catch(function(e){showSwitches(sws);fail(e);});
});});
$("beforeAfter").addEventListener("click",function(){
 if(busy)return;
 var btn=this,before=btn.getAttribute("aria-pressed")!=="true";
 B.setEnabled(!before).then(function(){btn.setAttribute("aria-pressed",String(before));
  status(before?"Before: OdyGrade nodes are off.":"After: OdyGrade nodes are on.");}).catch(fail);
});
$("still").addEventListener("click",function(){B.saveStill().then(function(){status("Still saved to the current gallery album.");}).catch(fail);});
$("reset").addEventListener("click",function(){
 // Grade page back to defaults; the Match page choices stay.
 s=Object.assign(M.defaults(),{profile:s.profile,strength:s.strength,separateSkin:s.separateSkin,protectSkin:s.protectSkin});
 sync();applyBalance();applySkin();applyLut();status("Grade controls reset.");
});
$("toMatch").addEventListener("click",function(){page("match");});

sync();buttons();
if(!B.available)status("Open this panel in DaVinci Resolve to use it.",true);
else B.info().then(function(x){
 $("host").textContent=x.name+" "+x.version;
 if(x.colorScience!=="davinciYRGB")warn="This project uses "+x.colorScience+" colour management; OdyGrade expects DaVinci YRGB. Grades may look wrong.";
 status("Connected. Choose a reference image to start.");
}).catch(fail);
})();
