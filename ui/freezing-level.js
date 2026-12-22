// A vertical profile of forecast near-surface air temperatures, not a sounding.
// Never extrapolate. Consecutive zero samples describe an interval, not a point.
function freezingProfile(samples){
 const points=samples.filter(p=>Number.isFinite(p.z)&&Number.isFinite(p.t)).sort((a,b)=>a.z-b.z);
 const bands=[];
 if(points.length<2||points.some((p,i)=>i&&points[i-1].z===p.z))return null;
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[i+1];
  if(a.t===0){
   while(points[i+1]?.t===0)i++;
   bands.push([a.z,points[i].z]);
  }else if(b&&a.t*b.t<0){
   const z=a.z+(b.z-a.z)*(-a.t)/(b.t-a.t);
   bands.push([z,z]);
  }
 }
 return {points,bands};
}
function freezingSamples(rows,time){
 return rows.map(({z,h})=>{
  const i=h?.time?.indexOf(time)??-1;
  return {z,t:i<0?null:h.temperature_2m?.[i]};
 });
}
function freezingWeather(rows,time){
 const prev=time.slice(0,11)+String(+time.slice(11,13)-1).padStart(2,'0')+':00';
 let thaw=false,freeze=false;
 for(const {h} of rows){
  const i=h?.time?.indexOf(time)??-1,j=h?.time?.indexOf(prev)??-1;
  if(i<0||!(h.snow_depth?.[i]>0))continue;
  const t=h.temperature_2m?.[i],cloud=h.cloud_cover?.[i];
  if(!Number.isFinite(t))continue;
  if(t>=1&&Number.isFinite(cloud)&&cloud<=40&&+time.slice(11,13)>=10&&+time.slice(11,13)<=14)thaw=true;
  if(j>=0&&t<=-1&&h.temperature_2m?.[j]>0&&h.rain?.[j]>0)freeze=true;
 }
 return (thaw?' با وجود پوشش برف و ابر کم، نرم‌شدن برف ممکن است.':'')+
  (freeze?' پس از باران و افت دما، انجماد دوبارهٔ رطوبت ممکن است.':'');
}

