// The ski views are readers of the dashboard state. Never request data for a peer.
(()=>{
const el=id=>document.getElementById(id);
const layout=document.querySelector('.outlook');
layout.insertAdjacentHTML('beforebegin','/*SKI_TABS*/');
const nav=el('skiTabs'),panel=document.createElement('section');
panel.id='skiPanel';panel.hidden=true;nav.after(panel);
const alertBox=document.querySelector('.vista-alert'),home=alertBox.parentNode;
const stage=document.createElement('div'),context=document.createElement('div');
context.className='ski-context';stage.className='ski-stage';
panel.append(context,stage);
const levels=['پایه','میانی','قله'];
let view='weather',basis=2,cache=new Map(),lastResults,frame,pendingTime;
const htmlNum=(v,u,d=1)=>'<bdi dir="ltr" class="sr-reading">'+fmt(v,d)+(finite(v)?'<small> '+u+'</small>':'')+'</bdi>';
const atHour=()=>String(tlHour).padStart(2,'0')+':00';
const icon=r=>wxIcon(r.code,false,tlHour,undefined,{
 loc:{...resorts[r.site],...custom[r.site]},code:r.code,speed:r.wind,snow:r.fall,rain:r.h?.rain?.[r.h.time.indexOf(selected+'T'+atHour())]
}).outerHTML;
const modelLabel=()=>displayModel==='auto'?'SnowRadar':displayModel==='0'?'Best Match':models[Number(displayModel)]?.[0]||'—';
function levelIndex(){return elevationPresets[idx]?.indexOf(point().elev)??-1}
function cached(site,height){
 const loc={...resorts[site],...custom[site]};
 const key=[loc.lat,loc.lon,height,horizon,displayModel].join('|');
 if(cache.has(key))return cache.get(key);
 const rows=urls().map((address,i)=>{
  if(displayModel!=='auto'&&Number(displayModel)!==i)return null;
  const u=new URL(address);
  for(const [k,v] of [['latitude',loc.lat],['longitude',loc.lon],['elevation',height]])u.searchParams.set(k,v);
  const old=get('cache:'+u.href,null)||get('cache:'+u.href.replace('%2Cuv_index',''),null);
  return finite(old?.stamp)&&Array.isArray(old?.data?.hourly?.time)?old:null;
 });
 const times=rows.filter(Boolean).map(r=>r.stamp);
 const data=displayModel==='auto'?buildEnsemble(rows):rows[Number(displayModel)]?.data;
 const out={data,stamp:times.length?Math.min(...times):null};
 if(cache.size>=6)cache.clear();
 cache.set(key,out);return out;
}
// Read-only profile for the atlas, sharing this view's cache and model selection.
stage.temperatureRows=()=>{
 if(lastResults!==results){cache.clear();lastResults=results}
 const active=point().elev;
 return [...new Set([...(elevationPresets[idx]||[]),active])].sort((a,b)=>a-b).map(z=>{
  const row=z===active?{data:activeData()}:cached(idx,z);
  return {z,h:row.data?.hourly,stamp:row.stamp};
 });
};
function reading(site,height){
 const active=site===idx&&height===point().elev;
 const {data,stamp}=active?{data:activeData()}:cached(site,height);
 const h=data?.hourly,i=h?.time?.indexOf(selected+'T'+atHour())??-1;
 const val=k=>i<0?null:h[k]?.[i],vis=val('visibility'),depth=val('snow_depth');
 const day=selected&&data?summary(data,selected):null;
 return {active,site,height,stamp,missing:i<0,temp:val('temperature_2m'),wind:val('wind_speed_10m'),
  gust:val('wind_gusts_10m'),vis:finite(vis)?vis/1000:null,code:val('weather_code'),
  depth:finite(depth)?depth*100:null,snow:day?.snow,fall:val('snowfall'),h,ii:day?.ii||[]};
}
function source(r){
 if(r.missing)return r.active?'داده‌ای برای این ساعت نیست':r.stamp?'این ساعت در حافظه نیست':'ذخیره نشده';
 if(r.active)return 'انتخاب فعلی';
 const t=new Date(r.stamp);
 return 'حافظه · <bdi dir="ltr" class="sr-reading">'+t.toLocaleString('en-GB',{timeZone:'Asia/Tehran',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})+'</bdi>';
}
const measure=(text,val,unit,d=1)=>'<div><span>'+text+'</span>'+htmlNum(val,unit,d)+'</div>';
function info(r){
 return '<div class="ski-values">'+measure('باد',r.wind,'km/h')+measure('دید',r.vis,'km')+measure('برف روز',r.snow,'cm')+'</div>';
}
const title=(fa,en)=>'<h2>'+fa+'<bdi dir="ltr" class="sr-reading">'+en+'</bdi></h2>';
const note=t=>'<p class="ski-note">'+t+'</p>';
const cacheNote='حافظه ممکن است قدیمی باشد · زمان قدیمی‌ترین دریافت به وقت تهران.';
function mountain(){
 const heights=elevationPresets[idx]||[point().elev];
 const rows=heights.map(v=>reading(idx,v)).reverse();
 const label=r=>levels[elevationPresets[idx]?.indexOf(r.height)]||'ارتفاع انتخابی';
 const pins=rows.map((r,j)=>'<button data-peak="'+r.height+'" aria-pressed="'+r.active+'" style="--x:'+ [47,63,34][j]+'%;--y:'+ [20,48,78][j]+'%">'+label(r)+' '+htmlNum(r.height,'m',0)+'</button>').join('');
 const path=rows.length===3?'<svg class="ski-route" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M47 20C41 26 74 35 63 48S29 63 34 78" fill="none" stroke="#fff" vector-effect="non-scaling-stroke" stroke-width="2.5" stroke-dasharray="3 5" stroke-linecap="round"/></svg>':'';
 const list=rows.map(r=>'<button class="ski-level" data-level="'+r.height+'" aria-pressed="'+r.active+'"><div class="ski-row"><strong>'+label(r)+' '+htmlNum(r.height,'m',0)+'</strong><span>'+source(r)+'</span>'+(!r.missing?icon(r):'')+htmlNum(r.temp,'°C')+'</div>'+(!r.missing?info(r):'')+'</button>').join('');
 return title('ارتفاعات','Mountain')+'<div class="ski-mountain"><div class="ski-scape">'+path+pins+'</div><div class="ski-levels">'+list+'</div></div>'+
 note((rows.length===1?'برای این پیست فقط ارتفاع انتخابی در دسترس است.':(levelIndex()<0?'ارتفاع سفارشی در بالای صفحه است. ':'')+'برای تغییر ارتفاع و دریافت پیش‌بینی، نقطه یا ردیف را بزنید. نما شماتیک است. '+cacheNote));
}
function compare(){
 const level=levelIndex(),tier=level<0?basis:level;
 const siteTitle=r=>{
  const name=resorts[r.site].name;
  if(r.site===idx)return '<h3>'+name+'</h3>';
  const saved=custom[r.site]?.elev??elevationPresets[r.site][2];
  return '<button class="ski-site" data-site="'+r.site+'" aria-label="انتخاب پیست '+name+' در ارتفاع '+saved+' متر">'+name+' <span aria-hidden="true">↗</span></button>';
 };
 const rows=[1,0,2].map(site=>reading(site,elevationPresets[site][tier]));
 const chooser=level<0?'<div class="ski-basis">'+levels.map((s,i)=>'<button data-basis="'+i+'" aria-pressed="'+(tier===i)+'">'+s+'</button>').join('')+'</div>':'';
 return title('مقایسه پیست‌ها','Compare')+chooser+note('ردهٔ '+levels[tier]+' در ساعت یکسان · ارتفاع واقعی پیست‌ها متفاوت است.')+
 '<div class="ski-compare">'+rows.map(r=>'<article class="'+(r.active?'ski-current':'')+'">'+siteTitle(r)+htmlNum(r.height,'m',0)+
 '<div class="ski-weather">'+(r.missing?'<span class="ski-empty">—</span>':icon(r))+'<strong>'+htmlNum(r.temp,'°C')+'</strong><span>'+(r.missing?'بدون داده':weather(r.code)[1])+'</span></div>'+info(r)+'<small>'+source(r)+'</small></article>').join('')+'</div>'+
 note('نام پیست را برای دریافت پیش‌بینی در ارتفاع ذخیره‌شدهٔ آن بزنید. '+cacheNote+' هشدارها برای انتخاب فعلی است.');
}
function ride(r){
 return title('روز اسکی','Ski Mode')+'<div class="ski-readout">'+icon(r)+'<div>'+htmlNum(r.temp,'°C')+'<strong>'+weather(r.code)[1]+'</strong></div></div><div class="ski-values">'+
 measure('دید افقی',r.vis,'km')+measure('سرعت باد',r.wind,'km/h')+measure('تندباد',r.gust,'km/h')+measure('برف این ساعت',r.fall,'cm')+'</div>'+
 '<div class="ski-jumps">'+[8,10,12,14,16].map(h=>'<button data-jump="'+h+'" aria-pressed="'+(tlHour===h)+'" '+(r.h?.time?.includes(selected+'T'+String(h).padStart(2,'0')+':00')?'':'disabled')+'>'+String(h).padStart(2,'0')+':00</button>').join('')+'</div>';
}
function snow(r){
 const values=r.ii.map(i=>r.h.snowfall?.[i]);
 const max=Math.max(0,...values.filter(finite));
 const bars=r.ii.map((i,j)=>{
  const t=r.h.time[i].slice(11,16),v=values[j];
  const size=finite(v)&&max>0?100*v/max:0;
  return '<button data-jump="'+Number(t.slice(0,2))+'" aria-pressed="'+(t===atHour())+'" aria-label="'+t+' · '+number(v,'cm',1)+'"><span>'+(finite(v)?'<i style="height:'+size+'%"></i>':'—')+'</span><small>'+(Number(t.slice(0,2))%3?'':t.slice(0,2))+'</small></button>';
 }).join('');
 const scale=Math.max(r.depth||0,r.snow||0,1);
 const bank=(v,caption)=>'<div class="ski-bank">'+caption+htmlNum(v,'cm')+'<div><i style="width:'+(finite(v)?100*v/scale:0)+'%"></i></div></div>';
 return title('برف','Snow')+'<div class="ski-snow">'+bank(r.depth,'عمق برف مدل · ساعت انتخابی')+bank(r.snow,'برف تازه · کل روز')+'</div>'+
 '<div class="ski-row"><strong>برف تازه در '+atHour()+'</strong>'+htmlNum(r.fall,'cm')+'</div>'+
 '<div class="ski-bars" dir="ltr">'+bars+'</div>'+note((max?'بیشترین بارش ساعتی '+htmlNum(max,'cm'):values.some(finite)?'بارش ثبت‌شده در پیش‌بینی صفر است':'دادهٔ ساعتی موجود نیست')+' · خط تیره یعنی داده موجود نیست.')+
 note('عمق و بارش، پیش‌بینی مدل هستند و وضعیت واقعی لایه‌های برف را نشان نمی‌دهند.');
}
function setHour(h){
 if(!Number.isInteger(h)||h<0||h>23)return;
 const slider=el('tlRange');slider.value=h;slider.dispatchEvent(new Event('input',{bubbles:true}));
}
function draw(){
 if(view==='weather'||document.hidden)return;
 if(lastResults!==results){cache.clear();lastResults=results}
 if(pendingTime&&!el('refresh').disabled){
  const wanted=pendingTime;pendingTime=null;
  if(wanted.key===locKey()) {
   const days=Object.keys(dataDays(activeData()));
   if(days.includes(wanted.day)){
    if(selected!==wanted.day)el('days').children[days.indexOf(wanted.day)]?.click();
    setHour(wanted.hour);
   }
  }
 }
 const focus=panel.contains(document.activeElement)?document.activeElement:null;
 const target=focus?.closest('[data-step],[data-day],[data-jump],[data-basis],[data-level],[data-peak]');
 const key=target?.getAttributeNames().find(k=>k.startsWith('data-'));
 const dates=Object.keys(dataDays(activeData())),n=dates.indexOf(selected);
 const btn=(name,v,label,disabled)=>'<button aria-label="'+label+'" data-'+name+'="'+v+'" '+(disabled?'disabled':'')+'><span>'+label+'</span><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="'+(v<0?'M9 5l7 7-7 7':'M15 5l-7 7 7 7')+'"/></svg></button>';
 context.innerHTML='<div>'+btn('day',-1,'روز قبل',n<=0)+'<strong>'+(selected?dateText(selected):'—')+'</strong>'+btn('day',1,'روز بعد',n<0||n===dates.length-1)+'</div><small>پیش‌بینی · <bdi>'+modelLabel()+'</bdi></small><div>'+btn('step',-1,'ساعت قبل',!selected||tlHour===0)+'<bdi dir="ltr" class="sr-reading">'+(selected?atHour():'—')+'</bdi>'+btn('step',1,'ساعت بعد',!selected||tlHour===23)+'</div>';
 const r=reading(idx,point().elev);
 stage.innerHTML=view==='elevation'?mountain():view==='compare'?compare():view==='ski'?ride(r):snow(r);
 if(view==='snow'){
  const bars=stage.querySelector('.ski-bars'),active=bars.querySelector('[aria-pressed=true]');
  if(active)bars.scrollLeft=active.offsetLeft-bars.offsetLeft+(active.offsetWidth-bars.clientWidth)/2;
 }
 if(key)panel.querySelector('['+key+'="'+target.getAttribute(key)+'"]')?.focus({preventScroll:true});
}
function schedule(){
 if(view==='weather'||frame)return;
 frame=requestAnimationFrame(()=>{frame=0;draw()});
}
function switchView(next){
 view=next;cache.clear();pendingTime=null;
 const overview=next==='weather';
 document.body.dataset.skiView=view;
 panel.hidden=overview;
 for(const b of nav.children)b.setAttribute('aria-pressed',String(b.dataset.view===view));
 if(overview){home.insertBefore(alertBox,el('daily'));stage.replaceChildren();return}
 if((next==='elevation'||next==='snow')&&!panel.style.getPropertyValue('--peak-image'))panel.style.setProperty('--peak-image',getComputedStyle(document.querySelector('#appSky .relief')).backgroundImage);
 context.after(alertBox);draw();
}
nav.onclick=e=>{
 const b=e.target.closest('button[data-view]');if(!b||view===b.dataset.view)return;
 switchView(b.dataset.view);
 if(nav.getBoundingClientRect().top<0)nav.scrollIntoView({block:'start'});
};
alertBox.addEventListener('click',e=>{if(view!=='weather'&&e.target.closest('button,a'))switchView('weather')},true);
panel.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||alertBox.contains(b))return;
 const d=b.dataset;
 if(d.site){
  if(el('refresh').disabled)return;
  const day=selected,hour=tlHour;
  el('resort').value=d.site;
  el('resort').dispatchEvent(new Event('change',{bubbles:true}));
  pendingTime={day,hour,key:locKey()};
 }else if(d.level||d.peak){
  const height=Number(d.level||d.peak);
  if(point().elev===height||el('refresh').disabled)return;
  const day=selected,hour=tlHour;
  chooseElevation(height);pendingTime={day,hour,key:locKey()};
 }else if(d.basis){basis=Number(d.basis)}
 else if(d.jump)setHour(Number(d.jump));
 else if(d.step)setHour(tlHour+Number(d.step));
 else if(d.day){
  const buttons=[...el('days').children],h=tlHour;
  buttons[buttons.indexOf(el('days').querySelector('.active'))+Number(d.day)]?.click();setHour(h);
 }
 schedule();
});
const observer=new MutationObserver(schedule);
for(const id of ['days','tlTime'])observer.observe(el(id),{childList:true});
observer.observe(el('refresh'),{attributes:true,attributeFilter:['disabled']});
document.addEventListener('visibilitychange',schedule);
window.addEventListener('storage',e=>{if(e.key?.startsWith('cache:')){cache.clear();schedule()}});
})();
