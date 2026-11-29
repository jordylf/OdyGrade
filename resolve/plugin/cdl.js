'use strict';
// Pure CDL builders for the Balance and Skin nodes. Numbers are 6-decimal strings; NodeIndex as given.
const f=n=>n.toFixed(6),tri=a=>a.map(f).join(' ');
function balance(index,{exposure,contrast,temperature,tint,saturation}){
 const g=2**exposure*0.435**(1/contrast-1); // pivot 0.435
 return {NodeIndex:index,Slope:tri([g*(1+0.1*temperature),g*(1-0.1*tint),g*(1-0.1*temperature)]),
  Offset:'0 0 0',Power:tri([contrast,contrast,contrast]),Saturation:f(saturation)};
}
function skin(index,tone){
 return {NodeIndex:index,Slope:tri([1+0.08*tone,1,1-0.08*tone]),Offset:'0 0 0',Power:'1 1 1',Saturation:f(1+0.25*tone)};
}
module.exports={balance,skin};
