(function(root,factory){var api=factory();if(typeof module==="object"&&module.exports&&typeof window==='undefined'&&typeof importScripts==='undefined')module.exports=api;else root.OdyResolveModel=api;})(typeof window!=="undefined"?window:this,function(){
"use strict";
// Pure panel state -> engine settings. Camera list uses only ids present in CM.PROFILES.
function p(id,label){return {id:id,label:label};}
var CAMERAS=[
 {brand:"Standard",profiles:[p("srgb","Rec.709 / sRGB"),p("rec709-gamma24","Rec.709 gamma 2.4"),p("hlg-rec2020","HLG"),p("pq-rec2020","PQ")]},
 {brand:"Sony",profiles:[p("sony-slog3-sgamut3cine","S-Log3 / S-Gamut3.Cine")]},
 {brand:"Panasonic",profiles:[p("panasonic-vlog-vgamut","V-Log / V-Gamut")]},
 {brand:"Canon",profiles:[p("canon-clog3-cinemagamut","C-Log3 / Cinema Gamut")]},
 {brand:"Fujifilm",profiles:[p("fujifilm-flog-fgamut","F-Log / F-Gamut")]},
 {brand:"DJI",profiles:[p("dji-dlog-dgamut","D-Log / D-Gamut")]},
 {brand:"Apple",profiles:[p("apple-log-rec2020","Apple Log")]},
 {brand:"Blackmagic",profiles:[p("blackmagic-film5-wg5","Film Gen 5")]},
 {brand:"ARRI",profiles:[p("arri-logc3-awg3","LogC3 / AWG3")]}
];
function defaults(){
 return {profile:"srgb",strength:70,separateSkin:true,protectSkin:true,
  exposure:0,highlights:0,shadows:0,contrast:1,temperature:0,tint:0,saturation:1,
  band:0,shifter:[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]],skinTone:0,filmLook:0,look:"neutral",stock:"print"};
}
// The Balance five live only in the CDL, so the LUT is built neutral for them.
function lutSettings(s){
 return {strength:s.strength/100,preserveSkin:s.protectSkin?0.65:0,inputProfile:s.profile,
  highlights:s.highlights,shadows:s.shadows,shifter:s.shifter,look:s.look,stock:s.stock,stockAmount:s.filmLook,
  exposure:0,contrast:1,temperature:0,tint:0,saturation:1};
}
function balanceValues(s){return {exposure:s.exposure,contrast:s.contrast,temperature:s.temperature,tint:s.tint,saturation:s.saturation};}
function fitOptions(s){return {separateSkin:s.separateSkin};}
return {CAMERAS:CAMERAS,defaults:defaults,lutSettings:lutSettings,balanceValues:balanceValues,fitOptions:fitOptions};
});
