// Geometric sun, no refraction. NOAA fractional-year equation of time and
// declination. Angles in degrees clockwise from geographic north in the UI.
function alpineSun(site,date,hour,offset){
 const start=Date.parse(date+'T00:00:00Z'),year=new Date(start).getUTCFullYear();
 const jan=Date.UTC(year,0,1),rad=Math.PI/180;
 const g=2*Math.PI*(start-jan+(hour-12)*3600000)/(Date.UTC(year+1,0,1)-jan);
 const {sin,cos}=Math;
 const eq=229.18*(.000075+.001868*cos(g)-.032077*sin(g)-.014615*cos(2*g)-.040849*sin(2*g));
 const dec=.006918-.399912*cos(g)+.070257*sin(g)-.006758*cos(2*g)+.000907*sin(2*g)-.002697*cos(3*g)+.00148*sin(3*g);
 const ha=(15*(hour-offset/3600-12)+site.lon+eq/4)*rad,lat=site.lat*rad;
 const east=-cos(dec)*sin(ha),north=cos(lat)*sin(dec)-sin(lat)*cos(dec)*cos(ha);
 const up=sin(lat)*sin(dec)+cos(lat)*cos(dec)*cos(ha);
 const az=Math.atan2(east,north),sign=site.bearing===180?-1:1;
 return {azimuth:(az/rad+360)%360,elevation:Math.asin(up)/rad,
  x:sign*sin(az),y:sign*cos(az),rise:up/Math.hypot(east,north)};
}

// Same sample centres and horizontal spacing as build-terrain. Undo the
// cinematic 1.32 vertical scale. Trace toward the sun to the DEM edge.
function exposureGrid(tile){
 const {width:w,height:h,rgba}=tile,m=new Float32Array(w*h);
 let peak=-Infinity;
 for(let i=0;i<m.length;i++){
  m[i]=((rgba[4*i]+rgba[4*i+1]/255)/64-2)*1800/1.32;
  peak=Math.max(peak,m[i]);
 }
 function lit(i,x,y,s){
  if(!(s.rise>0))return false;
  const base=m[i],step=s.rise*45;
  if((m[i+1]-m[i-1])*s.x+(m[i+w]-m[i-w])*s.y>=2*step)return false;
  for(let a=x+s.x,b=y+s.y,z=base+step;z<peak&&a>=0&&b>=0&&a<w-1&&b<h-1;a+=s.x,b+=s.y,z+=step){
   const col=a|0,row=b|0,k=row*w+col,u=a-col,v=b-row;
   if((m[k]*(1-u)+m[k+1]*u)*(1-v)+(m[k+w]*(1-u)+m[k+w+1]*u)*v>z)return false;
  }
  return true;
 }
 const samples=[];
 for(let y=tile.extra+tile.range/45-32;y<=tile.extra+tile.range/45+32;y+=4){
  for(let x=w/2-32;x<=w/2+32;x+=4){
   if((x-w/2)**2+(y-tile.extra-tile.range/45)**2>32**2)continue;
   const i=y*w+x,dx=m[i-1]-m[i+1],dy=m[i-w]-m[i+w];
   if(Math.hypot(dx,dy)<8)continue;
   const aspect=(Math.round(Math.atan2(dx,dy)*2/Math.PI)+(tile.bearing===180?6:4))%4;
   samples.push({x,y,i,aspect});
  }
 }
 function fractions(s){
  const count=[0,0,0,0],sun=[0,0,0,0];
  for(const p of samples){count[p.aspect]++;if(lit(p.i,p.x,p.y,s))sun[p.aspect]++}
  return count.map((n,i)=>n>=4?sun[i]/n:null);
 }
 function mask(s){
  const pixels=new Uint8Array(w*h/4);
  if(s.rise>0)for(let y=1;y<h-1;y+=2)for(let x=1;x<w-1;x+=2)
   pixels[(y>>1)*(w>>1)+(x>>1)]=lit(y*w+x,x,y,s)?255:0;
  return pixels;
 }
 return {mask,fractions,lit};
}

