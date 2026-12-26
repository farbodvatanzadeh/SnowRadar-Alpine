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
if(!['auto','full','ultra'].includes(quality)){quality='auto';try{localStorage.setItem(settingsKey,quality)}catch{}}
const field=document.createElement('label');field.className='field sr-graphics-setting';field.textContent='کیفیت گرافیک';
const select=document.createElement('select');select.setAttribute('aria-label','کیفیت گرافیک');
for(const [v,label] of [['auto','خودکار · Auto'],['full','سه‌بعدی کامل · Full 3D'],['ultra','فوق‌العاده · Ultra 3D']]){
 const option=document.createElement('option');option.value=v;option.textContent=label;select.append(option)
}
select.value=quality;field.append(select);
document.querySelector('#glassPop')?.append(field);

const credits=document.createElement('small');
credits.dir='rtl';credits.className='sr-terrain-credit';
field.append(credits);
let terrain,requested,decoding=false,pan=0,panGoal=0;
function describe(){
 const label=terrain&&renderer&&!lost?'توپوگرافی تقریبی · Mapzen / NASA SRTM':'منظرهٔ نمایشی';
 credits.textContent=label+' · پوشش و بافت برف و مه شبیه‌سازی تخمینی‌اند، نه مشاهدهٔ میدانی.';
}
function terrainForPoint(){
 const p=point();
 const site=terrainTiles.data.find(t=>t.lat===p.lat&&t.lon===p.lon);
 if(site===requested)return;
 requested=site;terrain=null;decoding=false;resortMap.lost();describe();
 if(!site||!window.DecompressionStream)return;
 decoding=true;
 decodeTerrain(site).then(data=>{
  if(requested!==site)return;
  terrain=data;decoding=false;describe();wake();
 }).catch(()=>{if(requested===site){terrain=null;decoding=false;describe();resortMap.lost();wake()}});
}
let renderer,frame=0,last=0,clock=0,drift=0,scale=.92,slow=0,stable=0,timer;
let visible=true,current,target,resting=false,lost=false,expected=0;
function stop(){clearTimeout(timer);cancelAnimationFrame(frame);frame=0;last=0;resting=false}
function release(){resortMap.lost();renderer?.dispose();renderer=null;sky.classList.remove('sr-weather-ready')}
function init(){
 lost=false;
 try{renderer=alpineRenderer(canvas)}catch(err){console.warn('Weather renderer',err)}
}
function solar(hour,loc=point(),scene=false){
 const date=selected?new Date(selected+'T12:00:00Z'):new Date();
 const day=(date-Date.UTC(date.getUTCFullYear(),0,0))/86400000;
 const rad=Math.PI/180,decl=23.44*Math.sin(2*Math.PI*(day-81)/365)*rad;
 // Equation of time in minutes. Preserve the existing day/night rule for icons.
 const b=2*Math.PI*(day-81)/364;
 const correction=scene?(9.87*Math.sin(2*b)-7.53*Math.cos(b)-1.5*Math.sin(b))/60:0;
 const local=hour+correction+loc.lon/15-(activeData()?.utc_offset_seconds??12600)/3600;
 const lat=loc.lat*rad,ha=(local-12)*15*rad;
 return {phase:Math.asin(Math.sin(lat)*Math.sin(decl)+Math.cos(lat)*Math.cos(decl)*Math.cos(ha)),bearing:Math.max(0,Math.min(1,(local-5)/14))};
}
function sample(hour=tlHour,i){
 const h=activeData()?.hourly;
 if(i===undefined)i=h?.time?.indexOf(selected+'T'+String(hour).padStart(2,'0')+':00');
 const val=k=>h?.[k]?.[i];
 return {code:val('weather_code'),depth:val('snow_depth'),speed:val('wind_speed_10m')||0,dir:val('wind_direction_10m')??270,cover:val('cloud_cover'),snow:val('snowfall')||0,rain:val('rain')||0,vis:val('visibility')};
}
function state(){
 const a=sample(),s=solar(tlHour,point(),true),kind=iconKind(a.code);
 const absent=sky.classList.contains("sr-no-forecast");
 sky.classList.toggle("sr-no-forecast",kind==="unknown"&&!finite(a.cover)&&!a.rain&&!a.snow);
 if(absent!==sky.classList.contains("sr-no-forecast"))resortMap.sync();
 const snow=['heavy','snow'].includes(kind)||a.snow>0;
 const rain=['storm','rain'].includes(kind)||a.rain>0;
 const wet=snow||rain;
 const time=selected+'T'+String(tlHour).padStart(2,'0')+':00';
 const warning=document.querySelector('#srv-timeline [data-time="'+time+'"]')?.dataset.level;
 const alertMist=warning==='severe'?.82:warning==='poor'?.54:warning==='reduced'?.26:0;
 // An artistic material parameter, never stored or fed into forecasts.
 const base=finite(a.depth)&&a.depth>=0?.10+.84*(1-Math.exp(-a.depth*5)):.61;
 const blanket=Math.min(1,base+.24*(1-Math.exp(-Math.max(0,a.snow)*1.5)));
 const axis=(270-a.dir)*Math.PI/180+(requested?.bearing===180?Math.PI:0);
 const cover=finite(a.cover)?a.cover/100:kind==='clear'?0:kind==='partly'?.46:kind==='unknown'?0:.94;
 const wind=-Math.sin(a.dir*Math.PI/180)*a.speed/24;
 const material=snowMaterial(activeData()?.hourly,time,terrain?document.querySelector('.ski-stage')?.temperatureRows?.()??[]:[],terrain,selected,tlHour,activeData()?.utc_offset_seconds??12600);
 return {...s,...material,blanket,axis,cloud:Math.min(1,Math.max(cover,wet?.68:0)),wind:Math.max(-5,Math.min(5,wind)),
  snow:snow?Math.min(1,kind==='heavy'?1:.27+a.snow*.26+a.speed*.005):0,
  rain:rain?Math.min(1,.32+a.rain*.13):0,
  mist:Math.max(alertMist,kind==='fog'?.91:0,finite(a.vis)&&a.vis>=0?Math.max(0,1-a.vis/4600):0,snow&&a.speed>38?.65:0),
  eye:.05+(point().elev-3200)*.000062,shift:.16*Math.sin(point().lat*17+point().lon*11)};
}

