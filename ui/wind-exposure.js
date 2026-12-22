// Meteorological direction is the source. The Dizin grid looks south.
function alpineWindVector(degrees,bearing){
 const a=degrees*Math.PI/180,k=bearing===180?-1:1;
 return [k*Math.sin(a),k*Math.cos(a)];
}
function alpineWindReading(hourly,index){
 const at=k=>hourly?.[k]?.[index];
 const speed=at('wind_speed_10m'),direction=at('wind_direction_10m'),gust=at('wind_gusts_10m');
 const valid=v=>Number.isFinite(v)&&v>=0;
 return {speed:valid(speed)?speed:null,direction:valid(direction)&&direction<=360?direction%360:null,gust:valid(gust)?gust:null};
}
function alpineWindGrid(tile){
 const {width:w,height:h,rgba}=tile,heights=new Float32Array(w*h);
 // Relative heights only, without the terrain's artistic exaggeration.
 for(let i=0;i<heights.length;i++)heights[i]=((rgba[4*i]+rgba[4*i+1]/255)/64-2)*1800/1.32;
 const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
 // Split nearby sampled terrain by elevation, independent of camera eye level.
 const local=[];
 for(let y=1;y<h;y+=2)for(let x=1;x<w;x+=2){
  if((x-w/2)**2+(y-tile.extra-tile.range/45)**2<=32**2)local.push(heights[y*w+x]);
 }
 local.sort((a,b)=>a-b);
 const lower=local[Math.floor(local.length/3)],upper=local[Math.floor(2*local.length/3)];
 function compute(direction){
  const [u,v]=alpineWindVector(direction,tile.bearing);
  const mask=new Uint8Array(w*h/4),sums=[0,0,0],counts=[0,0,0];
  // Local prominence and slope, plus the strongest sampled upwind skyline.
  const ray=[2,4,7,11,16,24,32].map(d=>{
   const a=Math.round(u*d),b=Math.round(v*d);
   return {a,b,inv:1/(45*Math.hypot(a,b))};
  });
  for(let y=1;y<h;y+=2)for(let x=1;x<w;x+=2){
   const i=y*w+x,z=heights[i];
   const east=heights[y*w+Math.min(w-1,x+1)],north=heights[Math.min(h-1,y+1)*w+x];
   const face=((heights[i-1]-east)*u+(heights[i-w]-north)*v)/90;
   let relief=0,n=0,wall=0;
   for(const r of [5,13]){
    if(x<r||y<r||x+r>=w||y+r>=h)continue;
    relief+=(z-(heights[i-r]+heights[i+r]+heights[i-r*w]+heights[i+r*w])*.25)/(45*r);
    n++;
   }
   for(const {a,b,inv} of ray){
    if(x+a<0||x+a>=w||y+b<0||y+b>=h)break;
    wall=Math.max(wall,(heights[i+b*w+a]-z)*inv);
   }
   const score=clamp(.5+.3*clamp(face/.55,-1,1)+.32*clamp(relief/(n||1)/.18,-1,1)-.24*Math.min(1,wall/.55),0,1);
   mask[(y>>1)*(w>>1)+(x>>1)]=Math.round(score*255);
   if((x-w/2)**2+(y-tile.extra-tile.range/45)**2<=32**2){
    const band=z<lower?0:z>upper?2:1;
    sums[band]+=score;counts[band]++;
   }
  }
  const bands=counts.map((count,i)=>({i,score:sums[i]/count})).filter(b=>Number.isFinite(b.score)).sort((a,b)=>b.score-a.score);
  return {mask,bands};
 }
 return compute;
}