function mountainSun(root,invalidate,motion){
 const node=document.createElement('div');
 node.className='sun-layer';
 node.innerHTML=`<button class="sun-toggle" aria-expanded="false" aria-controls="sunDetails"><span aria-hidden="true">◐</span> آفتاب و سایه <bdi dir="ltr"></bdi></button>
 <div id="sunDetails" hidden>
 <div class="sun-periods"><button data-hour="9">صبح <bdi>09</bdi></button><button data-hour="12">ظهر <bdi>12</bdi></button><button data-hour="15">عصر <bdi>15</bdi></button></div>
 <div class="sun-key"><span>آفتاب بالقوه</span><span>سایه</span><input type="range" min="0" max="100" value="72" aria-label="شدت نمایش آفتاب و سایه"></div>
 <div class="sun-stats"></div><p></p><small>برآورد در محدودهٔ نقشه؛ موانع دور، ابر و مه می‌توانند تابش را کم کنند. وضعیت برف اندازه‌گیری نشده است.</small>
 </div>`;
 root.querySelector('.atlas-window').before(node);
 const field=node.querySelector('#sunDetails'),toggle=node.querySelector('.sun-toggle'),range=node.querySelector('input');
 const directions=['شمالی','شرقی','جنوبی','غربی'];
 let source,grid,day,summary,dayFractions,signature='',active,from,transition=0;
 const masks=new Map();
 toggle.onclick=()=>{
  field.hidden=!field.hidden;toggle.setAttribute('aria-expanded',String(!field.hidden));
  if(field.hidden){active=from=null;signature='';toggle.querySelector('bdi').textContent=''}
  invalidate();
 };
 range.oninput=invalidate;
 for(const button of node.querySelectorAll('[data-hour]'))button.onclick=()=>{
  stopTimeline();setTl(+button.dataset.hour);invalidate();
 };
 function update(tile){
  if(field.hidden)return null;
  const data=activeData(),h=data?.hourly,hour=tlHour;
  const offset=data?.utc_offset_seconds??12600;
  if(!/^\d{4}-\d\d-\d\d$/.test(selected)||!Number.isFinite(+hour))return null;
  if(source!==tile){
   grid=exposureGrid(tile);source=tile;day=null;active=from=null;signature='';
  }
  const solar=t=>alpineSun(tile,selected,t,offset);
  const dateKey=selected+'/'+offset;
  if(day!==dateKey){
   masks.clear();day=dateKey;
   const first=[null,null,null,null];dayFractions=[];
   for(let t=4;t<=20;t++){
    const sun=solar(t);if(sun.rise<=0)continue;
    (dayFractions[t]=grid.fractions(sun)).forEach((f,i)=>{if(f>=.5&&first[i]===null)first[i]=t});
   }
   const am=dayFractions[9]||grid.fractions(solar(9));
   const groups=[...new Set(first.filter(t=>t!==null))].sort((a,b)=>a-b);
   const names=(values,predicate)=>directions.filter((_,i)=>values[i]!==null&&predicate(values[i])).join(' و ');
   const morning=names(am,f=>f>=.5),shade=names(am,f=>f<.5);
   summary=(morning?'آفتاب صبح در دامنه‌های '+morning+' بیشتر است. ':'در ساعت 09 بیشتر دامنه‌ها در سایه‌اند. ')+
    (shade?'سایهٔ صبح در دامنه‌های '+shade+'. ':'')+
    (groups.length?'نخستین ساعت با تابش روی دست‌کم نیمی از نمونه‌ها: '+groups.map(t=>names(first,v=>v===t)+' <bdi dir="ltr">'+String(t).padStart(2,'0')+':00</bdi>').join('، ')+'. ':'');
  }
  const time=String(hour).padStart(2,'0')+':00',idx=h?.time?.indexOf(selected+'T'+time);
  const cover=h?.cloud_cover?.[idx],temp=h?.temperature_2m?.[idx],snow=h?.snow_depth?.[idx],fall=h?.snowfall?.[idx];
  const id=[dateKey,time,cover,temp,snow,fall].join('/');
  if(signature!==id){
   signature=id;
   const sun=solar(hour),night=sun.rise<=0;
   if(!masks.has(hour)){
    if(masks.size>=6)masks.delete(masks.keys().next().value);
    masks.set(hour,grid.mask(sun));
   }
   const next=masks.get(hour);
   if(next!==active){from=active||next;active=next;transition=performance.now()}
   for(const b of node.querySelectorAll('[data-hour]'))b.setAttribute('aria-pressed',String(+b.dataset.hour===+hour));
   toggle.querySelector('bdi').textContent=time;
   const cloud=Number.isFinite(cover)?Math.round(cover)+'%':'—';
   node.querySelector('.sun-stats').innerHTML='سمت <bdi dir="ltr">'+Math.round(sun.azimuth)%360+'°</bdi> · ارتفاع خورشید <bdi dir="ltr">'+sun.elevation.toFixed(1)+'°</bdi> · ابر <bdi dir="ltr">'+cloud+'</bdi>';
   const fractions=dayFractions[hour]||grid.fractions(sun);
   const warm=!night&&Number.isFinite(temp)&&temp>=0&&Number.isFinite(cover)&&cover<=40&&fractions.some(v=>v>=.5);
   const cold=Number.isFinite(temp)&&temp<=-3&&fractions.some((v,i)=>
    v!==null&&v<.5&&dayFractions[hour-1]?.[i]<.5&&dayFractions[hour-2]?.[i]<.5);
   const note=!(snow>0||fall>0)?'':warm?' برف در آفتاب ممکن است نرم‌تر شود.':cold?' در سایهٔ طولانی برف ممکن است سردتر بماند.':'';
   node.querySelector('p').innerHTML=(night?'خورشید زیر افق است. ':'')+summary+note;
  }
  const mix=motion.matches?1:Math.min(1,(performance.now()-transition)/360);
  if(mix<1&&from!==active)requestAnimationFrame(invalidate);
  return {active,from,mix,strength:range.valueAsNumber/100};
 }
 return update;
}
