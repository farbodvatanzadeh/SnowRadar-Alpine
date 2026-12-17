/* Local weather presentation. No network or forecast mutations. */
(()=>{
'use strict';
function iconKind(c,night=false){
 if(typeof c!=='number'||!Number.isFinite(c))return 'unknown';
 if(c===0)return night?'night':'clear';
 if(c<=2)return night?'partly-night':'partly';
 if(c===3)return 'cloud';
 if(c<=48)return 'fog';
 if(c===75||c===86)return 'heavy';
 if([71,73,77,85].includes(c))return 'snow';

 return c>=95?'storm':'rain';
}

const observed='IntersectionObserver' in window?new IntersectionObserver(rows=>{
 for(const row of rows)row.target.classList.toggle('offscreen',!row.isIntersecting)
}):null;
function watchIcons(node,add){
 if(!observed||node.nodeType!==1)return;
 const watch=e=>add?observed.observe(e):observed.unobserve(e);
 if(node.matches('.sr-weather-3d'))watch(node);
 if(node.childElementCount)node.querySelectorAll('.sr-weather-3d').forEach(watch);
}
new MutationObserver(records=>{
 for(const r of records){
  for(const n of r.removedNodes)watchIcons(n,false);
  for(const n of r.addedNodes)watchIcons(n,true);
 }
}).observe(document.body,{childList:true,subtree:true});
wxIcon=function(code,night=false,hour,index,peer){

 const time=hour??tlHour;
 const a=peer??(hour!==undefined?sample(time,index):null);
 if(hour!==undefined)night=solar(time,peer?.loc).phase<-.014;
 let kind=iconKind(code,night);
 if(a&&a.code===code&&kind!=='unknown'){
  if(a.snow>0&&a.rain>0)kind='mixed';
  else if(kind==='snow'&&a.snow>=2)kind='heavy';
  else if(kind==='cloud'&&a.speed>=35)kind='wind';
 }
 const el=document.createElement('span');
 el.className='wx '+skyType(code)+' sr-weather-3d';
 el.dataset.kind=kind;el.setAttribute('role','img');
 el.setAttribute('aria-label',kind==='mixed'?'برف و باران':weather(code)[1]);
 if(['rain','fog','wind','storm','snow','heavy','mixed'].includes(kind))el.dataset.wet='';
 return el;
};
const sky=document.getElementById('appSky');
if(!sky)return;
const canvas=document.createElement('canvas');canvas.className='sr-weather-canvas';canvas.setAttribute('aria-hidden','true');
sky.prepend(canvas);
const settingsKey='snowradar-graphics-v1',media=matchMedia('(prefers-reduced-motion: reduce)');
let quality='auto';try{quality=localStorage.getItem(settingsKey)||quality}catch{}
if(!['auto','battery','full','ultra'].includes(quality))quality='auto';
const field=document.createElement('label');field.className='field sr-graphics-setting';field.textContent='کیفیت گرافیک';
const select=document.createElement('select');select.setAttribute('aria-label','کیفیت گرافیک');
for(const [v,label] of [['auto','خودکار · Auto'],['battery','صرفه‌جویی باتری · Battery Saver'],['full','سه‌بعدی کامل · Full 3D'],['ultra','فوق‌العاده · Ultra 3D']]){
 const option=document.createElement('option');option.value=v;option.textContent=label;select.append(option)
}
select.value=quality;field.append(select);
document.querySelector('#glassPop')?.append(field);

let renderer,frame=0,last=0,clock=0,drift=0,scale=.92,slow=0,stable=0,timer;
let visible=true,current,target,resting=false,lost=false,expected=0;
function stop(){clearTimeout(timer);cancelAnimationFrame(frame);frame=0;last=0;resting=false}
function release(){renderer?.dispose();renderer=null;sky.classList.remove('sr-weather-ready')}
function init(){
 lost=false;
 try{renderer=alpineRenderer(canvas)}catch(err){console.warn('Weather renderer',err)}
}
function solar(hour,loc=point()){
 const date=selected?new Date(selected+'T12:00:00Z'):new Date();
 const day=(date-Date.UTC(date.getUTCFullYear(),0,0))/86400000;
 const rad=Math.PI/180,decl=23.44*Math.sin(2*Math.PI*(day-81)/365)*rad;
 const local=hour+loc.lon/15-(activeData()?.utc_offset_seconds??12600)/3600;
 const lat=loc.lat*rad,ha=(local-12)*15*rad;
 return {phase:Math.asin(Math.sin(lat)*Math.sin(decl)+Math.cos(lat)*Math.cos(decl)*Math.cos(ha)),bearing:Math.max(0,Math.min(1,(local-5)/14))};
}
function sample(hour=tlHour,i){
 const h=activeData()?.hourly;
 if(i===undefined)i=h?.time?.indexOf(selected+'T'+String(hour).padStart(2,'0')+':00');
 const val=k=>h?.[k]?.[i];
 return {code:val('weather_code'),speed:val('wind_speed_10m')||0,dir:val('wind_direction_10m')??270,cover:val('cloud_cover'),snow:val('snowfall')||0,rain:val('rain')||0,vis:val('visibility')};
}
function state(){
 const a=sample(),s=solar(tlHour),kind=iconKind(a.code);
 sky.classList.toggle("sr-no-forecast",kind==="unknown"&&!finite(a.cover)&&!a.rain&&!a.snow);
 const snow=['heavy','snow'].includes(kind)||a.snow>0;
 const rain=['storm','rain'].includes(kind)||a.rain>0;
 const wet=snow||rain;
 const cover=finite(a.cover)?a.cover/100:kind==='clear'?0:kind==='partly'?.46:kind==='unknown'?0:.94;
 const wind=-Math.sin(a.dir*Math.PI/180)*a.speed/24;
 return {...s,cloud:Math.min(1,Math.max(cover,wet?.68:0)),wind:Math.max(-5,Math.min(5,wind)),
  snow:snow?Math.min(1,kind==='heavy'?1:.27+a.snow*.26+a.speed*.005):0,
  rain:rain?Math.min(1,.32+a.rain*.13):0,
  mist:Math.max(kind==='fog'?.91:0,finite(a.vis)?Math.max(0,1-a.vis/4600):0,snow&&a.speed>38?.65:0),
  eye:.05+(point().elev-3200)*.000062,shift:.16*Math.sin(point().lat*17+point().lon*11)};
}

function draw(now){
 frame=0;if(!renderer||lost||document.hidden||!visible)return;
 const animate=quality!=='battery'&&!media.matches;
 if(animate&&last&&now-last<(quality==='ultra'?15:quality==='full'?20:31)){frame=requestAnimationFrame(draw);return}
 const dt=last?Math.min(resting?300:140,now-last):0;last=now;
 if(quality==='auto'&&animate&&dt>0){
  slow=slow*.94+((resting?now-expected>45:dt>54)?1:0)*.06;
  if(slow>.35){scale=Math.max(.5,scale-.1);slow=stable=0}
  else if((resting?now-expected<21:dt<39)&&++stable>(resting?90:240)){scale=Math.min(1.25,scale+.05);stable=0}
  else if(resting?now-expected>=21:dt>=39)stable=0;
 }
 if(!current||!animate)current={...target};
 let moving=false;
 for(const k in target){
  if(Math.abs(target[k]-current[k])>.002){current[k]+=(target[k]-current[k])*(1-Math.exp(-dt/190));moving=true}
  else current[k]=target[k];
 }
 if(animate){clock+=dt/1000;drift+=dt*current.wind/1000}
 try{
  renderer.paint(current,quality,scale,now,clock,drift,!dt||!animate);
  if(!sky.classList.contains('sr-weather-ready'))sky.classList.add('sr-weather-ready');
 }catch(err){console.warn('Weather frame',err);release();return}
 if(!animate)return;
 resting=!moving&&current.snow+current.rain<.01;
 if(!resting)frame=requestAnimationFrame(draw);
 else if(current.cloud>.04||current.mist>.02){
  const interval=quality==='ultra'?50:quality==='full'?84:175;
  expected=now+interval;
  timer=setTimeout(()=>{frame=requestAnimationFrame(draw)},interval);
 }
}
function wake(){
 stop();target=state();document.body.dataset.graphics=quality;
 const phase=target.phase<-.014?'night':target.phase<.18?(tlHour<12?'dawn':'dusk'):'day';
 if(document.body.dataset.appPhase!==phase)document.body.dataset.appPhase=phase;
 if(renderer&&!lost&&!document.hidden&&visible&&!sky.classList.contains('sr-no-forecast'))frame=requestAnimationFrame(draw)
}

select.onchange=()=>{quality=select.value;try{localStorage.setItem(settingsKey,quality)}catch{}wake()};
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;stop();renderer=null;sky.classList.remove('sr-weather-ready')});
canvas.addEventListener('webglcontextrestored',()=>{init();wake()});
document.addEventListener('visibilitychange',wake);window.addEventListener('resize',wake);media.addEventListener?.('change',wake);
new MutationObserver(wake).observe(document.body,{attributes:true,attributeFilter:['data-app-sky','data-app-phase','data-ski-view']});
new MutationObserver(wake).observe(sky,{attributes:true,attributeFilter:['data-hourly']});
for(const id of ['days','tlTime'])new MutationObserver(wake).observe(document.getElementById(id),{childList:true});
init();wake();
if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{
 visible=entry.isIntersecting;wake()
}).observe(sky);
window.addEventListener('pagehide',()=>{stop();release()});
window.addEventListener('pageshow',e=>{if(e.persisted&&!renderer){init();wake()}});
})();