function mountainFreezing(root,stage,invalidate,motion){
 const node=document.createElement('div');
 node.className='freeze-layer';
 node.innerHTML=`<button class="freeze-toggle" aria-expanded="false" aria-controls="freezeDetails"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 13V5a3 3 0 016 0v8a5 5 0 11-6 0ZM11 9v8M18 5h3m-3 4h2m-2 4h3"/><circle cx="11" cy="17" r="1.4"/></svg>تراز صفر درجه <bdi dir="ltr"></bdi></button>
 <div id="freezeDetails" hidden>
 <div class="freeze-title" aria-live="polite"></div>
 <div class="freeze-key"><span>زیر صفر</span><span>صفر</span><span>بالای صفر</span></div>
 <div class="freeze-samples"></div><div class="freeze-times"></div>
 <p></p><small></small>
 </div>`;
 root.querySelector('.atlas-window').before(node);
 const q=s=>node.querySelector(s),panel=q('#freezeDetails'),toggle=q('button');
 const others=[...root.querySelectorAll('.wind-toggle,.sun-toggle')];
 let key='',previous,current,start=0,source,lastData,lastResults,revision=0;
 function close(){
  panel.hidden=true;toggle.setAttribute('aria-expanded','false');
  q('bdi').textContent='';key='';current=previous=null;invalidate();
 }
 toggle.onclick=()=>{
  if(!panel.hidden)return close();
  for(const b of others)if(b.getAttribute('aria-expanded')==='true')b.click();
  panel.hidden=false;toggle.setAttribute('aria-expanded','true');invalidate();
 };
 for(const b of others)b.addEventListener('click',()=>{if(!panel.hidden)close()});
 q('.freeze-times').onclick=e=>{
  const b=e.target.closest('[data-freeze-hour]');if(!b)return;
  stopTimeline();setTl(Number(b.dataset.freezeHour));invalidate();
 };
 const number=v=>'<bdi dir="ltr">'+v+'</bdi>';
 const clock=h=>String(h).padStart(2,'0')+':00';
 const levels=(p,sep='، ')=>p.bands.map(([a,b])=>number((a===b?Math.round(a):Math.round(a)+'–'+Math.round(b))+' m')).join(sep);
 const label=p=>!p?'دادهٔ ناکافی':levels(p,'<br>')||(p.points[0].t<0?'همه زیر صفر':'همه بالای صفر');
 function update(tile){
  if(panel.hidden)return null;
  const data=activeData();
  const id=[idx,displayModel,horizon,point().elev,selected,tlHour,revision].join('/');
  if(key!==id||source!==tile||data!==lastData||results!==lastResults){
   const rows=stage.temperatureRows();
   const profile=h=>freezingProfile(freezingSamples(rows,selected+'T'+clock(h)));
   const time=selected+'T'+clock(tlHour),next=profile(tlHour);
   previous=source===tile&&current&&next&&current.points.length===next.points.length&&
    current.points.every((p,i)=>p.z===next.points[i].z)?current:null;
   current=next;source=tile;lastData=data;lastResults=results;key=id;start=performance.now();
   q('bdi').textContent=clock(tlHour);
   q('.freeze-title').innerHTML=next?(next.bands.length?'تراز برآوردی · '+levels(next):'در بازهٔ نمونه‌ها · '+label(next)):'برای برآورد، دمای دو ارتفاع لازم است.';
   q('.freeze-key').hidden=!next;
   q('.freeze-samples').innerHTML=freezingSamples(rows,time).map(({z,t})=>{
    const valid=Number.isFinite(t);
    return '<span>'+number(z+' m')+'<strong class="'+(!valid?'':t<0?'cold':t>0?'warm':'zero')+'">'+number(valid?(Math.abs(t)<.05&&t!==0?t.toPrecision(1):t.toFixed(1))+' °C':'—')+'</strong></span>';
   }).join('');
   q('.freeze-times').innerHTML=[9,12,15].map(hour=>'<button data-freeze-hour="'+hour+'" aria-pressed="'+(hour===+tlHour)+'">'+number(clock(hour))+'<strong>'+label(profile(hour))+'</strong></button>').join('');
   let note='رنگ فقط بین نمونه‌های معتبر است.';
   if(next){
    const {points,bands}=next;
    if(bands.length===1&&bands[0][0]===bands[0][1]&&points[0].t*points.at(-1).t<0)
     note=points[0].t>0?'در بازهٔ نمونه‌ها، بالاتر از این تراز زیر صفر است.':'وارونگی دما؛ در بازهٔ نمونه‌ها، پایین‌تر از این تراز زیر صفر است.';
    if(bands.length===2&&bands.every(([a,b])=>a===b)&&points[0].t*points.at(-1).t>0)
     note=points[0].t>0?'بین دو تراز زیر صفر و در دو سوی آن بالای صفر است.':'بین دو تراز بالای صفر و در دو سوی آن زیر صفر است.';
    const one=p=>p?.bands.length===1&&p.bands[0][0]===p.bands[0][1]?p.bands[0][0]:null;
    const am=one(profile(9)),pm=one(profile(15));
    if(am!==null&&pm!==null&&Math.abs(pm-am)>=1)
     note+=pm>am?' تراز عصر بالاتر از صبح است.':' تراز عصر پایین‌تر از صبح است.';
   }
   q('p').textContent=next?note+freezingWeather(rows,time):'برای تکمیل داده‌ها، ارتفاع دیگری را از فهرست پایین نقشه انتخاب کنید.';
   const stamps=rows.map(r=>r.stamp).filter(Number.isFinite);
   q('small').textContent='دمای هوای پیش‌بینی‌شده، نه مرز برف یا یخ سطحی.'+(stamps.length?' قدیمی‌ترین دادهٔ ذخیره‌شده: '+new Date(Math.min(...stamps)).toLocaleString('fa-IR',{timeZone:'Asia/Tehran',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'');
  }
  if(!current)return null;
  const f=previous&&!motion.matches?Math.min(1,(performance.now()-start)/360):1;
  if(f>=1){previous=null;return current}
  requestAnimationFrame(invalidate);
  return freezingProfile(current.points.map(({z,t},i)=>({z,t:previous.points[i].t+(t-previous.points[i].t)*f*f*(3-2*f)})));
 }
 window.addEventListener('storage',e=>{if(e.key?.startsWith('cache:')){revision++;if(!panel.hidden)invalidate()}});
 return {update,identity:()=>key};
}
