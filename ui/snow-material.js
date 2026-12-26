// Rendering inputs only. No snowpack, trail or surface safety classification.
// Never consume snowfall from beyond the selected hour. Gaps contribute no evidence.
function snowMaterial(h,time,rows,site,date,hour,offset){
 const i=h?.time?.indexOf(time)??-1;
 const read=k=>i>=0?h[k]?.[i]:null;
 const valid=Number.isFinite;
 const temp=read('temperature_2m'),depth=read('snow_depth'),rain=read('rain');
 const speed=read('wind_speed_10m'),direction=read('wind_direction_10m');
 const clamp=x=>Math.max(0,Math.min(1,x));
 const now=Date.parse(time+'Z');
 let load=0;
 for(let j=i;j>=0&&j>i-12;j--){
  const age=(now-Date.parse(h.time[j]+'Z'))/3600000;
  const amount=h.snowfall?.[j];
  if(age>=0&&age<12&&valid(amount)&&amount>0)load+=amount*Math.exp(-age/5);
 }
 const fresh=1-Math.exp(-load/2);
 const drift=valid(speed)&&valid(direction)&&direction>=0&&direction<=360?clamp((speed-16)/34):0;
 const depthKnown=valid(depth)&&depth>=0;
 const cover=depthKnown?1-Math.exp(-depth*6):null;
 const sun=site&&date?alpineSun(site,date,hour,offset):null;
 const theta=(sun?.elevation??-90)*Math.PI/180;
 const input={
  snowTemp:valid(temp)?temp:0,thermal:valid(temp)?1:0,fresh,transport:drift,
  soaking:valid(rain)?clamp(rain/2):0,
  // Preserve the cinematic fallback if snow depth is missing.
  coverage:cover===null?.61+.34*fresh:1-(1-cover)*(1-.83*fresh),
  lightX:(sun?.x??0)*Math.cos(theta),lightY:Math.sin(theta),lightZ:(sun?.y??0)*Math.cos(theta)
 };
 const profile=freezingProfile(freezingSamples(rows,time));
 for(let k=0;k<4;k++){
  const p=profile?.points[k]??profile?.points.at(-1);
  input['layerZ'+k]=p?.z??site?.eye??3000;
  input['layerT'+k]=p?.t??input.snowTemp;
 }
 input.layered=profile?1:0;
 return input;
}
function snowSignature(s){
 return [s.snowTemp,s.thermal,s.fresh,s.transport,s.soaking,s.coverage,s.lightX,s.lightY,s.lightZ,s.layered,
  s.layerZ0,s.layerZ1,s.layerZ2,s.layerZ3,s.layerT0,s.layerT1,s.layerT2,s.layerT3].join(',');
}
