// The existing worker owns the verified shell, DEMs and analytical layers.
// Each optional forecast snapshot is one atomic Cache Storage entry.
function offlineForecastValid(row){
 const h=row?.data?.hourly;
 return Number.isFinite(row?.stamp)&&row.stamp>0&&row.stamp<=Date.now()+60000&&
  Array.isArray(h?.time)&&h.time.length>0&&h.time.every(t=>typeof t==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(t))&&
  Array.isArray(h.temperature_2m)&&h.temperature_2m.length===h.time.length&&h.temperature_2m.some(Number.isFinite)&&
  Object.values(h).every(a=>Array.isArray(a)&&a.length===h.time.length);
}
async function resortDigest(text){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
 return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
async function readResortPack(cache,key,site){
 const entry=await cache.match(key);if(!entry)return null;
 const text=await entry.text();
 if(await resortDigest(text)!==entry.headers.get('x-sr-digest'))throw Error('بسته آسیب دیده است');
 const p=JSON.parse(text);
 if(p.schema!==1||p.site!==site||!p.rows?.length||!p.rows.every(r=>offlineForecastValid(r.row))||
    !p.rows.some(r=>r.height===p.height))throw Error('بسته ناقص است');
 return p;
}
async function writeResortPack(cache,key,p){
 if(!p.rows.length||!p.rows.every(r=>offlineForecastValid(r.row))||!p.rows.some(r=>r.height===p.height))throw Error('دادهٔ معتبر کافی نیست');
 const text=JSON.stringify(p);
 await cache.put(key,new Response(text,{headers:{'x-sr-digest':await resortDigest(text)}}));
 return readResortPack(cache,key,p.site);
}
function resortExpired(stamp,now=Date.now()){return !Number.isFinite(stamp)||now-stamp>=1800000}
queueMicrotask(()=>{
 const settings=document.querySelector('#settings details');
 if(!settings)return;
 const root=document.createElement('details');
 root.className='resort-offline';
 root.innerHTML='<summary>مدیریت آفلاین پیست‌ها</summary><select aria-label="پیست آفلاین"></select><div role="status"></div><div class="kit-actions"><button>آماده‌سازی</button><button>تازه‌سازی</button><button>حذف بسته</button></div><small>بسته از پیش‌بینی‌های موجود ساخته می‌شود. برای دریافت تازه، پیست را در برنامه انتخاب کنید. حذف بسته، حافظهٔ عادی و نقشهٔ مشترک را پاک نمی‌کند.</small>';
 settings.append(root);
 const select=root.querySelector('select'),status=root.querySelector('[role=status]'),[prepare,manual,remove]=root.querySelectorAll('button');
 for(const i of [1,0,2])select.add(new Option(resorts[i].name,i));
 const base=new URL('./',location.href),scope=encodeURIComponent(base.pathname);
 const store=()=>caches.open('snowradar-resorts-v1:'+scope);
 const key=i=>new URL('offline-resort-'+i,base).href;
 const build=document.querySelector('meta[name="snowradar-build"]').content;
 const live=document.createElement('small');live.className='sr-cache-age';live.dir='rtl';
 const date=t=>new Date(t).toLocaleString('en-GB',{timeZone:'Asia/Tehran',hour12:false});
 const time=t=>'<bdi dir="ltr">'+date(t)+'</bdi>';
 const size=n=>'<bdi dir="ltr">'+(n/1048576).toFixed(2)+' MiB</bdi>';
 const refresh=document.getElementById('refresh');
 const badge=document.querySelector('.ski-stage');
 if(badge)badge.before(live);
 let serial=0,busy=false,reconnect,verified,lastSync=0;
 function currentSite(i){
  const p={...resorts[i],...custom[i]};
  return p.lat===resorts[i].lat&&p.lon===resorts[i].lon;
 }
 function addresses(i,z){
  return urls().map(address=>{
   const u=new URL(address);
   u.searchParams.set('latitude',resorts[i].lat);u.searchParams.set('longitude',resorts[i].lon);u.searchParams.set('elevation',z);
   return u.href;
  });
 }
 function snapshot(i){
  if(!currentSite(i))throw Error('مختصات سفارشی پشتیبانی نمی‌شود');
  const heights=elevationPresets[i],height=custom[i]?.elev??heights[2],rows=[];
  for(const z of new Set([...heights,height])){
   addresses(i,z).forEach((url,j)=>{
    const r=i===idx&&point().elev===z&&!refresh.disabled&&offlineForecastValid(results[j])?results[j]:get('cache:'+url,null);
    if(offlineForecastValid(r))rows.push({height:z,url,row:{stamp:r.stamp,data:r.data,limited:!!r.limited}});
   });
  }
  return {site:i,schema:1,height,horizon,rows};
 }
 async function shell(force=false){
  if(!navigator.serviceWorker?.controller)throw Error('پوستهٔ آفلاین هنوز آماده نیست');
  const name='snowradar-shell-v1:'+scope+':'+build;
  if(!(await caches.keys()).includes(name))throw Error('پوستهٔ آفلاین یافت نشد');
  const c=await caches.open(name),files=['index.html','manifest.webmanifest','apple-touch-icon.png','icon-192.png','icon-512.png','__shell_verified__'];
  const parts=await Promise.all(files.map(f=>c.match(new URL(f,base).href)));
  if(parts.some(r=>!r?.ok))throw Error('پوسته ناقص است');
  if(verified&&!force)return verified;
  const meta=await parts.pop().json(),html=await parts[0].clone().text();
  if(meta.build!==build||meta.hash!==await resortDigest(html))throw Error('اعتبار پوسته تأیید نشد');
  verified=(await Promise.all(parts.map(async r=>(await r.blob()).size))).reduce((a,b)=>a+b,0);
  return verified;
 }
 function activeLabel(){
  const stamps=results.filter(r=>Number.isFinite(r?.stamp)).map(r=>r.stamp);
  const old=stamps.length&&Math.min(...stamps);
  live.hidden=!old||(!resortExpired(old)&&navigator.onLine&&!results.some(r=>r?.cached));
  if(!live.hidden)live.innerHTML=(navigator.onLine?'از حافظه':'آفلاین')+(resortExpired(old)?' · قدیمی':'')+' · قدیمی‌ترین دریافت '+time(old)+' تهران';
 }
 function message(e){return e.name==='QuotaExceededError'?'فضای ذخیره‌سازی کافی نیست':e.message||'ذخیره‌سازی در دسترس نیست'}
 async function inspect(note=''){
  if(!root.open)return;
  const ticket=++serial,i=+select.value;
  const connection=!navigator.onLine?'آفلاین':refresh.disabled&&i===idx?'در حال دریافت پیش‌بینی…':'شبکه متصل';
  status.textContent=connection+' · در حال بررسی…';
  manual.disabled=busy||refresh.disabled||i!==idx||!navigator.onLine;
  prepare.disabled=busy||refresh.disabled;
  remove.disabled=busy;
  let body='';
  try{
   const bytes=await shell(),cache=await store(),p=await readResortPack(cache,key(i),i);
   if(p&&p.horizon===horizon)check(p,i);
   const candidate=snapshot(i),have=p?.rows.filter(r=>r.height===p.height)||[];
   const oldest=have.length?Math.min(...have.map(r=>r.row.stamp)):null;
   const compatible=p&&p.height===candidate.height&&p.horizon===horizon;
   const outdated=oldest&&resortExpired(oldest);
   body=(!p?'آماده نشده':!compatible?'ارتفاع یا بازه تغییر کرده':outdated?'ذخیره‌شده · قدیمی':have.length!==models.length?'ذخیرهٔ جزئی':'آمادهٔ آفلاین');
   body+='<br>پوستهٔ مشترک '+size(bytes)+' · '+(p?'بسته ':'برآورد ')+size(new Blob([JSON.stringify(p||candidate)]).size);
   if(p)body+='<br>'+have.length+' / '+models.length+' منبع · <bdi dir="ltr">'+p.height+' m</bdi><br>زمان دریافت (تهران) '+time(oldest)+' تا '+time(Math.max(...have.map(r=>r.row.stamp)));
   else if(!candidate.rows.length)body+='<br>ابتدا پیش‌بینی پیست را دریافت کنید.';
  }catch(e){body=message(e)}
  if(ticket!==serial)return;
  status.textContent=connection+(note?' · '+note:'')+' · ';
  const info=document.createElement('span');
  if(body.includes('<br>پوستهٔ مشترک'))info.innerHTML=body;
  else info.textContent=body;
  status.append(info);
 }
 function check(p,i){
  if(!p||p.horizon!==horizon)return null;
  const seen=new Set(),allowed=new Map();
  for(const r of p.rows){
   if(!allowed.has(r.height))allowed.set(r.height,addresses(i,r.height));
   if(!Number.isFinite(r.height)||!allowed.get(r.height).includes(r.url)||seen.has(r.url))throw Error('بسته نامعتبر است');
   seen.add(r.url);
  }
  return p;
 }
 async function save(i,automatic){
  const c=await store(),k=key(i);
  const old=await readResortPack(c,k,i),prior=check(old,i);
  if(automatic&&!prior)return;
  const next=snapshot(i);
  if(!next.rows.some(r=>r.height===next.height)){
   if(automatic)return;
   throw Error('ابتدا پیش‌بینی ارتفاع انتخابی را دریافت کنید');
  }
  if(old&&!prior&&next.rows.filter(r=>r.height===next.height).length!==models.length)
   throw Error('بازهٔ جدید ناقص است؛ بستهٔ قبلی حفظ شد');
  const rows=new Map(prior?.rows.map(r=>[r.url,r]));
  let changed=false;
  for(const r of next.rows)if((rows.get(r.url)?.row.stamp||0)<r.row.stamp){rows.set(r.url,r);changed=true}
  if(automatic&&!changed)return;
  if(prior?.rows.some(r=>r.height===prior.height)&&prior.height!==next.height&&next.rows.filter(r=>r.height===next.height).length<models.length&&automatic)return;
  next.rows=[...rows.values()].filter(r=>r.height===next.height||elevationPresets[i].includes(r.height));
  await shell(true);
  await writeResortPack(c,k,next);
 }
 async function operation(action){
  if(busy)return;
  busy=true;serial++;
  select.disabled=prepare.disabled=manual.disabled=remove.disabled=true;
  status.textContent='در حال پردازش…';
  let note;
  try{await action(+select.value);note='انجام شد'}catch(e){note=message(e)}
  finally{busy=select.disabled=false;inspect(note)}
 }
 prepare.onclick=()=>operation(i=>save(i,false));
 remove.onclick=()=>operation(async i=>(await store()).delete(key(i)));
 manual.onclick=()=>{if(+select.value===idx&&navigator.onLine&&!refresh.disabled)refresh.click()};
 root.ontoggle=()=>{verified=0;if(root.open&&idx<3)select.value=idx;inspect()};
 select.onchange=()=>inspect();
 async function settled(){
  activeLabel();
  if(refresh.disabled||busy||idx>2||!currentSite(idx)||!window.caches){if(!busy)inspect();return}
  const i=idx,address=urls().join('|');
  let error='';
  try{
   const c=await store(),p=check(await readResortPack(c,key(i),i),i);
   if(p&&idx===i&&address===urls().join('|')&&!refresh.disabled&&!busy){

    const keys=urls(),recovered=results.slice();
    let restored=false;
    for(const r of p.rows){
     const j=keys.indexOf(r.url),v=recovered[j];
     if(j>=0&&(!v?.data||v.cached&&v.stamp<r.row.stamp)){
      recovered[j]={...r.row,cached:true,warning:"بستهٔ ذخیره‌شده"};restored=true;
     }
     const key='cache:'+r.url;
     if(!offlineForecastValid(get(key,null))||get(key,null).stamp<r.row.stamp){
      put(key,r.row);

     }
    }

    // Recover missing sources only after the normal request cycle has settled.
    // No new download and no history entry for the restored data.
    if(restored){
     results=recovered;ensemble=buildEnsemble(results);
     const label=document.getElementById('status');
     label.textContent='بازیابی از بستهٔ آفلاین · '+results.filter(r=>r.data).length+' منبع';
     label.title=results.map(r=>r.warning||r.error).filter(Boolean).join(' | ');
     render();activeLabel();
    }
    if(navigator.onLine&&results.some(r=>r?.data&&!r.cached)){
     busy=true;
     try{await save(i,true)}finally{busy=false}
    }
   }
  }catch(e){error=message(e)}
  inspect(error);
 }
 new MutationObserver(settled).observe(refresh,{attributes:true,attributeFilter:['disabled']});
 function connection(){
  activeLabel();inspect();clearTimeout(reconnect);
  if(!navigator.onLine)return;
  const checkNetwork=()=>{
   if(!navigator.onLine||idx>2)return;
   if(refresh.disabled){reconnect=setTimeout(checkNetwork,1500);return}
   if(Date.now()-lastSync>30000&&(!results.length||results.some(r=>resortExpired(r?.stamp)))){
    lastSync=Date.now();load(false);
   }
  };
  reconnect=setTimeout(checkNetwork,1100);
 }
 window.addEventListener('online',connection);
 window.addEventListener('offline',connection);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){activeLabel();inspect()}});
 setInterval(()=>{if(!document.hidden){activeLabel();if(root.open&&!busy)inspect()}},60000);
 settled();
});
