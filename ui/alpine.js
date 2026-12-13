// The original renderers own values and controls. Move live elements so their listeners survive.
(()=>{
 const get=id=>document.getElementById(id);
 const find=selector=>document.querySelector(selector);
 const make=(tag,cls,label)=>{
  const el=document.createElement(tag);
  el.className=cls;
  if(label)el.textContent=label;
  return el;
 };
 const deck=find('.control-deck'),hero=get('overview'),guide=get('smart-skier'),daily=get('daily');
 const layout=make('div','outlook');
 const primary=make('div','primary-column');
 daily.before(layout);
 primary.append(hero,guide);
 layout.append(daily,primary);
 // Selecting a date in the chart or ranking must also reveal it in the RTL strip.
 const dates=get('days');
 function revealDate(){
  const active=dates.querySelector('.day.active');
  if(!active)return;
  const item=active.getBoundingClientRect(),rail=dates.getBoundingClientRect();
  if(item.left<rail.left||item.right>rail.right)
   dates.scrollLeft+=(item.left+item.right-rail.left-rail.right)/2;
 }
 new MutationObserver(revealDate).observe(dates,{childList:true});
 daily.querySelector('.sr-fold-button')?.addEventListener('click',revealDate);
 revealDate();
 const tools=make('div','summit-tools');
 deck.before(tools);
 const options=make('button','options-toggle','گزینه‌ها');
 options.type='button';
 deck.id='forecast-options';
 options.setAttribute('aria-controls',deck.id);
 function reveal(open){
  deck.hidden=!open;
  options.setAttribute('aria-expanded',String(open));
  if(open&&deck.classList.contains('sr-folded'))deck.querySelector('.sr-fold-button').click();
 }
 options.onclick=()=>reveal(deck.hidden);
 reveal(false);
 tools.append(get('resort'),get('elevChoices'),options);
 const header=find('header');
 header.append(get('refresh'));
 get('refresh').setAttribute('aria-label','به‌روزرسانی پیش‌بینی');
 get('refresh').title='به‌روزرسانی پیش‌بینی';
 const switcher=find('.smart-toolbar');
 const status=make('div','report-line');
 status.append(switcher,get('status'));
 tools.after(status);
 // The global mode selector now lives outside the guide.
 switcher.addEventListener('click',()=>syncMode());
 function syncMode(){
  for(const button of switcher.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.mode===document.body.dataset.skierMode));
 }
 syncMode();

 find('.alpine-scene')?.remove();
 const info=find('.hero-info');
 const more=make('details','day-data sr-fold-content');
 more.append(make('summary','','جزئیات هوا و جهت باد'),info);
 hero.append(more);
 const highlight=make('div','highlights sr-fold-content');
 highlight.append(get('smart-indicators'),get('smart-warnings'));
 more.before(highlight);
 const skeleton=find('.sr4-skeleton');
 highlight.append(skeleton);
 const lower=make('div','ski-window');
 lower.append(get('smart-reason'));
 highlight.prepend(get('smart-title'));
 find('#smart-skier summary').after(lower);
 const confidence=make('span','confidence-tag');
 find('.sr-overview-title').append(confidence);
 const guideTitle=get('smart-heading');
 const legend=make('p','hours-key','سبز: بازهٔ پیشنهادی  ·  نارنجی: شرایط نامناسب  ·  خاکستری: خارج از بازه  ·  هاشور: دادهٔ ناکافی');
 get('smart-hours').after(legend);
 const rank=make('a','rank-link','روزهای برتر');
 rank.href='#skiRanking';
 function recommend(){
  const winner=find('#ranking .rankrow .grow b');
  rank.textContent=winner?'پیشنهاد: '+winner.textContent:'روزهای برتر';
 }
 new MutationObserver(recommend).observe(get('ranking'),{childList:true});
 recommend();
 rank.addEventListener('click',()=>openSection(get('skiRanking')));
 daily.querySelector('h3').append(rank);
 const updateRankingLink=()=>{rank.hidden=get('skiRanking').hidden};
 new MutationObserver(updateRankingLink).observe(get('skiRanking'),{attributes:true,attributeFilter:['hidden']});
 updateRankingLink();
 const controls=make('div','forecast-drawer');
 const horizonLabel=make('label','','بازهٔ پیش‌بینی');
 horizonLabel.htmlFor='horizon';
 controls.append(horizonLabel);
 controls.append(get('horizon'),get('displayModel'));
 deck.querySelector('.toolbar').append(controls);
 get('displayModel').setAttribute('aria-label','مدل پیش‌بینی');
 deck.querySelector('label[for=displayModel]').hidden=true;
 get('quickElev').setAttribute('aria-label','ارتفاع دلخواه به متر');
 get('horizon').setAttribute('aria-label','تعداد روزهای پیش‌بینی');
 find('.elev-title').firstElementChild.textContent='ارتفاع دلخواه';
 get('quickApply').textContent='اعمال ارتفاع';
 get('smart-indicators').setAttribute('aria-label','شاخص‌های روز');
 const caption=make('span','fresh-key','خط رنگی: دامنهٔ دما  ·  آبی: برف تازه در مقایسه با روزهای دیگر');
 caption.classList.add('sr-fold-content');
 daily.append(caption);
 const best=make('bdi','guide-time');
 guideTitle.append(best);
 function outlook(){
  const score=find('#confidenceBody > div:first-child > b.confidence-range')?.textContent;
  confidence.textContent=score?.includes('/100')||score?.includes('/ 100')?'توافق مدل‌ها  '+score:'توافق نامشخص';
  const window=get('smart-best').textContent;
  best.textContent=window==='—'?'':window;
  const title=get('smart-title').textContent;
  best.hidden=!best.textContent||title.includes(best.textContent);
 }
 const observe=new MutationObserver(outlook);
 for(const id of ['smart-title','confidenceBody'])observe.observe(get(id),{childList:true});
 outlook();
 const nav=find('.sr3-bottom');
 const rankingShortcut=make('a','best-shortcut','برترین‌ها');
 rankingShortcut.href='#skiRanking';
 const badge=make('span','rank-star');
 badge.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round"><path d="m12 2.8 2.9 6 6.6.9-4.8 4.7 1.2 6.6-5.9-3.1L6.1 21l1.2-6.6-4.8-4.7 6.6-.9Z"/></svg>';
 badge.setAttribute('aria-hidden','true');
 rankingShortcut.prepend(badge);
 nav.querySelector('[href="#settings"]').before(rankingShortcut);
 function showShortcut(){rankingShortcut.hidden=get('skiRanking').hidden}
 new MutationObserver(showShortcut).observe(get('skiRanking'),{attributes:true,attributeFilter:['hidden']});
 showShortcut();
 const topLink=nav.querySelector('a[href="#overview"]');
 nav.prepend(topLink);
 topLink.setAttribute('data-current','');
 topLink.addEventListener('click',event=>{
  event.preventDefault();event.stopImmediatePropagation();
  openSection(hero);window.scrollTo({top:0,behavior:'instant'});
  for(const a of nav.children)a.toggleAttribute('data-current',a===topLink);
 },true);
 const old=find('.jumpnav');
 for(const a of old.querySelectorAll('a'))if(!nav.querySelector('a[href="'+a.hash+'"]'))nav.append(a);
 old.remove();
 function openSection(section){
  if(!section)return;
  if(section.classList.contains('sr-folded'))section.querySelector('.sr-fold-button')?.click();
  const fold=section.querySelector(':scope > details');
  if(fold&&section!==hero)fold.open=true;
 }
 for(const a of nav.querySelectorAll('a')){
  a.addEventListener('click',()=>{
   openSection(get(a.hash.slice(1)));
   for(const link of nav.children)link.toggleAttribute('data-current',a===link);
  });
 }
 for(const head of document.querySelectorAll('.panel > h3,.deck-title')){
  const toggle=head.querySelector('.sr-fold-button');
  if(toggle)head.addEventListener('click',e=>{if(!e.target.closest('button,a,input,select'))toggle.click()});
 }
 const extra=make('details','more-models');
 extra.append(make('summary','','مقادیر برف و دما برای هر مدل'));
 get('models').before(extra);
 extra.append(get('models'));
 const changes=make('details','rank-details');
 changes.append(make('summary','','نمودار ستونی و اعداد روزانه'));
 get('chart').before(changes);
 changes.append(get('chart'),get('chartNote'));
 // Avoid a hidden guide resetting its preferred hour to midnight.
 const fold=guide.querySelector('details');
 fold.addEventListener('toggle',()=>{
  if(fold.open){
   const strip=get('smart-hours');
   strip.scrollLeft=strip.querySelector('[data-hour="08:00"]')?.offsetLeft||0;
  }
 });
 // Keep a single, legible hourly scale and start at the skiing window.
 const heat=get('sr3Heat');
 function positionHeat(){
  const strip=heat.querySelector('.sr3-heat-scroll');
  const start=strip?.querySelector('.aw-numeric');
  if(strip&&start)strip.scrollLeft=Math.max(0,8*(start.offsetWidth+4));
 }
 new MutationObserver(positionHeat).observe(heat,{childList:true});
 positionHeat();
 const deckInfo=get('status');
 const infoLabel=make('button','report-age');
 infoLabel.type='button';
 infoLabel.onclick=()=>{reveal(true);deck.scrollIntoView({block:'nearest'})};
 status.append(infoLabel);
 deck.append(deckInfo);
 function stamp(){
  infoLabel.textContent=get('refresh').disabled?'در حال دریافت…':!results.some(r=>r?.data)?'داده در دسترس نیست':results.some(r=>r?.cached)?'دادهٔ ذخیره‌شده':get('smart-age').textContent;
  infoLabel.title=deckInfo.textContent;
 }
 new MutationObserver(stamp).observe(get('smart-age'),{childList:true});
 new MutationObserver(stamp).observe(get('refresh'),{attributes:true,attributeFilter:['disabled']});
 stamp();
 // Sometimes hidden at first render in Simple mode.
 switcher.addEventListener('click',()=>requestAnimationFrame(positionHeat));

})();
