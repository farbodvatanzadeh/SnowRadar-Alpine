(()=>{
 const get=id=>document.getElementById(id);
 const root=get('smart-skier');
 if(!root)return;
 const measure=(v,u)=>{
  if(!Number.isFinite(v))return '—';
  const precision=['cm','km/h','°C','km'].includes(u)?1:0;
  return v.toFixed(precision)+(u==='/100'||u==='%'?'':' ')+u;
 };
 const visibility=v=>v>=1000?measure(v/1000,'km'):measure(v,'m');
 const labels={unknown:'داده ناکافی',poor:'دید ضعیف',reduced:'کاهش دید',severe:'خطر کاهش شدید دید',no_signal:'بدون هشدار دید'};
 const order=['unknown','no_signal','reduced','poor','severe'];
 const adverse=row=>row&&order.indexOf(row.level)>=2;
 const text=(tag,value,parent)=>{const e=document.createElement(tag);e.textContent=value;parent.append(e);return e};
 // Share the original weather artwork across matching hours.
 const symbols=new Map();
 const ns='http://www.w3.org/2000/svg';
 const library=document.createElementNS(ns,'svg');
 library.setAttribute('width','0');library.setAttribute('height','0');
 library.setAttribute('aria-hidden','true');library.style.position='absolute';
 document.body.append(library);
 function hourIcon(code,night){
  const key=skyType(code)+(night?'-night':'-day');
  if(!symbols.has(key)){
   const svg=wxIcon(code,night).firstElementChild;
   svg.id='hour-'+key;
   library.append(svg);symbols.set(key,svg.id);
  }
  const image=document.createElementNS(ns,'svg');
  image.setAttribute('class','wx');image.setAttribute('aria-hidden','true');
  const use=document.createElementNS(ns,'use');
  use.setAttribute('href','#'+symbols.get(key));
  use.setAttribute('width','100%');use.setAttribute('height','100%');
  image.append(use);return image;
 }
 const modeKey='snowradar-skier-mode';
 function mode(value,save){
  const choice=value==='professional'?'professional':'simple';
  document.body.dataset.skierMode=choice;
  for(const b of root.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===choice));
  if(save)try{localStorage.setItem(modeKey,choice)}catch{}
 }
 let saved;try{saved=localStorage.getItem(modeKey)}catch{}
 // Only apply initial folds to panels without a stored personal choice.
 let folds={};
 try{folds=JSON.parse(localStorage.getItem('sr-section-fold-v1')||'{}')||{}}catch{}
 for(const id of ['compare','trends','confidence','extraHistory','sr-dash-11','sr-dash-6','compact16']){
  if(typeof folds[id]==='boolean')continue;
  const panel=get(id),button=panel?.querySelector(':scope > h3 .sr-fold-button');
  if(button){panel.classList.add('sr-folded');button.setAttribute('aria-expanded','false');button.setAttribute('aria-label','باز کردن بخش')}
  const details=panel?.querySelector(':scope > details');if(details)details.open=false;
 }
 mode(saved,false);
 for(const b of root.querySelectorAll('[data-mode]'))b.onclick=()=>mode(b.dataset.mode,true);
 const riskCache=new Map();let previousResults,previousData,lastKey;
 function risk(day){
  if(!day)return [];
  if(!riskCache.has(day)){
   const members=models.map((m,i)=>({id:m[1],...results[i]}));
   riskCache.set(day,SnowRadarVisibility.evaluate({members,combined:ensemble?{...ensemble,utc_offset_seconds:12600}:null,elevation:point().elev,day}).rows);
  }
  return riskCache.get(day);
 }
 function worst(rows){return rows.filter(r=>+r.time.slice(11,13)>=8&&+r.time.slice(11,13)<=16).reduce((a,b)=>!a||order.indexOf(b.level)>order.indexOf(a.level)?b:a,null)}
 function jump(id,time){
  const section=get(id);if(!section)return;
  section.hidden=false;section.style.display='';
  if(section.classList.contains('sr-folded'))section.querySelector('.sr-fold-button')?.click();
  const fold=section.querySelector(':scope > details');if(fold)fold.open=true;
  if(time&&id==='visibility-risk'){get('srv-hour').value=time;get('srv-hour').dispatchEvent(new Event('change'))}
  section.scrollIntoView({block:'start'});
 }
 function localDate(offset){return new Date(Date.now()+12600000+offset*86400000).toISOString().slice(0,10)}
 function compare(data){
  const host=get('smart-compare');host.replaceChildren();
  const cols=[0,1].map(offset=>{const day=localDate(offset),s=summary(data,day);return [measure(s.snow,'cm'),measure(s.lo,'°C')+' / '+measure(s.hi,'°C'),measure(s.wind,'km/h'),labels[worst(risk(day))?.level||'unknown'],productionQuality(data,day),measure(rankDay(data,day)?.score,'/100')]});
  const table=text('table','',host),tr=text('tr','',table);
  for(const title of ['شاخص','امروز','فردا'])text('th',title,tr);
  ['برف تازه','کمینه / بیشینه','باد','دید','کیفیت برف','امتیاز اسکی'].forEach((label,i)=>{const row=text('tr','',table);text('th',label,row);text('td',cols[0][i],row);const cell=text('td',cols[1][i],row);if(cols[0][i]!==cols[1][i])cell.className='different'});
 }
 function updateHour(){
  const time=get('tlTime').textContent;
  const button=[...get('smart-hours').children].find(b=>b.dataset.hour===time);
  for(const b of get('smart-hours').children)b.setAttribute('aria-pressed',String(b===button));
  const values=[...get('tlMetrics').children].filter(e=>['دما','سرعت باد این ساعت','باد','برف ساعتی','دید'].includes(e.querySelector('small')?.textContent)).map(e=>e.querySelector('small').textContent+' '+e.querySelector('b')?.textContent);
  get('smart-selected').textContent=button?[time,button.title,...values].join(' · '):'داده ساعتی موجود نیست';
 }
 function render(){
  const data=activeData(),key=[selected,point().lat,point().lon,point().elev,get('advice').textContent].join('|');
  if(previousResults===results&&previousData===data&&lastKey===key){updateHour();return}
  previousResults=results;previousData=data;lastKey=key;riskCache.clear();
  const day=selected,s=summary(data,day),rows=risk(day),low=worst(rows);
  const extra=prefix=>[...get('skiProBody').querySelectorAll('.metric')].find(e=>e.querySelector('small')?.textContent.startsWith(prefix))?.querySelector('b')?.textContent||'—';
  const best=extra('بهترین بازه'),quality=extra('کیفیت احتمالی'),lift=extra('ریسک اختلال'),white=extra('ریسک Whiteout');
  get('smart-place').textContent=[point().name,measure(point().elev,'m'),day?dateText(day):'—'].join(' · ');
  get('smart-title').textContent=adverse(low)?labels[low.level]:best!=='—'?'بازه پیشنهادی اسکی '+best:'بازهٔ مناسب مشخص نیست';
  const reasons=[];

  if(s.gust!==null)reasons.push('بیشترین تندباد '+measure(s.gust,'km/h'));
  if(lift!=='—')reasons.push('احتمال اختلال بالابر '+lift);
  if(adverse(low))reasons.push(labels[low.level]+' در ساعت '+low.time.slice(11));

  get('smart-reason').textContent=reasons.join(' · ')||'اطلاعات کافی برای جمع‌بندی موجود نیست.';
  get('smart-best').textContent=best;
  const indicators=get('smart-indicators');indicators.replaceChildren();
  for(const [label,value] of [['❄ برف تازه',measure(s.snow,'cm')],['❅ کیفیت برف',quality],['↝ شدت باد',measure(s.wind,'km/h')],['◉ دید افقی',visibility(s.vis)]]){const box=text('div','',indicators);text('small',label,box);text('strong',value,box)}
  const warnings=get('smart-warnings');warnings.replaceChildren();
  function warn(title,id,time){const b=text('button',title,warnings);b.type='button';b.onclick=()=>jump(id,time)}
  if(adverse(low))warn(labels[low.level],'visibility-risk',low.time);
  const fog=rows.find(r=>r.fogModels.length||r.inCloudModels.length);if(fog)warn('نشانه مه کوهستان','visibility-risk',fog.time);
  if(['زیاد','متوسط'].includes(white))warn('محو شدن دید در برف · '+white,'skiPro');
  if(['زیاد','متوسط'].includes(lift))warn('اختلال احتمالی بالابر · '+lift,'skiPro');
  const advice=get('advice').textContent;if(advice.startsWith('توجه: '))for(const item of advice.slice(6).split(' · ')){if(item==='دید محدود'&&adverse(low))continue;warn(item,'overview')}
  const strip=get('smart-hours');strip.replaceChildren();const hours=data?.hourly;
  for(const i of s.ii){const t=hours.time[i],hh=t.slice(11),row=rows.find(r=>r.time===t),inside=best!=='—'&&hh>=best.slice(0,5)&&hh<=best.slice(-5);
   const complete=['temperature_2m','weather_code','visibility','wind_gusts_10m','wind_speed_10m'].every(k=>Number.isFinite(hours[k]?.[i]));
   const state=adverse(row)||excludedFromWindow(hours,i)?'adverse':!complete?'missing':inside?'best':'unrated';
   const b=text('button','',strip);b.type='button';b.dataset.hour=hh;b.dataset.state=state;
   b.title=state==='adverse'?(adverse(row)?labels[row.level]:'باد، دید یا وضعیت هوا نامناسب است'):state==='missing'?'اطلاعات ناکافی':inside?'بازه مناسب‌تر اسکی':'خارج از بازه پیشنهادی';
   b.append(hourIcon(hours.weather_code?.[i],+hh.slice(0,2)<6||+hh.slice(0,2)>=18));text('bdi',hh.slice(0,2),b);
   b.setAttribute('aria-label',hh+' · '+weather(hours.weather_code?.[i])[1]+' · '+b.title);b.onclick=()=>{const range=get('tlRange');range.value=+hh.slice(0,2);range.dispatchEvent(new Event('input'))};
  }
  strip.scrollLeft=strip.querySelector('[data-hour="08:00"]')?.offsetLeft||0;
  compare(data);updateHour();age();
 }
 function age(){const stamp=Math.max(0,...results.map(r=>r?.stamp||0));get('smart-age').textContent=stamp?(Date.now()-stamp<60000?'همین حالا':measure(Math.max(0,Math.floor((Date.now()-stamp)/60000)),'دقیقه پیش')):'زمان دریافت نامشخص';get('smart-time').textContent=stamp?new Date(stamp).toLocaleString('fa-IR-u-nu-latn',{timeZone:'Asia/Tehran'}):'—'}
 let frame=0;function schedule(){if(!frame&&!document.hidden)frame=requestAnimationFrame(()=>{frame=0;render()})}
 const observer=new MutationObserver(schedule);
 for(const id of ['metrics','skiProBody','tlMetrics','status'])observer.observe(get(id),{childList:true});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){age();schedule()}});
 root.querySelector('.smart-foot').addEventListener('click',age);schedule();
})();
