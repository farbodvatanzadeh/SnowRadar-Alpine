const picker=document.getElementById('displayModel');
for(const option of picker.options){
 if(option.value==='auto'||option.value==='0')option.textContent=forecastMode(option.value).title;
}
const help=document.createElement('p');
help.className='sub';help.id='forecast-mode-help';
picker.setAttribute('aria-describedby',help.id);
picker.parentElement.after(help);

const cache=new WeakMap();
function dayViews(data){
 if(!data)return new Map();
 if(!cache.has(data)){
  const days=new Map();
  for(const [date,indices] of Object.entries(dataDays(data)))days.set(date,dailyWeather(data.hourly,indices));
  cache.set(data,days);
 }
 return cache.get(data);
}
const empty=dailyWeather(null,[]);
function description(view){
 if(view.icon===null)return view.label;
 return view.label+(view.partial?' · دادهٔ ناقص':'');
}
function icon(view){
 const el=wxIcon(view.icon);
 el.setAttribute('aria-label',description(view));
 if(view.flurries)el.classList.add('day-flurries');
 return el;
}
// A day selection represents the skiing window. Only an explicit timeline
// selection (including playback) switches the scene to an individual hour.
const paintSky=updateAppSky,selectHour=setTl;
let hourContext=null;
setTl=function(hour){
 hourContext=tlContext;
 selectHour(hour);
};
function syncSky(){
 if(tlContext!==hourContext)hourContext=null;
 const data=activeData(),view=dayViews(data).get(selected)||empty;
 const h=data?.hourly;
 const i=selected?(dataDays(data)[selected]||[]).find(j=>+h.time[j].slice(11,13)===tlHour):undefined;
 const code=h?.weather_code?.[i],hourly=hourContext!==null&&finite(code);
 paintSky(hourly?code:view.icon,tlHour,h?.wind_speed_10m?.[i]);
 // Preserve the daily scattered-snow indicator independently of the hourly scene.
 document.body.classList.toggle('day-flurries',view.flurries);
 $('appSky').toggleAttribute('data-hourly',hourly);
 const phase=skyPhase(tlHour);
 const orbit=phase==='night'?$('appMoon'):$('appSun');
 orbit.style.setProperty('--arc',(parseFloat(orbit.style.top)-19)*.12+'vh');
 orbit.style.setProperty('--east',parseFloat(orbit.style.left)*.28+'vw');
 const badge=$('weatherIcon');
 if(hourly){
  const time=String(tlHour).padStart(2,'0')+':00';
  const image=wxIcon(code,phase==='night');
  image.setAttribute('aria-label',time+' · '+image.getAttribute('aria-label'));
  badge.replaceChildren(image);
  badge.dataset.hour=time;
 }else if(badge.hasAttribute('data-hour')){
  delete badge.dataset.hour;
  badge.replaceChildren(icon(view));
 }
}
updateAppSky=syncSky;
function aimRange(){
 $('appSky').style.setProperty('--bearing', (30+Array.from(locKey()).reduce((v,c)=>(v*31+c.charCodeAt(0))%18,0))+'%');
}
function showDayViews(){
 aimRange();
 const data=activeData(),days=dayViews(data),view=days.get(selected)||empty;
 const mode=value=>forecastMode(picker.value,picker.selectedOptions[0]?.textContent,value);
 const selectedMode=mode(dayModelCount(selected));
 help.textContent=selectedMode.help;
 $('dailySource').textContent=picker.value==='auto'?selectedMode.title+' · '+selectedMode.source:selectedMode.source;
 const cards=$('days').querySelectorAll('button.day');
 const statusRow=$('compact16Body').querySelector('tbody > tr:first-child');
 const snowTotals=Array.from(days.keys(),date=>summary(data,date).snow);
 const peakSnow=Math.max(0,...snowTotals.filter(Number.isFinite));
 let i=0;
 for(const [date,day] of days){
  const card=cards[i];
  if(card){
   const image=icon(day),caption=document.createElement('small');
   caption.className='day-description';caption.textContent=description(day);
   card.querySelector('.wx')?.replaceWith(image);
   image.after(caption);
   const source=card.querySelector('small.muted');
   source.textContent=mode(dayModelCount(date)).source;
   const snow=source.previousElementSibling;
   if(peakSnow&&Number.isFinite(snowTotals[i])){
    snow.classList.add('snow-volume');
    snow.style.setProperty('--amount',100*snowTotals[i]/peakSnow+'%');
    snow.title='برف تازه نسبت به پربرف‌ترین روز این پیش‌بینی';
   }
  }
  if(statusRow?.cells[i+1])statusRow.cells[i+1].textContent=description(day);
  i++;
 }
 $('weatherIcon').replaceChildren(icon(view));
 $('condition').textContent=description(view)+' · کمینه / بیشینه';
 $('overview').dataset.sky=skyType(view.icon);
 syncSky();
 // Display names only; leave the stored model configuration and export identifiers intact.
 const name=forecastMode('0').source;
 const label=$('models').querySelector('.model > div:first-child')?.firstChild;
 if(label?.nodeType===3)label.data=name;
 const source=$('sources').querySelector('.sourcecard > b');if(source)source.textContent=name;
}
const renderDashboard=render;
render=function(){renderDashboard();showDayViews()};
showDayViews();

const comparison=$('sr3Compare');
if(comparison){
 const rename=()=>{const label=comparison.querySelector('.sr3-model > span:first-child');if(label)label.textContent='Best Match'};
 new MutationObserver(rename).observe(comparison,{childList:true});
 rename();
}