function mountainWind(root,invalidate){
 const node=document.createElement('div');
 node.className='wind-layer';
 node.innerHTML=`<button class="wind-toggle" aria-expanded="false" aria-controls="windDetails"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 8h9a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M4 16h10a3 3 0 1 1-3 3"/></svg>باد روی دامنه‌ها <bdi dir="ltr"></bdi></button>
 <div id="windDetails" hidden>
 <div class="wind-modes">${['خاموش','مواجهه','جریان','هر دو'].map((label,i)=>'<button data-wind="'+i+'">'+label+'</button>').join('')}</div>
 <div class="wind-stats"></div>
 <div class="wind-key"><span>بادگیر</span><span>متوسط</span><span>پناه نسبی</span></div>
 <p></p><small>برآورد نسبی، نه اندازه‌گیری محلی · پیکان‌ها به سمت وزش باد هستند. مبنای تصمیم ایمنی نیست.</small>
 </div>`;
 const sun=root.querySelector('.sun-toggle');
 root.querySelector('.atlas-window').before(node);
 const toggle=node.querySelector('.wind-toggle'),details=node.querySelector('#windDetails');
 const modes=node.querySelectorAll('[data-wind]'),stats=node.querySelector('.wind-stats'),summary=node.querySelector('p');
 let mode=0,previous=3,source,compute,signature,flow,layer;
 const cache=new Map();
 function choose(value){
  mode=value;signature=null;flow=layer=null;
  if(mode){
   previous=mode;
   if(sun.getAttribute('aria-expanded')==='true')sun.click();
  }
  details.hidden=!mode;toggle.setAttribute('aria-expanded',String(!!mode));
  if(!mode)toggle.querySelector('bdi').textContent='';
  modes.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===mode)));
  invalidate();
 }
 toggle.onclick=()=>choose(mode?0:previous);
 for(const b of modes)b.onclick=()=>choose(+b.dataset.wind);
 sun.addEventListener('click',()=>{if(mode&&sun.getAttribute('aria-expanded')==='true')choose(0)});
 const dirs=['شمال','شمال‌شرق','شرق','جنوب‌شرق','جنوب','جنوب‌غرب','غرب','شمال‌غرب'];
 const fmt=v=>v===null?'—':v.toFixed(1)+' km/h';
 const time=h=>String(h).padStart(2,'0')+':00';
 function update(tile){
  if(!mode)return null;
  const h=activeData()?.hourly,clock=time(tlHour),index=h?.time?.indexOf(selected+'T'+clock);
  const {speed,direction,gust}=alpineWindReading(h,index);
  const key=[tile.id,selected,clock,speed,direction,gust,mode].join('/');
  if(key===signature&&source===tile&&lastHourly===h)return layer;
  lastHourly=h;signature=key;flow=layer=null;
  toggle.querySelector('bdi').textContent=clock;
  const valid=speed>0&&direction!==null;
  node.querySelector('.wind-key').hidden=!valid||!(mode&1);
  const dir=dirs[Math.round(direction/45)%8];
  stats.innerHTML='باد <bdi dir="ltr">'+fmt(speed)+'</bdi> · تندباد <bdi dir="ltr">'+fmt(gust)+'</bdi>'+
   (valid?' · از '+dir+' <bdi dir="ltr">'+Math.round(direction)%360+'°</bdi>':'');
  if(!valid){
   summary.textContent=speed===0?'باد میانگین صفر است؛ جریان جهت‌دار نمایش داده نمی‌شود.':'سرعت یا جهت باد برای این ساعت در دسترس نیست.';
   return null;
  }
  if(source!==tile){source=tile;compute=alpineWindGrid(tile);cache.clear()}
  if(!cache.has(direction)){
   if(cache.size>=6)cache.delete(cache.keys().next().value);
   cache.set(direction,compute(direction));
  }
  const {mask,bands}=cache.get(direction);
  if(mode&1)layer={active:mask,from:mask,mix:-1,strength:.58+.17*Math.min(1,speed/45)};
  if(mode&2)flow={vector:alpineWindVector(direction,tile.bearing),speed};
  const names=['ارتفاعات پایین‌تر','ارتفاعات میانی','ارتفاعات بالاتر'];
  const zone=bands.length>1&&bands[0].score-bands.at(-1).score>.06?
   names[bands[0].i]+' نسبت به '+names[bands.at(-1).i]+' بادگیرتر به نظر می‌رسد. ':'';
  const readings=[];
  for(let hour=8;hour<=16;hour++){
   const j=h.time.indexOf(selected+'T'+time(hour)),s=alpineWindReading(h,j).speed;
   if(s!==null)readings.push({hour,s});
  }
  readings.sort((a,b)=>a.s-b.s);
  const low=readings[0],high=readings.at(-1);
  const trend=readings.length>=2&&high.s-low.s>=1?
   ' در ساعات موجود، باد در <bdi dir="ltr">'+time(low.hour)+'</bdi> ضعیف‌تر و در <bdi dir="ltr">'+time(high.hour)+'</bdi> قوی‌تر است.':'';
  summary.innerHTML='یال‌ها و شیب‌های رو به '+dir+' بادگیرترند؛ دره‌ها و پشت یال‌ها در سمت '+dirs[(Math.round(direction/45)+4)%8]+' ممکن است آرام‌تر باشند. '+zone+
   (gust!==null&&gust>speed?'اثر تندباد روی یال‌ها ممکن است بیشتر باشد.':'')+trend;
  return layer;
 }
 let lastHourly;
 function draw(g,W,H,t,angle){
  if(!flow)return;
  const [u,v]=flow.vector,c=Math.cos(angle),s=Math.sin(angle);
  const theta=Math.atan2((v*c-u*s)*.76,-u*c-v*s);
  const r=Math.hypot(W,H)/2;
  g.save();g.translate(W/2,H/2);g.rotate(theta);
  g.lineJoin=g.lineCap='round';
  const speed=Math.min(76,12+flow.speed*1.4);
  for(let y=-r+18,i=0;y<r;y+=57,i++){
   const shift=(t*.001*speed+i*79)%163;
   for(let x=-r-50+shift;x<r+38;x+=163){
    const length=16+Math.min(31,flow.speed*.74);
    g.beginPath();g.moveTo(x-length,y);g.lineTo(x,y);g.lineTo(x-6,y-4);
    g.moveTo(x,y);g.lineTo(x-6,y+4);
    g.lineWidth=3.4;g.strokeStyle='#06223a87';g.stroke();
    g.lineWidth=1.6;g.strokeStyle='#ffffffd9';g.stroke();
   }
  }
  g.restore();
 }
 return {update,draw,animated:()=>!!flow,identity:()=>signature};
}
