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
// Keep the page sky on the daily description while retaining the timeline's day/night
// phase and wind animation. The timeline stage and its icon still use the actual hour.
const paintSky=updateAppSky;
updateAppSky=function(code,hour,wind){
 const view=dayViews(activeData()).get(selected)||empty;
 paintSky(view.icon,hour,wind);
 document.body.classList.toggle('day-flurries',view.flurries);
};
function showDayViews(){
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
 document.body.dataset.appSky=skyType(view.icon);
 document.body.classList.toggle('day-flurries',view.flurries);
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
