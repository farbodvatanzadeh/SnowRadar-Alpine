// Presentation only. The production dashboard remains the sole source of
// forecasts, selected date, timeline hour, warnings and stored choices.
(()=>{
const get=id=>document.getElementById(id);
const q=selector=>document.querySelector(selector);
const make=(tag,cls,parent,content)=>{
 const el=document.createElement(tag);el.className=cls;
 if(parent)parent.append(el);
 if(content!==undefined)el.textContent=content;
 return el;
};
const paths={settings:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',close:'M6 6l12 12M6 18 18 6',pin:'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13ZM15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',peak:'M2 19 10 4l5 8 3-4 5 11H2Zm5-9 3 2 2-3',down:'m6 9 6 6 6-6',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',left:'m15 6-6 6 6 6',right:'m9 6 6 6-6 6',calendar:'M4 5h16v16H4ZM8 3v4m8-4v4M4 10h16m-12 5h1m5 0h1',snow:'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M3 11l4-1-1-4m15 7-4 1 1 4M6 18l1-4-4-1m15-7-1 4 4 1',wind:'M3 8h10a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M5 16h9a3 3 0 1 1-3 3',eye:'M2 12q10-15 20 0-10 15-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',drop:'M12 2Q5 11 5 15a7 7 0 1 0 14 0q0-4-7-13ZM9 15q0 3 3 3',info:'M21 12a9 9 0 1 0-18 0 9 9 0 1 0 18 0M12 11v6M12 7v.5',chart:'M3 4v16h18M6 15l4-6 4 3 7-8'};
const ico=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" class="sr-glyph"><path d="'+paths[k]+'"/></svg>';

const signs={skiPro:'peak',confidence:'chart',compact16:'calendar',uvPanel:'sun',extraHistory:'clock',dashSettings:'settings',visibilityRisk:'eye',settings:'settings',compare:'chart',skiRanking:'peak',overview:'peak',timeline:'clock',daily:'calendar'};
paths.sun='M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1';
const header=q('header'),menu=get('glassPop'),mode=q('.smart-toolbar'),tools=q('.summit-tools'),report=q('.report-line');
header.querySelector('svg').outerHTML='<svg width="42" height="42" viewBox="0 0 48 48"><path d="M3 38 20 7l9 15 5-7 12 23Z" fill="#94e9ff"/><path d="M3 38 20 7l9 15-7-4-3 6-4-2zM34 15l12 23-10-10-5 3-3-7Z" fill="#fff"/><path d="M3 38l21-10 22 10Z" fill="#4ab7df"/></svg>';
header.insertBefore(mode,q('.glass-tool'));
for(const b of mode.querySelectorAll('button'))b.textContent=b.dataset.mode==='simple'?'ساده':'حرفه‌ای';
get('glassToggle').innerHTML=ico('settings');
get('glassToggle').setAttribute('aria-label','ظاهر و شفافیت شیشه');
get('glassToggle').title='ظاهر و شفافیت شیشه';
const theme=make('div','vista-theme');theme.append('حالت نمایش',get('theme'));menu.prepend(theme);
report.prepend(get('refresh'));
report.append(q('.options-toggle'));
tools.before(report);
const pick=make('div','vista-place');
const label=make('span','',pick);
const height=make('bdi','sr-reading',pick);
pick.insertAdjacentHTML('afterbegin',ico('pin'));
pick.insertAdjacentHTML('beforeend',ico('down'));
pick.append(get('resort'));
const pin=make('div','vista-pin',tools);
pin.innerHTML=ico('peak');
const pinLabel=make('span','',pin);
const focus=make('div','vista-focus',tools);
const heading=make('div','vista-heading',focus);
const picture=make('span','',heading),degrees=make('bdi','sr-reading',heading);
const caption=make('div','vista-caption',focus);
const condition=make('b','',caption);
const apparent=make('span','',caption);
const stamp=make('bdi','sr-reading',caption);
focus.prepend(pick);focus.append(get('elevChoices'));
const daily=get('daily'),guide=get('smart-skier');
const deck=make('div','vista-deck');
daily.before(deck);
const stats=make('div','vista-stats',deck);
const alert=make('div','vista-alert',deck);
alert.append(get('smart-title'),get('smart-warnings'));
deck.append(daily);
const rail=make('section','vista-hours',deck);
const title=make('div','vista-title',rail);
const titleLabel=make('h3','',title);
titleLabel.innerHTML=ico('clock')+'پیش‌بینی ساعتی';
const clock=make('bdi','sr-reading',titleLabel);
const arrows=make('div','vista-arrows',title);
for(const [id,key,text] of [['tlPrev','left','ساعت قبل'],['tlNext','right','ساعت بعد']]){
 const b=make('button','',arrows);
 b.innerHTML=ico(key);b.setAttribute('aria-label',text);b.onclick=()=>get(id).click();
}
const fields=[['temperature_2m','دما','°C'],['wind_speed_10m','باد','km/h'],['visibility','دید','km'],['relative_humidity_2m','رطوبت','%']];
const switches=make('div','vista-switch',rail);
let field=0;
fields.forEach(([,name,unit],i)=>{
 const b=make('button','',switches,name);
 b.title=unit;b.onclick=()=>{field=i;paintStrip()};
});
const units=make('bdi','sr-reading',switches);
const viewport=make('div','vista-window',rail);
const strip=make('div','vista-strip',viewport);
const curve=document.createElementNS(q('header svg').namespaceURI,'svg');
curve.setAttribute('aria-hidden','true');
const overview=get('overview');
// Retain the original day summary and folding controls after the hourly rail.
for(const section of [overview,guide])section.classList.add('vista-section');
for(const [id,key] of Object.entries(signs)){
 const icon=get(id)?.querySelector(':scope > h3 .sr-fold-button>span:first-child,:scope > details > summary .sr-icon');
 if(icon)icon.innerHTML=ico(key);
}
for(const icon of document.querySelectorAll('.sr-icon'))if(!icon.querySelector('svg')&&icon.textContent.trim())icon.innerHTML=ico('info');
// Replace fallback header characters without touching accessible names or fold state.
for(const icon of document.querySelectorAll('.sr-fold-button>span:first-child')){
 if(!icon.querySelector('svg'))icon.innerHTML=ico('info');
}
const nav=q('.sr3-bottom');
if('IntersectionObserver' in window){
 const watchTop=new IntersectionObserver(([entry])=>nav.classList.toggle('at-summit',entry.isIntersecting));
 watchTop.observe(header);
}
const uv=q('.sr3-bottom a[href="#uvPanel"]');if(uv)uv.innerHTML=ico('sun')+' UV';
let stored={};
try{stored=JSON.parse(localStorage.getItem('sr-section-fold-v1')||'{}')||{}}catch{}
// Minimize secondary surfaces on first use. Never persist an inferred choice.
for(const id of ['timeline','skiPro','uvPanel','skiRanking']){
 const section=get(id),b=section.querySelector(':scope > h3 .sr-fold-button');
 if(typeof stored[id]==='boolean'||!b)continue;
 section.classList.add('sr-folded');b.setAttribute('aria-expanded','false');
 b.setAttribute('aria-label','باز کردن '+section.querySelector('h3').innerText.trim());b.title='باز کردن بخش';
}
const clockAt=i=>lastData.hourly.time[i].slice(11,16);
const value=(key,i)=>lastData?.hourly?.[key]?.[i];
const timeAt=i=>Number(clockAt(i).slice(0,2));
let indices=[],lastData,lastDate=false,previousHour,points=[],buttons=[];
const display=(n,unit)=>!finite(n)?'—':number(n,unit,unit==='%'?0:1);
const toKm=n=>finite(n)?n/1000:null;
const sample=(key,i)=>key==='visibility'?toKm(value(key,i)):value(key,i);
const statCells=[['snow','برف روز','cm'],['wind','باد','km/h'],['eye','دید افقی','km'],['drop','رطوبت','%']].map(([key,name,unit])=>{
 const row=make('div','vista-stat',stats);row.innerHTML=ico(key);
 const text=make('div','',row);make('span','',text,name);
 const reading=make('bdi','sr-reading',text);
 return n=>{reading.textContent=finite(n)?fmt(n,unit==='%'?0:1):'—';if(finite(n))make('small','',reading,' '+unit)};
});
function chart(){
 if(!buttons.length)return;
 const step=buttons[0].getBoundingClientRect().width;
 if(!step)return;
 const valid=points.filter(finite);
 const lo=Math.min(...valid),hi=Math.max(...valid);
 let path='',dots='',previous=null;
 points.forEach((v,j)=>{
  if(!finite(v)){previous=null;return}
  const x=(j+.5)*step,y=lo===hi?20:34-26*(v-lo)/(hi-lo);
  const mid=x-step/2;
  path+=previous===null?'M'+x+' '+y:'C'+[mid,previous,mid,y,x,y].join(' ');
  dots+='<circle cx="'+x+'" cy="'+y+'" r="'+(timeAt(indices[j])===tlHour?4.5:2.5)+'"/>';
  previous=y;
 });
 curve.setAttribute('width',String(step*buttons.length));
 const area=valid.length===points.length&&valid.length>1?'<path d="'+path+'V42H'+step/2+'Z" fill="url(#tint)"/>':'';
 curve.innerHTML=area+'<path d="'+path+'" stroke="currentColor" fill="none" stroke-width="2"/><g fill="currentColor">'+dots+'</g>';
}
function choose(center){
 const active=buttons.find((b,j)=>timeAt(indices[j])===tlHour);
 for(const b of buttons)b.setAttribute('aria-pressed',String(b===active));
 if(active&&center)viewport.scrollLeft=active.offsetLeft-(viewport.clientWidth-active.offsetWidth)/2;
 clock.textContent=active?clockAt(indices[buttons.indexOf(active)]):'—';
 arrows.firstChild.disabled=tlHour===0||!buttons.length;
 arrows.lastChild.disabled=tlHour===23||!buttons.length;
 chart();
}
function paintStrip(){
 const [key,,unit]=fields[field];
 units.textContent=unit;
 switches.querySelectorAll('button').forEach((b,j)=>b.setAttribute('aria-pressed',String(j===field)));
 strip.replaceChildren();points=indices.map(i=>sample(key,i));
 buttons=indices.map((i,j)=>{
  const hour=timeAt(i),code=value('weather_code',i),b=make('button','',strip);
  make('time','sr-reading',b,clockAt(i));
  b.append(wxIcon(code,hour<6||hour>=18,hour,i));
  const n=points[j];
  make('bdi','sr-reading',b,finite(n)?fmt(n,unit==='%'?0:1)+(field===0?'°':''):'—');
  b.setAttribute('aria-label',[clockAt(i),weather(code)[1],display(n,unit)].join(' · '));
  b.onclick=()=>{get('tlRange').value=hour;get('tlRange').dispatchEvent(new Event('input',{bubbles:true}))};
  return b;
 });
 if(buttons.length)strip.append(curve);else make('p','muted',strip,get('refresh').disabled?'در حال دریافت پیش‌بینی…':'دادهٔ ساعتی در دسترس نیست');
 choose(true);
}
function refresh(){
 const data=activeData(),changed=data!==lastData||selected!==lastDate||!indices.length;
 if(changed){
  indices=selected&&data?(dataDays(data)[selected]||[]):[];
  lastData=data;lastDate=selected;
  paintStrip();
  statCells[0](summarySnow(data));
  for(const cell of document.querySelectorAll('td.period-icon')){
   if(cell.querySelector('svg'))continue;
   const code=[0,2,3,45,61,73,95].find(n=>weather(n)[0]===cell.textContent.trim());
   if(finite(code))cell.replaceChildren(wxIcon(code));
  }
 }else if(previousHour!==tlHour)choose(true);
 previousHour=tlHour;
 const i=indices.find(i=>timeAt(i)===tlHour);
 const location=point(),code=value('weather_code',i);
 label.textContent=location.name;height.textContent=number(location.elev,'m');
 pinLabel.textContent=location.name+' · '+number(location.elev,'m');
 for(const b of get('elevChoices').children){const text=[...b.children].map(c=>c.textContent.trim()).filter(Boolean).join(' · ');b.setAttribute('aria-label',text);b.title=text}
 const temp=value('temperature_2m',i);
 degrees.textContent=finite(temp)?fmt(temp,1)+'°':'—';
 if(finite(temp))make('small','',degrees,'C');
 picture.replaceChildren(wxIcon(code,tlHour<6||tlHour>=18,tlHour,i));
 condition.textContent=weather(code)[1];
 apparent.textContent='دمای حسی ';
 make('bdi','sr-reading',apparent,display(value('apparent_temperature',i),'°C'));
 stamp.textContent=i===undefined?'—':clockAt(i);
 statCells[1](value('wind_speed_10m',i));statCells[2](toKm(value('visibility',i)));statCells[3](value('relative_humidity_2m',i));
}
function summarySnow(data){return selected&&data?summary(data,selected).snow:null}

const watch=new MutationObserver(refresh);
for(const id of ['tlTime','days'])watch.observe(get(id),{childList:true});
watch.observe(get('refresh'),{attributes:true,attributeFilter:['disabled']});
new ResizeObserver(()=>choose(true)).observe(viewport);
new MutationObserver(()=>{if(document.body.dataset.skierMode==='simple'&&field){field=0;paintStrip()}}).observe(document.body,{attributes:true,attributeFilter:['data-skier-mode']});
refresh();
})();
