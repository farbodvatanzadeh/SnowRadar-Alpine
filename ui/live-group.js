// No endpoint discovery, tokens or network activity on the production origin.
function mountainGroup(root,box,gps,tile,focus,invalidate){
 if(location.origin!=='https://localhost:4199'||window.top!==window)return null;
 const colors=['#287ce8','#b45af7','#e16a24','#00977d','#e13c73'];
 const resorts={dizin:'دیزین',tochal:'توچال',darbandsar:'دربندسر'};
 const card=document.createElement('details');
 card.className='ski-group';
 card.innerHTML=`<summary>گروه اسکی <small>آزمایشی · محلی</small></summary>
 <div class="sg-body"><div class="sg-status" role="status"></div>
 <div class="sg-entry"><input maxlength="24" placeholder="نام شما" aria-label="نام شما" class="sg-alias">
 <div class="sg-row"><input maxlength="24" placeholder="نام گروه" aria-label="نام گروه" class="sg-title">
 <select aria-label="پیست گروه"><option value="dizin">دیزین</option><option value="tochal">توچال</option><option value="darbandsar">دربندسر</option></select>
 <button data-sg="create">ساخت گروه</button></div>
 <div class="sg-row"><input dir="ltr" type="password" autocomplete="off" placeholder="لینک دعوت" aria-label="لینک دعوت" class="sg-code"><button data-sg="join">پیوستن</button></div></div>
 <div class="sg-active" hidden><div class="sg-info"></div>
 <div class="sg-admin"><div class="sg-row"><button data-sg="invite">دعوت یک نفر</button><button data-sg="revoke">لغو دعوت‌ها</button></div>
 <div class="sg-link" hidden><small>یک‌بار مصرف · حداکثر ۱۵ دقیقه · فقط برای فرد مورد اعتماد</small><div class="sg-row"><input readonly dir="ltr" aria-label="دعوت خصوصی"><button data-sg="copy">کپی</button></div></div></div>
 <small>با شروع اشتراک، اعضای فعلی و جدید گروه مکان دقیق، ارتفاع و دقت شما را تا توقف یا پایان گروه می‌بینند. سابقه ذخیره نمی‌شود. برای امداد نیست.</small>
 <button data-sg="share">شروع اشتراک مکان من</button><div class="sg-members"></div>
 <div class="sg-row"><input maxlength="24" placeholder="نام قرار" aria-label="نام قرار" class="sg-place"><button data-sg="meet">قرار روی نقشه</button></div>
 <div class="sg-row"><button data-sg="focus"></button><button data-sg="clear">حذف قرار</button></div>
 <div class="sg-row"><button data-sg="leave">خروج</button><button data-sg="end">پایان گروه</button></div></div><small class="sg-note" role="status"></small>
 </div>`;
 const locationPanel=root.querySelector('.atlas-location');
 locationPanel.after(card);
 const privacy=locationPanel.lastElementChild,localText=privacy.textContent;
 const q=s=>card.querySelector(s),btn=k=>q('[data-sg="'+k+'"]');
 const status=q('.sg-status'),notice=q('.sg-note'),list=q('.sg-members'),entry=q('.sg-entry'),active=q('.sg-active'),link=q('.sg-link');
 const say=t=>notice.textContent=t;
 const asTime=t=>new Date(t).toLocaleTimeString('en-GB',{timeZone:'Asia/Tehran',hour12:false});
 const num=t=>'\u2066'+t+'\u2069';
 const coords=f=>num(f.lat.toFixed(5)+', '+f.lon.toFixed(5));
 const dist=(a,b)=>{
  const r=Math.PI/180;
  const h=Math.sin((a.lat-b.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((a.lon-b.lon)*r/2)**2;
  return num(Math.round(12742000*Math.asin(Math.sqrt(Math.min(1,h))))+' m');
 };
 let room,session,me,socket,online=false,consent=false,ownWatch=false,placing=false,chosen,source,dem;
 let hits=[],retry,timer,lastSent=0,lastFix=0,lastAck=0,lastContact=0,attempt=0,inviteTimer;
 function readInvite(){
  const match=location.hash.match(/^#ski=([\w-]{43})$/);
  if(!match)return;
  history.replaceState(null,'',location.pathname+location.search);
  if(!room){
   q('.sg-code').value=match[1];card.open=true;
   say('نام خود را وارد کنید و پیوستن را بزنید.');
   setTimeout(()=>document.querySelector('[data-view=elevation]')?.click(),300);
  }
 }
 window.addEventListener('hashchange',readInvite);
 function send(data){
  if(socket?.readyState!==1||socket.bufferedAmount>16384)return false;
  socket.send(JSON.stringify(data));return true;
 }
 function forgetLink(){
  clearTimeout(inviteTimer);link.hidden=true;link.querySelector('input').value='';
 }
 function pause(){
  placing=false;
  if(!consent)return;
  consent=false;
  if(online&&!send({op:'pause'}))socket?.close();
  if(ownWatch)gps.stop();
  ownWatch=false;privacy.textContent=localText;
  const self=room?.members.find(m=>m.id===me);
  if(self){self.share=false;self.fix=null}
  render();
 }
 function reset(note){
  pause();clearTimeout(retry);clearInterval(timer);forgetLink();
  const old=socket;socket=null;old?.close();
  session=room=me=chosen=null;hits=[];online=false;lastAck=lastSent=lastFix=attempt=0;
  list.replaceChildren();q('.sg-info').textContent='';btn('focus').textContent='';
  render();say(note);invalidate();
 }
 function fresh(f){return !!f&&Date.now()-f.stamp<30000}
 function choose(id){
  const fix=id==='meet'?room.meet:room.members.find(m=>m.id===id)?.fix;
  if(!fix||!tile()||room.site!==tile().id)return;
  chosen=id;focus(fix);render();box.scrollIntoView({block:'center'});
 }
 function render(){
  const connected=online&&navigator.onLine;
  entry.hidden=!!room;active.hidden=!room;
  status.textContent=!navigator.onLine?'آفلاین · اشتراک در دسترس نیست':connected?'متصل':session?'قطع ارتباط · تلاش مجدد':socket?'در حال اتصال…':'اشتراک خاموش است';
  for(const k of ['join','create'])btn(k).disabled=!!socket||!navigator.onLine;
  if(!room)return;
  const own=room.members.find(m=>m.id===me),same=room.site===tile()?.id;
  if(!own)return;
  const here=gps.current();
  q('.sg-info').textContent=room.name+' · '+resorts[room.site]+' · '+num(room.members.length+'/5')+' · پایان '+num(asTime(room.end))+' تهران';
  if(!same)status.textContent+=' · نقشهٔ '+resorts[room.site]+' را انتخاب کنید';
  if(lastAck)status.textContent+=' · آخرین ارسال '+num(asTime(lastAck));
  q('.sg-admin').hidden=btn('end').hidden=!own.owner;
  for(const k of ['invite','revoke','clear','end','meet'])btn(k).disabled=!connected;
  btn('meet').disabled=!same||!connected;
  btn('share').disabled=!consent&&(!same||!connected);
  btn('share').textContent=consent?'توقف اشتراک مکان':'شروع اشتراک مکان من';
  btn('share').setAttribute('aria-pressed',String(consent));
  btn('meet').textContent=placing?'لغو انتخاب':'قرار روی نقشه';
  btn('focus').parentElement.hidden=!room.meet;
  btn('focus').textContent=room.meet?'◆ '+room.meet.name+(same&&here?' · '+dist(here,room.meet):''):'';
  const fragment=document.createDocumentFragment();
  for(const m of room.members){
   const f=m.fix,self=m.id===me;
   const state=!connected||!m.online?'قطع ارتباط':!m.share?'متوقف':!f?'در انتظار مکان':fresh(f)?'فعال':'قدیمی';
   const row=document.createElement('div'),b=document.createElement('button');
   row.className='sg-member';row.style.setProperty('--pin',colors[m.color]);
   b.textContent=m.name+(self?' (من)':'')+(m.owner?' · مدیر':'')+' · '+state;
   if(!f&&m.updated)b.textContent+=' · آخرین دریافت '+num(asTime(m.updated));
   if(f){
    const detail=document.createElement('small');
    detail.textContent=coords(f)+' · '+num('±'+Math.ceil(f.r)+' m')+(f.altitude===null?'':' · ارتفاع '+num(Math.round(f.altitude)+' m'))+' · '+num(asTime(f.at))+
     (!self&&same&&here?' · فاصله '+dist(here,f):'')+(room.meet?' · تا قرار '+dist(f,room.meet):'');
    b.append(detail);
   }
   b.disabled=!f||!same;b.onclick=()=>choose(m.id);row.append(b);
   if(own.owner&&!self){
    const kick=document.createElement('button');kick.textContent='حذف';kick.disabled=!connected;
    kick.onclick=()=>send({op:'remove',target:m.id});row.append(kick);
   }
   fragment.append(row);
  }
  list.replaceChildren(fragment);
 }
 function tick(){
  if(!session)return;
  const now=Date.now();
  if(room&&room.end<=now)return reset('گروه منقضی شد');
  if(consent&&!online&&now-lastContact>60000)pause();
  if(online&&now-lastContact>35000){socket.close();online=false;render();invalidate()}
  if(online&&now-lastContact>20000&&now-lastContact<21500)send({op:'ping'});
  if(room)for(const m of room.members)if(m.fix&&now-m.fix.stamp>=60000){m.fix=null;render();invalidate()}
  if(consent){
   if(document.hidden||root.hidden||!gps.enabled()||room.site!==tile()?.id)return pause();
   const f=gps.current();
   if(online&&f&&now-f.stamp<=20000&&f.stamp>lastFix&&now-lastSent>=10000){
    const {lat,lon,r,altitude,stamp}=f;
    if(send({op:'fix',lat,lon,r,altitude,stamp})){lastSent=now;lastFix=stamp}
   }
  }
  if(room?.members.some(m=>m.fix&&now-m.fix.stamp>=30000&&now-m.fix.stamp<32500)){render();invalidate()}
 }
 function reconnect(){
  clearTimeout(retry);
  if(session&&!socket&&navigator.onLine&&!document.hidden)retry=setTimeout(()=>open({op:'resume',token:session}),Math.min(15000,600*2**attempt++)+Math.random()*350);
 }
 function open(auth){
  if(socket||!navigator.onLine||!auth)return;
  say('');
  const ws=socket=new WebSocket('wss://localhost:4199/group');
  render();
  ws.onopen=()=>{if(ws===socket)send(auth)};
  ws.onclose=()=>{
   if(ws!==socket)return;
   online=false;socket=null;placing=false;
   if(!session)say('اتصال محلی برقرار نشد');
   render();invalidate();reconnect();
  };
  ws.onmessage=e=>{
   if(ws!==socket)return;
   const d=JSON.parse(e.data);lastContact=Date.now();
   if(d.type==='exit')return reset('عضویت پایان یافت');
   if(d.type==='error'){
    const msg=({name:'نام معتبر و غیرتکراری وارد کنید',invite:'دعوت نامعتبر، مصرف‌شده یا منقضی است',full:'ظرفیت اعضا یا دعوت‌ها تکمیل است',expired:'نشست پایان یافت',fix:'موقعیت معتبر تازه دریافت نشد'})[d.reason]||'درخواست پذیرفته نشد';
    if(!session||d.reason==='expired')return reset(msg);
    say(msg);return;
   }
   if(d.type==='session'){
    me=d.id;session=d.token||session;online=true;attempt=0;
    q('.sg-code').value='';clearInterval(timer);timer=setInterval(tick,1000);
    if(consent&&!document.hidden&&gps.enabled()&&room?.site===tile()?.id)send({op:'share',consent:true});
   }
   if(d.type==='state'){
    if(room?.members.length!==d.members.length)forgetLink();
    room=d;
    if(consent&&auth.op!=='resume'&&!room.members.find(m=>m.id===me)?.share)pause();
    auth={};
   }
   if(d.type==='invite'){
    forgetLink();link.hidden=false;link.querySelector('input').value=location.origin+'/#ski='+d.token;
    inviteTimer=setTimeout(forgetLink,900000);
   }
   if(d.type==='revoked'){forgetLink();say('دعوت‌ها لغو شد')}
   if(d.type==='ack'){
    lastAck=d.at;
    const self=room.members.find(m=>m.id===me);
    if(consent&&self)self.fix={...d.fix,at:d.at};
   }
   if(d.type==='point'){
    const m=room.members.find(p=>p.id===d.id);
    if(m){m.fix=d.fix;m.updated=d.fix.at}
   }
   if(d.type!=='pong'){render();invalidate()}
  };
 }
 btn('create').onclick=()=>open({op:'create',site:q('select').value,title:q('.sg-title').value,alias:q('.sg-alias').value});
 btn('join').onclick=()=>{
  const token=q('.sg-code').value.trim().split('#ski=').at(-1);
  if(!/^[\w-]{43}$/.test(token))return say('لینک دعوت معتبر وارد کنید');
  open({op:'join',alias:q('.sg-alias').value,token});
 };
 btn('share').onclick=()=>{
  if(consent)return pause();
  if(!room||!online||room.site!==tile()?.id||document.hidden||root.hidden)return;
  ownWatch=!gps.enabled();
  if(ownWatch)gps.start();
  if(!gps.enabled())return say('مکان‌یابی را بررسی کنید');
  consent=true;lastSent=0;lastFix=Date.now()-4000;
  privacy.textContent='اشتراک گروهی فعال است · برای امداد نیست';
  if(!send({op:'share',consent:true}))return pause();
  say('');render();
 };
 for(const op of ['invite','revoke','clear'])btn(op).onclick=()=>send({op});
 btn('copy').onclick=async()=>{
  const input=link.querySelector('input');
  try{await navigator.clipboard.writeText(input.value);say('دعوت کپی شد')}catch{input.select()}
 };
 btn('end').onclick=()=>{if(confirm('گروه برای همه پایان یابد؟'))send({op:'end'})};
 btn('leave').onclick=()=>{if(online)send({op:'leave'});reset('از گروه خارج شدید')};
 btn('focus').onclick=()=>choose('meet');
 btn('meet').onclick=()=>{
  if(!q('.sg-place').value.trim())return say('نام قرار را بنویسید');
  placing=!placing;render();say(placing?'نقطهٔ قرار را روی زمین انتخاب کنید':'');
  if(placing)box.scrollIntoView({block:'center'});
 };
 window.addEventListener('offline',()=>{online=false;socket?.close();render();invalidate()});
 window.addEventListener('online',()=>{render();reconnect()});
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){clearTimeout(retry);pause()}
  else{tick();render();reconnect()}
 });
 window.addEventListener('pagehide',()=>{pause();socket?.close()});
 window.addEventListener('pageshow',()=>{tick();reconnect()});
 card.ontoggle=()=>{if(!card.open)placing=false;render()};
 locationPanel.querySelector('button').addEventListener('click',()=>{if(!gps.enabled())pause()});
 readInvite();render();
 return {
  sharing:()=>consent,pause,
  sync(t){
   if(t!==source){source=t;dem=null;placing=false;q('select').value=t.id;render()}
  },
  tap(x,y,u,v,a){
   if(!room||tile()?.id!==room.site)return false;
   if(placing){
    dem??=toolkitDEM(tile());
    const p=dem.pick(u,v,a);
    if(p){send({op:'meet',title:q('.sg-place').value,lat:p.lat,lon:p.lon});placing=false;say('');render()}
    return true;
   }
   const hit=hits.find(h=>Math.hypot(x-h.x,y-h.y)<18);
   if(!hit)return false;
   choose(hit.id);return true;
  },
  draw(g,project){
   hits=[];
   if(!room||room.site!==tile()?.id||Date.now()>=room.end)return;
   g.save();g.textAlign='center';g.textBaseline='middle';g.font='600 12px Segoe UI';
   function pin(f,id,color,title,stale){
    const [x,y]=project(f);
    if(!Number.isFinite(x+y))return;
    g.globalAlpha=stale?.65:1;
    g.beginPath();g.arc(x,y,chosen===id?10:7,0,Math.PI*2);
    g.strokeStyle='white';g.lineWidth=2;g.fillStyle=stale?'#52657c':color;g.fill();g.stroke();
    const text=(stale?'قدیمی · ':'')+title,w=Math.min(130,g.measureText(text).width+16);
    const left=Math.max(2,Math.min(box.clientWidth-w-2,x-w/2));
    g.fillStyle='#0a243ef2';g.beginPath();g.roundRect(left,y-36,w,22,10);g.fill();
    g.fillStyle='white';g.fillText(text,left+w/2,y-25,w-8);
    hits.unshift({x,y,id},{x:left+w/2,y:y-25,id});
   }
   for(const m of room.members)if(m.fix&&m.id!==me&&Date.now()-m.fix.stamp<60000)
    pin(m.fix,m.id,colors[m.color],m.name,!online||!m.online||!fresh(m.fix));
   if(room.meet)pin(room.meet,'meet','#f1b214','◆ '+room.meet.name,!online);
   g.restore();
  }
 };
}