function draw(now=performance.now()){
 frame=0;if(!renderer||lost||document.hidden||!visible)return;
 const animate=!media.matches;
 if(animate&&last&&now-last<(quality==='ultra'?15:quality==='full'?20:31)){frame=requestAnimationFrame(draw);return}
 const dt=last?Math.min(resting?300:140,now-last):0;last=now;
 if(quality==='auto'&&animate&&dt>0){
  slow=slow*.94+((resting?now-expected>45:dt>54)?1:0)*.06;
  if(slow>.35){scale=Math.max(.5,scale-.1);slow=stable=0}
  else if((resting?now-expected<21:dt<39)&&++stable>(resting?90:240)){scale=Math.min(1.25,scale+.05);stable=0}
  else if(resting?now-expected>=21:dt>=39)stable=0;
 }
 if(!current||!animate)current={...target};
 if(!animate)pan=panGoal=0;
 let moving=Math.abs(panGoal-pan)>.00008;
 pan=moving?pan+(panGoal-pan)*(1-Math.exp(-dt/145)):panGoal;
 for(const k in target){
  if(Math.abs(target[k]-current[k])>(k.startsWith('layerZ')?2:.002)){current[k]+=(target[k]-current[k])*(1-Math.exp(-dt/190));moving=true}
  else current[k]=target[k];
 }
 if(animate){clock+=dt/1000;drift+=dt*(current.wind+.085)/1000}
 try{
  const prior=canvas.dataset.terrain;
  renderer.paint(current,quality,scale,now,clock,drift,!dt||!animate,terrain,pan);
  if(!sky.classList.contains('sr-weather-ready')){sky.classList.add('sr-weather-ready');resortMap.sync()}
  else if(prior!==canvas.dataset.terrain)resortMap.sync();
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
 stop();terrainForPoint();target=state();
 const light=target.phase>0&&target.blanket+target.mist*.65>.70;
 document.body.dataset.alpineContrast=light?'snow':target.phase<0?'night':'sky';document.body.dataset.graphics=quality;
 const phase=target.phase<-.014?'night':target.phase<.18?(tlHour<12?'dawn':'dusk'):'day';
 if(document.body.dataset.appPhase!==phase)document.body.dataset.appPhase=phase;
 if(renderer&&!lost&&!decoding&&!document.hidden&&visible&&!sky.classList.contains('sr-no-forecast')){
  if(!sky.classList.contains('sr-weather-ready'))draw();
  else frame=requestAnimationFrame(draw);
 }
}

// Reproject the cached depth layer on scroll. No mesh updates or sensor access.
window.addEventListener('scroll',()=>{
 if(media.matches||document.hidden||!visible||!renderer||lost||sky.classList.contains('sr-no-forecast'))return;
 panGoal=.018*Math.tanh(scrollY/540);
 if(!frame&&Math.abs(panGoal-pan)>.00008){
  clearTimeout(timer);frame=requestAnimationFrame(draw);
 }
},{passive:true});
const warnings=document.getElementById('srv-timeline');
if(warnings)new MutationObserver(wake).observe(warnings,{childList:true});
window.addEventListener('sr-atlas',()=>{if(!renderer||lost||document.hidden||frame||!visible)return;clearTimeout(timer);frame=requestAnimationFrame(draw)});
select.onchange=()=>{quality=select.value;try{localStorage.setItem(settingsKey,quality)}catch{}wake()};
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;resortMap.lost();stop();renderer=null;describe();sky.classList.remove('sr-weather-ready')});
canvas.addEventListener('webglcontextrestored',()=>{init();describe();wake()});
document.addEventListener('visibilitychange',wake);window.addEventListener('resize',wake);media.addEventListener?.('change',wake);
new MutationObserver(wake).observe(document.body,{attributes:true,attributeFilter:['data-app-sky','data-app-phase','data-ski-view']});
new MutationObserver(wake).observe(sky,{attributes:true,attributeFilter:['data-hourly']});
for(const id of ['days','tlTime'])new MutationObserver(wake).observe(document.getElementById(id),{childList:true});
terrainForPoint();init();describe();wake();
if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{
 visible=entry.isIntersecting;wake()
}).observe(sky);
window.addEventListener('pagehide',()=>{stop();release()});
window.addEventListener('pageshow',e=>{if(e.persisted&&!renderer){init();describe();wake()}});
})();


