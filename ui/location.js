// Inverse of tools/build-terrain.mjs. Coordinates are WGS84, never illustration pixels.
function atlasPosition(tile,lat,lon){
 const sign=tile.bearing===180?-1:1;
 const x=sign*(lon-tile.lon)*111320*Math.cos(tile.lat*Math.PI/180)/1800;
 const z=(tile.range+sign*(lat-tile.lat)*110960)/1800;
 return [x,z];
}
function atlasInside([lat,lon],ring){
 let inside=false;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [a,b]=ring[i],[c,d]=ring[j];
  if((a>lat)!==(c>lat)&&lon<(d-b)*(lat-a)/(c-a)+b)inside=!inside;
 }
 return inside;
}
function atlasFix(tile,fix,now){
 const c=fix.coords,{latitude:lat,longitude:lon,accuracy:r}=c;
 if(!Number.isFinite(fix.timestamp)||now-fix.timestamp>20000||fix.timestamp>now+1000||
    ![lat,lon,r].every(Number.isFinite)||Math.abs(lat)>90||Math.abs(lon)>180||r<=0||r>100)
  return {error:'دقت مکان کافی نیست یا موقعیت قدیمی است'};
 const [x,z]=atlasPosition(tile,lat,lon);
 // Restrict to the rendered mesh, including uncertainty and sampling margins.
 if(Math.abs(x)+r/1800>4.45||z-r/1800<.03-tile.extra/40||z+r/1800>5.94)
  return {error:'خارج از محدودهٔ نقشه'};
 const valid=Number.isFinite;
 const speed=valid(c.speed)&&c.speed>=0?c.speed:null;
 const heading=speed>=1&&valid(c.heading)&&c.heading>=0&&c.heading<360?c.heading:null;
 const altitude=valid(c.altitude)&&valid(c.altitudeAccuracy)&&c.altitudeAccuracy>0&&c.altitudeAccuracy<=50?c.altitude:null;
 return {lat,lon,r,speed,heading,altitude};
}

function atlasLocation(root,context){
 const panel=document.createElement('div');
 panel.className='atlas-location';
 panel.innerHTML=`<div><button aria-pressed="false">فعال‌سازی مکان</button><button disabled><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><circle cx="12" cy="12" r="7" stroke="currentColor" fill="none" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="currentColor"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4" stroke="currentColor" stroke-width="2"/></svg>مکان من</button><button aria-pressed="false" disabled>دنبال‌کردن</button></div>
 <small role="status"></small><div class="gps-readings"></div>
 <small>فقط روی دستگاه · برای مسیریابی و امداد نیست</small>`;
 root.querySelector('.atlas-window').after(panel);
 const [toggle,center,follow]=panel.querySelectorAll('button');
 const status=panel.querySelector('[role=status]'),readings=panel.querySelector('.gps-readings');
 let watch=null,generation=0,expiry,fix,tracking=false,following=false,first=true;
 const say=s=>{if(status.textContent!==s)status.textContent=s};
 function manual(){
  following=false;follow.setAttribute('aria-pressed','false');context.cancel();
 }
 function clear(message){
  clearTimeout(expiry);fix=null;center.disabled=follow.disabled=true;
  readings.replaceChildren();say(message);context.cancel();context.refresh();
 }
 function stop(message='مکان خاموش است'){
  if(!tracking)return;
  generation++;tracking=false;
  if(watch!==null)navigator.geolocation.clearWatch(watch);
  watch=null;manual();clear(message);
  toggle.textContent='فعال‌سازی مکان';toggle.setAttribute('aria-pressed','false');
 }
 function receive(position){
  const tile=context.tile();if(!tile)return stop();
  const current=atlasFix(tile,position,Date.now());
  if(current.error)return clear(current.error);
  const {lat,lon,r,speed,heading,altitude}=fix={...current,stamp:position.timestamp};
  const boundary=context.boundary();
  const area=!boundary.length?'مرز پیست تأیید نشده':atlasInside([lat,lon],boundary)?'مرز پیست تقریبی است':'خارج از مرز تقریبی پیست';
  say((r>35?'دقت پایین · ':'')+area);
  readings.replaceChildren();
  function add(label,value){
   const el=document.createElement('span'),b=document.createElement('bdi');
   b.dir='ltr';b.textContent=value;el.append(label+' ',b);readings.append(el);
  }
  add('دقت','±'+Math.ceil(r)+' m');
  if(altitude!==null)add('ارتفاع دستگاه',Math.round(altitude)+' ± '+Math.ceil(position.coords.altitudeAccuracy)+' m');
  if(speed!==null)add('سرعت',(speed*3.6).toFixed(1)+' km/h');
  if(heading!==null)add('جهت',Math.round(heading)%360+'°');
  center.disabled=follow.disabled=false;
  clearTimeout(expiry);
  expiry=setTimeout(()=>clear('موقعیت قدیمی است · منتظر سیگنال'),Math.max(0,20000+position.timestamp-Date.now()));
  if(first||following)context.focus(fix);
  first=false;context.refresh();
 }
 toggle.onclick=()=>{
  if(tracking)return stop();
  if(!context.tile())return say('نقشه هنوز آماده نیست');
  if(!isSecureContext||!navigator.geolocation)return say('مکان‌یابی در این مرورگر یا اتصال در دسترس نیست');
  tracking=first=true;
  const ticket=++generation;
  say('در انتظار موقعیت دستگاه…');
  toggle.textContent='توقف مکان';toggle.setAttribute('aria-pressed','true');
  try{
   watch=navigator.geolocation.watchPosition(p=>{
    if(ticket===generation)receive(p);
   },e=>{
    if(ticket!==generation)return;
    if(e.code===1)stop('اجازهٔ مکان داده نشد');
    else clear(e.code===3?'دریافت مکان طول کشید':'سیگنال مکان در دسترس نیست');
   },{enableHighAccuracy:true,maximumAge:4000,timeout:15000});
  }catch{stop('مکان‌یابی در دسترس نیست')}
 };
 center.onclick=()=>{if(fix)context.focus(fix)};
 follow.onclick=()=>{
  if(following)return manual();
  if(!fix)return;
  following=true;follow.setAttribute('aria-pressed','true');context.focus(fix);
 };
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 window.addEventListener('pagehide',()=>stop());
 say('مکان خاموش است');
 return {manual,stop,current:()=>fix,enabled:()=>tracking,start:()=>{if(!tracking)toggle.click()}};
}
