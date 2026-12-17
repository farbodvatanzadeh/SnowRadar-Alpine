// Run after the existing views have moved their live controls into place.
queueMicrotask(()=>{
 const by=id=>document.getElementById(id);
 const deck=document.querySelector('.vista-deck');
 if(!deck||typeof dashCfg==='undefined')return;
 function element(tag,cls,label){
  const node=document.createElement(tag);node.className=cls;
  if(label)node.textContent=label;
  if(tag==='button')node.type='button';
  return node
 }
 const secondary=['periods','compact16','trends','compare','sr-dash-6','extraHistory',
  'sr-dash-11','confidence','visibility-risk','snowradar-intelligence'];
 const save=()=>put('sr-dashboard-v2',dashCfg);
 const settings=by('settings');
 const pin=element('input','');pin.type='checkbox';
 const row=element('div','sr-dashrow'),label=element('label','');
 label.append(pin,' تنظیمات موقعیت و به‌روزرسانی');row.append(label);
 by('dashList').after(row);
 function syncSettings(){
  pin.checked=dashCfg.showSettings===true;
  settings.hidden=!pin.checked;
 }
 pin.onchange=()=>{dashCfg.showSettings=pin.checked;save();syncSettings()};
 const names={timeline:'خط زمانی پیش‌بینی',confidence:'جزئیات توافق مدل‌ها',
  'visibility-risk':'جزئیات دید و مه کوهستان','snowradar-intelligence':'تحلیل هوشمند و سوابق دقت',
  compare:'مقایسه مدل‌های هواشناسی',skiPro:'شرایط مسیر و بالابر',uvPanel:'شاخص UV'};
 // Capture clean labels before applyDash reads fold arrows and live dates.
 for(const id of dashDefault){
  const original=dashNames[id]||by(id).querySelector('h3,summary')?.textContent;
  if(original)dashNames[id]=original.replace(/[⌃⌄]/g,'').trim();
 }
 Object.assign(dashNames,names);
 function defaults(reset){
  // A legacy hidden list (including an empty list) or order can reflect a
  // deliberate choice. Do not infer new exclusions for customized layouts.
  if(reset||(!Array.isArray(dashCfg.hidden)&&!Array.isArray(dashCfg.order))){
   let folded={};
   if(!reset)try{folded=JSON.parse(localStorage.getItem('sr-section-fold-v1'))||{}}catch{}
   dashCfg.hidden=secondary.filter(id=>dashDefault.includes(id)&&folded[id]!==false);
   dashCfg.layoutRevision=3;
   if(!reset&&folded.settings===false)dashCfg.showSettings=true;
   save();
  }
  syncSettings();applyDash();
 }
 defaults(false);
 by('dashReset').addEventListener('click',()=>defaults(true));
 // The legacy Simple stylesheet suppresses technical panels even when checked.
 // Respect explicit opt-ins while leaving the other ski views in control.
 function optIns(){
  for(const id of secondary)by(id)?.classList.toggle('sr-opt-in',!dashCfg.hidden?.includes(id));
 }
 new MutationObserver(optIns).observe(by('dashList'),{childList:true});
 optIns();
 function reveal(id){
  const panel=by(id);if(!panel)return;
  if(document.body.dataset.skiView&&document.body.dataset.skiView!=='weather')document.querySelector('#skiTabs [data-view=weather]')?.click();
  panel.hidden=false;panel.style.display='';panel.classList.add('sr-opt-in');
  const details=panel.querySelector(':scope > details');
  if(details)details.open=true;
  if(panel.classList.contains('sr-folded'))panel.querySelector('.sr-fold-button')?.click();
  panel.scrollIntoView({block:'start'});
 }
 // Shortcuts open a hidden panel for this visit without pinning it.
 document.addEventListener('click',event=>{
  const link=event.target.closest('.sr3-bottom a[href^="#"],#sri-fog-link');
  if(link&&by(link.hash.slice(1))?.hidden)reveal(link.hash.slice(1));
 },true);
 settings.querySelector('details').addEventListener('toggle',event=>{
  if(!event.target.open&&!pin.checked)settings.hidden=true;
 });
 // Keep the actionable warning when the existing guide repeats it as a title.
 const warnings=by('smart-warnings'),title=by('smart-title');
 function deduplicate(){
  const repeated=[...warnings.children].some(b=>b.textContent===title.textContent);
  title.classList.toggle('sr-repeated-warning',repeated);
 }
 new MutationObserver(deduplicate).observe(warnings,{childList:true});
 deduplicate();
 const comparison=by('smart-compare').closest('details');
 if(comparison)comparison.open=false;

 // Reuse the engine's qualitative verdict. The weakest available component
 // explains the uncertainty without turning agreement into a probability.
 const confidence=element('button','sr-agreement');
 confidence.setAttribute('aria-controls','confidence');
 confidence.onclick=()=>reveal('confidence');
 const verdict=element('strong',''),reason=element('span','');
 confidence.append(verdict,reason);
 deck.querySelector('.vista-alert').after(confidence);
 const source=by('confidenceBody');
 function explain(){
  const title=source.querySelector(':scope > div:first-child > b')?.textContent;
  const rows=[...source.querySelectorAll('.confidence-row')].map(row=>{
   const match=row.querySelector('small')?.textContent.match(/(\d+)\s*\/\s*100/);
   return match&&{score:Number(match[1]),name:row.firstElementChild.textContent}
  }).filter(Boolean).sort((a,b)=>a.score-b.score);
  const high=title==='توافق بالا',low=title==='توافق کم';
  confidence.dataset.level=!rows.length?'unknown':low?'low':high?'high':'medium';
  verdict.textContent=!rows.length?'اطمینان نامشخص':high?'توافق زیاد مدل‌ها':low?'توافق کم مدل‌ها':'توافق نسبی مدل‌ها';
  const issue=rows.length&&(rows.length===1?'اختلاف مدل‌ها در ':'بیشترین اختلاف در ')+rows[0].name;
  const close=rows.length&&rows[0].score>=75;
  reason.textContent=!rows.length?'برای مقایسه، دادهٔ کافی از دو مدل نداریم':
   (high?'تغییر همچنان ممکن است':low?'برای تغییر پیش‌بینی آماده باشید':'پیش‌بینی ممکن است تغییر کند')+
   ' · '+(close?'برآوردهای '+rows.map(r=>r.name).join('، ')+' به هم نزدیک‌اند':issue)+
   (rows.length<3?' · داده ناقص است':'');
 }
 new MutationObserver(explain).observe(source,{childList:true});
 explain();

 // Keep the original metric nodes for the guide, warning buttons and graphs.
 const ski=by('skiPro'),metrics=by('skiProBody');
 const head=ski.querySelector('h3');
 head.querySelector('button')?.setAttribute('aria-label',names.skiPro);
 for(const n of head.childNodes)if(n.nodeType===3&&n.textContent.trim())n.textContent=names.skiPro;
 const summary=element('div','sr-route sr-fold-content');
 const more=element('button','sr-route-more sr-fold-content');
 function expand(open){
  ski.classList.toggle('sr-route-expanded',open);
  more.setAttribute('aria-expanded',String(open));
  more.textContent=open?'بستن جزئیات فنی':'جزئیات فنی و برف تجمعی';
 }
 more.onclick=()=>expand(!ski.classList.contains('sr-route-expanded'));
 expand(false);metrics.before(summary,more);
 function conditions(){
  const cards=[...metrics.querySelectorAll(':scope > .metric')];
  function read(prefix){
   return cards.find(c=>c.querySelector('small')?.textContent.startsWith(prefix))?.querySelector('b')?.textContent||'—'
  }
  summary.replaceChildren();
  for(const [name,value,action] of [
   ['احتمال اختلال بالابر',read('ریسک اختلال'),'وضعیت بالابر را از پیست بپرسید.'],
   ['خطر محو شدن مسیر در برف',read('ریسک Whiteout'),'در صورت افت دید، ادامه ندهید.']
  ]){
   const line=element('div',''),risk=element('strong','',value==='—'?'نامشخص':value);
   line.append(element('span','',name),risk);
   if(value==='زیاد'||value==='متوسط'){risk.className='sr-caution';line.append(element('small','',action))}
   summary.append(line)
  }
  const fog=element('button','sr-fog','دید و مه در هر ساعت');
  fog.onclick=()=>reveal('visibility-risk');summary.append(fog);
 }
 new MutationObserver(conditions).observe(metrics,{childList:true});conditions();

 // Optional Intelligence is read only from its existing local snapshot.
 // Match the exact resort coordinates, elevation and Tehran forecast hour.
 const insight=element('p','sr-insight');by('smart-selected').after(insight);
 const note=element('span','sr-snow-note');
 confidence.after(note);
 const sites=[['tochal',35.89,51.41],['dizin',36.03,51.42],['darbandsar',36.021309,51.465815]];
 let snapshot,expiry;
 function refreshInsight(){
  snapshot=null;
  if(by('sri-enabled').checked){
   try{snapshot=JSON.parse(localStorage.getItem('snowradar-intelligence-v1'))}catch{}
  }
  showInsight()
 }
 function showInsight(){
  clearTimeout(expiry);insight.textContent='';note.textContent='';
  const age=Date.now()-Date.parse(snapshot?.generatedAt);
  if(!by('sri-enabled').checked||snapshot?.schema!==1||!Array.isArray(snapshot.future)||!(age>=0&&age<8*3600000))return;
  const p=point(),site=sites.find(([,lat,lon])=>lat===p.lat&&lon===p.lon);
  if(!site||!selected)return;
  const hour=String(tlHour).padStart(2,'0')+':00';
  const target=Date.parse(selected+'T'+hour+':00+03:30');
  if(!Number.isFinite(target)||target<=Date.now())return;
  const snow=snapshot.future.find(r=>r?.site===site[0]+'-'+p.elev&&r.variable==='snowfall'&&Date.parse(r.target)===target);
  if(!snow)return;
  expiry=setTimeout(showInsight,Math.max(1,Math.min(target-Date.now(),8*3600000-age)+1));
  const prob=snow.probability;
  if(snow.mode==='experimental'&&Number.isFinite(prob)&&prob>=0&&prob<=1){
   note.textContent='احتمال برف در ساعت '+hour+' · '+Math.round(prob*100)+'٪ (آزمایشی)';
   insight.textContent='این احتمال برای بارش دست‌کم ۰٫۱ سانتی‌متر برف در ساعت '+hour+' است. مقدار برف روی مسیر ممکن است متفاوت باشد.';
  }else if(snow.disagreementRange?.length===2&&Array.isArray(snow.disagreementRange)&&snow.disagreementRange.every(Number.isFinite)){
   const [lo,hi]=snow.disagreementRange;
   if(hi>lo&&lo>=0&&hi.toFixed(1)!==lo.toFixed(1)){
    note.textContent='برف ساعت '+hour+' در مدل‌های ثبت‌شده · '+lo.toFixed(1)+' تا '+hi.toFixed(1)+' سانتی‌متر';
    insight.textContent='مدل‌ها دربارهٔ برف ساعت '+hour+' اختلاف دارند. پیش از حرکت مقدار برف تازه را دوباره بررسی کنید.';
   }
  }
 }
 const cacheObserver=new MutationObserver(refreshInsight);
 for(const id of ['sri-status','sri-stats'])cacheObserver.observe(by(id),{childList:true});
 by('sri-enabled').addEventListener('change',refreshInsight);
 const update=new MutationObserver(showInsight);
 for(const id of ['smart-selected','tlTime','days'])update.observe(by(id),{childList:true});
 window.addEventListener('storage',e=>{if(e.key==='snowradar-intelligence-v1')refreshInsight()});
 refreshInsight();
});