// The original appearance controller owns the popover and clamps its stored
// value at 80 on startup. Retain the extended value across that initialization.
(()=>{
 const slider=document.getElementById('glassRange'),root=document.documentElement;
 slider.max='100';
 const key='snowradar-glass-transparency',extended=key+'-extended';
 function apply(){
  const v=slider.valueAsNumber, amount=1-v/100;
  document.getElementById('glassValue').textContent=v+'%';
  root.style.setProperty('--glass-opacity',amount/.65);
  root.style.setProperty('--glass-blur',14*amount+'px');
  root.style.setProperty('--glass',amount);
  root.style.setProperty('--glass-filter',amount?'blur('+14*amount+'px)':'none');
  root.toggleAttribute('data-clear-glass',v>=60);
  try{
   localStorage.setItem(key,String(v));
   if(v>80)localStorage.setItem(extended,String(v));else localStorage.removeItem(extended);
  }catch{}
 }
 try{if(slider.value==='80'&&Number(localStorage.getItem(extended))>80)slider.value=localStorage.getItem(extended)}catch{}
 slider.addEventListener('input',event=>{event.stopImmediatePropagation();apply()},true);
 apply();
})();

// Decorate the forecast's existing SVG. Its bar positions, colors and grid
// supply the samples and scale, including missing hours and peaks above 12.
(()=>{
 const graph=document.getElementById('uvGraph'),marker=document.getElementById('uvMarker');
 const sun=document.createElement('span');sun.className='sr-weather-3d';sun.dataset.kind='clear';
 document.querySelector('.uv-sun').replaceChildren(sun);
 const ns=document.querySelector('#appSky svg,header svg').namespaceURI;
 const bands=[0,3,6,8,11,12],colors=['#65c98a','#f0ce50','#f29b43','#eb6264','#ba83e9'];
 function add(parent,name,attrs){
  const node=document.createElementNS(ns,name);
  for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
  parent.append(node);return node
 }
 const dial=add(document.querySelector('.uv-top'),'svg',{viewBox:'0 0 220 140','aria-hidden':true,class:'uv-dial'});
 function point(v,r=89){
  const angle=Math.PI*(.94-v/12*.88);
  return [110+r*Math.cos(angle),114-r*Math.sin(angle)]
 }
 for(let i=0;i<5;i++){
  const d='M'+point(bands[i]+.063)+' A89 89 0 0 1 '+point(bands[i+1]-.063);
  for(const [width,stroke,offset] of [[15,'#03152c66',3],[14,colors[i],0],[4,'#ffffff50',-3]])
   add(dial,'path',{d,fill:'none',stroke,'stroke-width':width,transform:'translate(0 '+offset+')'});
 }
 for(const v of bands.slice(0,-1)){
  const [x,y]=point(v,105);
  add(dial,'text',{x,y:y+4,'text-anchor':'middle',fill:'currentColor','font-size':11}).textContent=v===11?'11+':v
 }
 const dot=add(dial,'circle',{r:8,fill:'#132740',stroke:'white','stroke-width':3});
 function enhance(){
  dot.style.display=marker.hidden?'none':'';
  const [x,y]=point(parseFloat(marker.style.left||0)*.12);
  dot.setAttribute('cx',x);dot.setAttribute('cy',y);
  const svg=graph.querySelector('svg');
  if(!svg||svg.querySelector('defs')||!svg.querySelector('rect'))return;
  const bars=[...svg.querySelectorAll('rect')],grid=svg.querySelectorAll('line');
  const base=+grid[0].getAttribute('y1'),unit=(base-grid[1].getAttribute('y1'))/3;
  const defs=add(svg,'defs',{});
  const gradient=add(defs,'linearGradient',{id:'uvSpectrum',gradientUnits:'userSpaceOnUse',x1:0,x2:0,y1:base,y2:base-12*unit});
  colors.forEach((color,i)=>{
   for(const v of [bands[i],bands[i+1]])add(gradient,'stop',{offset:v/12,'stop-color':color})
  });
  const fade=add(defs,'linearGradient',{id:'uvFade',x1:0,x2:0,y1:0,y2:1});
  add(fade,'stop',{offset:0,'stop-color':'white','stop-opacity':.52});
  add(fade,'stop',{offset:1,'stop-color':'white','stop-opacity':.025});
  const mask=add(defs,'mask',{id:'uvMask'});
  add(mask,'rect',{width:336,height:130,fill:'url(#uvFade)'});
  for(const line of [...grid].slice(5))line.remove();
  const samples=bars.map(bar=>({x:+bar.getAttribute('x')+2,y:+bar.getAttribute('y'),color:bar.getAttribute('fill')}));
  bars.forEach(b=>b.remove());
  // Harmonic mean slopes keep each segment monotone and flatten at extrema.
  function tangent(i){
   const a=samples[i-1],b=samples[i],c=samples[i+1];
   if(!a||!c||b.x-a.x>13||c.x-b.x>13)return 0;
   const left=b.y-a.y,right=c.y-b.y;
   return left*right>0?2*left*right/(left+right):0
  }
  let path='',start;
  samples.forEach(({x,y},i)=>{
   const prev=samples[i-1],next=samples[i+1];
   if(!prev||x-prev.x>13){start=x;path='M'+x+','+y}
   else{
    const dx=(x-prev.x)/3;
    path+=' C'+(prev.x+dx)+','+(prev.y+tangent(i-1)/3)+' '+(x-dx)+','+(y-tangent(i)/3)+' '+x+','+y;
   }
   if(!next||next.x-x>13){
    add(svg,'path',{d:path+' V'+base+' H'+start+' Z',fill:'url(#uvSpectrum)',mask:'url(#uvMask)'});
    add(svg,'path',{d:path,stroke:'url(#uvSpectrum)','stroke-width':2.6,fill:'none'});
   }
  });
  const peak=Math.min(...samples.map(s=>s.y));
  for(const s of samples){
   const high=s.y===peak&&peak<base;
   add(svg,'circle',{cx:s.x,cy:s.y,r:high?3.5:1.75,fill:s.color,stroke:high?'white':'none'})
  }
 }
 new MutationObserver(enhance).observe(graph,{childList:true});
 enhance();
})();
