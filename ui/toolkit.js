// Local metres follow the same tangent plane as tools/build-terrain.mjs.
// Use unexaggerated elevations for all measurements and horizon angles.
function toolkitDEM(tile){
 const {width:w,height:h,range,extra,eye,rgba}=tile,sign=tile.bearing===180?-1:1;
 const heights=new Float32Array(w*h);
 for(let i=0;i<heights.length;i++)heights[i]=((rgba[i*4]+rgba[i*4+1]/255)/64-2)*1800/1.32+eye;
 function elevation(x,y){
  const u=x/45+w/2-.5,v=(y+range)/45+extra-.5;
  if(u<0||v<0||u>=w-1||v>=h-1)return NaN;
  const i=Math.floor(u),j=Math.floor(v),k=j*w+i,a=u-i,b=v-j;
  return (heights[k]*(1-a)+heights[k+1]*a)*(1-b)+(heights[k+w]*(1-a)+heights[k+w+1]*a)*b;
 }
 const point=(x,y)=>({x,y,z:elevation(x,y),lat:tile.lat+y*sign/110960,lon:tile.lon+x*sign/(111320*Math.cos(tile.lat*Math.PI/180))});
 const world=p=>[p.x/1800,(p.z-eye)*1.32/1800,(range+p.y)/1800-1.35];
 function pick(horizontal,vertical,angle){
  const c=Math.cos(angle),s=Math.sin(angle);
  const at=d=>point((horizontal*c-d*s)*1800,(d*c+horizontal*s+1.35)*1800-range);
  let prev;
  for(let n=-320;n<=320;n++){
   const d=n/50,p=at(d),[x,z,y]=world(p);
   if(Math.abs(x)>4.5||y+1.35<.02-extra/40||y+1.35>5.97||!Number.isFinite(z)){prev=null;continue}
   const error=d*.76+z*.65-vertical;
   if(prev!=null&&error>=0&&prev<=0){
    let a=d-.02,b=d;
    for(let i=0;i<12;i++){
     const m=(a+b)/2;
     if(m*.76+world(at(m))[1]*.65>vertical)b=m;else a=m;
    }
    return at((a+b)/2);
   }
   prev=error;
  }
 }
 return {point,world,pick,elevation,sign};
}
function terrainMeasure(points,dem){
 let horizontal=0,straight=0,ground=0;
 const samples=[];
 if(points.length)samples.push({...points[0],distance:0});
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],x=b.x-a.x,y=b.y-a.y,len=Math.hypot(x,y);
  if(!len)continue;
  const steps=Math.ceil(len/30);
  straight+=Math.hypot(len,b.z-a.z);
  for(let j=1;j<=steps;j++){
   const p=dem.point(a.x+x*j/steps,a.y+y*j/steps);
   ground+=Math.hypot(len/steps,p.z-samples.at(-1).z);
   samples.push({...p,distance:horizontal+len*j/steps});
  }
  horizontal+=len;
 }
 const rise=points.length?points.at(-1).z-points[0].z:0;
 return {samples,horizontal,straight,ground,rise,angle:horizontal?Math.atan2(rise,horizontal)*180/Math.PI:null,percent:horizontal?100*rise/horizontal:null};
}
function mountainSkyline(p,dem){
 const heights=[];
 for(let deg=0;deg<360;deg++){
  const a=deg*Math.PI/180,x=Math.sin(a)*dem.sign,y=Math.cos(a)*dem.sign;
  let max=0;
  for(let d=45;d<27000;d+=45){
   const h=dem.elevation(p.x+d*x,p.y+d*y);
   if(!Number.isFinite(h))break;
   max=Math.max(max,(h-p.z)/d);
  }
  heights.push(Math.atan(max)*180/Math.PI);
 }
 return heights;
}
function horizonDay(site,date,offset,sky){
 const path=[];
 let sunrise=null,sunset=null,first=null,last=null,minutes=0;
 for(let m=0;m<1440;m+=2){
  const {azimuth:a,elevation:h}=alpineSun(site,date,m/60,offset);
  const k=Math.floor(a)%360,f=a-Math.floor(a),ridge=sky[k]*(1-f)+sky[(k+1)%360]*f;
  const lit=h>ridge;
  if(h>=-.833){sunrise??=m;sunset=m+2}
  if(lit){first??=m;last=m+2;minutes+=2}
  if(m%6===0)path.push({m,a,h,ridge,lit});
 }
 return {sunrise,sunset,first,last,minutes,path};
}

// Only directed, documented and currently confirmed open links are eligible.
// No nearest-node snapping and no connection inferred from terrain or lift lines.
function skiPath(graph,start,end,preference,now){
 if(!graph?.verified||!graph.source||!graph.nodes?.[start]||!graph.nodes?.[end]||start===end)return null;
 if(!Array.isArray(graph.edges))return null;
 const links=graph.edges.filter(e=>e?.verified&&e.source&&e.status==='open'&&Number.isFinite(e.expires)&&e.expires>now&&
  ['trail','lift'].includes(e.type)&&graph.nodes[e.from]&&graph.nodes[e.to]&&Number.isFinite(e.length)&&e.length>0&&
  Array.isArray(e.path)&&e.path.length>=2&&e.path.every(p=>p&&[p.x,p.y,p.z].every(Number.isFinite))&&
  [e.from,e.to].every((id,i)=>['x','y','z'].every(k=>graph.nodes[id][k]===e.path.at(i?-1:0)[k])));
 const queue=[{id:start,cost:0,length:0,edges:[]}],seen=new Set();
 while(queue.length){
  queue.sort((a,b)=>a.cost-b.cost);
  const p=queue.shift();
  if(p.id===end){
   if(p.edges.some(e=>e.type==='trail'))return {...p,rise:graph.nodes[end].z-graph.nodes[start].z};
   continue;
  }
  if(seen.has(p.id))continue;
  seen.add(p.id);
  for(const e of links.filter(e=>e.from===p.id)){
   const penalty=preference==='short'?0:e[preference];
   if(!Number.isFinite(penalty)||penalty<0||penalty>1)continue;
   queue.push({id:e.to,cost:p.cost+e.length*(1+penalty),length:p.length+e.length,edges:[...p.edges,e]});
  }
 }
 return null;
}

// Analysis only on vertices of an explicitly supplied network. Never infer links.
function skiConditions(graph,tile,dem,date,hour,offset,wind){
 const mask=Number.isFinite(wind.direction)&&wind.speed>0?alpineWindGrid(tile)(wind.direction).mask:null;
 const sample=p=>{
  const q=dem.point(p.x,p.y);
  if(!Number.isFinite(q.z))return null;
  const sun=alpineSun(q,date,hour,offset),v=alpineWindVector(sun.azimuth,tile.bearing);
  let lit=sun.elevation>0;
  for(let d=45;lit&&d<27000;d+=45){
   const z=dem.elevation(q.x+d*v[0],q.y+d*v[1]);
   if(!Number.isFinite(z))break;
   if(z>q.z+sun.rise*d)lit=false;
  }
  const col=Math.floor((p.x/45+tile.width/2)/2),row=Math.floor(((p.y+tile.range)/45+tile.extra)/2);
  return {lit:+lit,wind:mask?.[row*(tile.width/2)+col]/255};
 };
 const edges=[];
 for(const e of graph.edges){
  if(!Array.isArray(e?.path)||e.path.length<2||!e.path.every(p=>p&&[p.x,p.y,p.z].every(Number.isFinite)))continue;
  const samples=e.path.map(sample);
  if(samples.includes(null))continue;
  const avg=k=>samples.reduce((n,p)=>n+p[k],0)/samples.length;
  const gentle=Math.max(...e.path.slice(1).map((p,i)=>{
   const a=e.path[i];
   return Math.atan2(Math.abs(a.z-p.z),Math.hypot(a.x-p.x,a.y-p.y))/(Math.PI/2);
  }));
  edges.push({...e,sun:1-avg('lit'),shade:avg('lit'),wind:avg('wind'),gentle:e.type==='lift'?0:gentle});
 }
 return {...graph,edges};
}

function mountainTools(root,box,invalidate){
 const tools=document.createElement('details');
 tools.className='atlas-kit';
 tools.innerHTML='<summary>ابزارهای کوهستان</summary><div class="kit-grid"></div>';
 box.before(tools);
 const grid=tools.lastElementChild;
 const toggles=['sun','wind','freeze'].map(name=>root.querySelector('.'+name+'-toggle'));
 for(const b of toggles)grid.append(b.parentElement);
 const number=(x,unit='')=>'<bdi dir="ltr">'+x+(unit?' '+unit:'')+'</bdi>';
 const metres=n=>number(Math.round(n),'m');
 const distance=n=>metres(n)+' · '+number((n/1000).toFixed(2),'km');
 const clock=m=>m===null?'—':number(String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'));
 const sun=root.querySelector('#sunDetails'),horizon=document.createElement('details');
 horizon.className='kit-horizon';
 horizon.innerHTML='<summary>افق کوهستان و زمان تابش</summary><button class="kit-pick">انتخاب نقطه روی نقشه</button><div></div>';
 sun.append(horizon);
 const pickBtn=horizon.querySelector('button');
 const measure=document.createElement('details'),route=document.createElement('details');
 measure.className='kit-measure';route.className='kit-route';
 measure.innerHTML='<summary>اندازه‌گیری زمین</summary><div class="kit-actions"><button>افزودن</button><button>جابه‌جایی</button><button>حذف</button><button>پاک‌سازی</button></div><div class="kit-points"></div><div class="kit-values"></div><div class="kit-chart"></div><small>زمین تقریبی با گام 45 متر؛ برای نقشه‌برداری دقیق نیست. شیب میانگین کل مسیر است.</small>';
 route.innerHTML='<summary>پیشنهاد مسیر اسکی</summary><div></div>';
 grid.append(measure,route);
 const [add,move,remove,reset]=measure.querySelectorAll('button');
 const pointsBox=measure.querySelector('.kit-points'),values=measure.querySelector('.kit-values'),chart=measure.querySelector('.kit-chart');
 let tile,dem,points=[],profile,chosen=-1,highlight,mode='',target,sky,day,dayKey='',stamp='',line=[],graph;
 const networks=Object.create(null); // Reserved for operator-verified resort graphs.
 function modes(next){
  mode=next;
  for(const [b,key] of [[add,'add'],[move,'move'],[pickBtn,'sun']])b.setAttribute('aria-pressed',String(key===mode));
  invalidate();
 }
 function display(){
  profile=terrainMeasure(points,dem);highlight=null;
  pointsBox.replaceChildren();
  points.forEach((p,i)=>{
   const b=document.createElement('button');b.textContent=String(i+1);b.setAttribute('aria-pressed',String(i===chosen));
   b.onclick=()=>{chosen=i;display();modes('move')};pointsBox.append(b);
  });
  move.disabled=remove.disabled=reset.disabled=!points.length;
  values.innerHTML=points.length?'نقطه '+number(chosen+1)+' · ارتفاع '+metres(points[chosen].z):'برای افزودن نقطه روی زمین بزنید. برای جابه‌جایی، شماره را انتخاب و روی محل جدید بزنید.';
  chart.replaceChildren();
  if(profile.horizontal){
   const {samples,horizontal,straight,ground,rise,angle,percent}=profile;
   values.innerHTML+='<div>افقی '+distance(horizontal)+'<br>مستقیم سه‌بعدی (جمع قطعات) '+distance(straight)+'<br>روی زمین '+distance(ground)+'<br>اختلاف '+metres(rise)+' · شیب '+number(angle.toFixed(1)+'°')+' / '+number(percent.toFixed(1)+'%')+'</div>';
   const zs=samples.map(p=>p.z),lo=Math.min(...zs),hi=Math.max(...zs);
   const coords=samples.map(p=>[(p.distance/horizontal*300).toFixed(1),(69-(p.z-lo)*60/Math.max(1,hi-lo)).toFixed(1)]);
   chart.innerHTML='<svg dir="ltr" viewBox="0 0 300 78"><polygon points="0,78 '+coords.join(' ')+' 300,78" fill="#50bafa38"/><polyline fill="none" stroke="#57c3ff" stroke-width="2" points="'+coords.join(' ')+'"/><circle r="4" fill="white" stroke="#126596"/></svg><input aria-label="پیمایش نیمرخ ارتفاع" dir="ltr" type="range" min="0" max="'+(samples.length-1)+'" value="0"><div></div>';
   const slider=chart.querySelector('input'),svg=chart.querySelector('svg');
   function cursor(i){
    const dot=svg.querySelector('circle');slider.value=i;highlight=samples[i];
    dot.setAttribute('cx',coords[i][0]);dot.setAttribute('cy',coords[i][1]);
    chart.lastElementChild.innerHTML='از آغاز '+metres(highlight.distance)+' · ارتفاع '+metres(highlight.z);invalidate();
   }
   slider.oninput=()=>cursor(+slider.value);
   svg.onpointerdown=e=>{svg.setPointerCapture(e.pointerId);track(e)};
   svg.onpointermove=e=>{if(e.buttons||e.pointerType==='mouse')track(e)};
   function track(e){
    const r=svg.getBoundingClientRect(),at=(e.clientX-r.left)/r.width*horizontal;
    cursor(samples.reduce((k,p,i)=>Math.abs(p.distance-at)<Math.abs(samples[k].distance-at)?i:k,0));
   }
   cursor(0);
  }
  invalidate();
 }
 add.onclick=()=>modes('add');move.onclick=()=>modes('move');
 remove.onclick=()=>{points.splice(chosen,1);chosen=points.length-1;display();modes('add')};
 reset.onclick=()=>{points=[];chosen=-1;display();modes('add')};
 pickBtn.onclick=()=>modes(mode==='sun'?'':'sun');
 function horizonInfo(){
  if(!tile||!horizon.open||sun.hidden||!tools.open||!selected)return;
  target??=dem.point(0,0);
  if(!Number.isFinite(target.z))return;
  sky??=mountainSkyline(target,dem);
  const offset=activeData()?.utc_offset_seconds??12600;
  const key=selected+'|'+offset;
  if(dayKey!==key){dayKey=key;day=horizonDay(target,selected,offset,sky)}
  const {path,sunrise,sunset,first,last,minutes}=day;
  const y=h=>91-Math.max(0,h);
  const arc=path.filter(p=>p.h>=0).map(p=>p.a+','+y(p.h)).join(' ');
  const ridge=sky.slice(45,316).map((v,i)=>(45+i)+','+y(v)).join(' ');
  const now=alpineSun(target,selected,tlHour,offset);
  const blocks=path.filter(p=>p.h>0&&p.h<=p.ridge).map(p=>'<circle cx="'+p.a+'" cy="'+y(p.h)+'" r="1.5" fill="#91bcec"/>').join('');
  horizon.lastElementChild.innerHTML='ارتفاع نقطه '+metres(target.z)+' · افق رو به خورشید '+number(sky[Math.round(now.azimuth)%360].toFixed(1)+'°')+
   '<svg viewBox="45 0 270 94"><polygon points="45,94 '+ridge+' 315,94" fill="#70abda75"/><polyline points="'+ridge+'" stroke="#8fdafa" fill="none"/><polyline points="'+arc+'" fill="none" stroke="#ffc85b" stroke-width="2"/>'+blocks+(now.elevation>0?'<circle cx="'+now.azimuth+'" cy="'+y(now.elevation)+'" r="4" fill="#ffce55" stroke="white"/>':'')+'</svg>'+
   '<span style="display:flex;justify-content:space-between"><span>غرب</span><span>آبی: سایهٔ کوه</span><span>شرق</span></span><br>طلوع و غروب نجومی '+clock(sunrise)+' تا '+clock(sunset)+'<br>اولین و آخرین تابش بالقوه '+clock(first)+' تا '+clock(last)+' · مجموع '+clock(minutes)+
   (first===null?' · تمام روز در سایه':('<br>سایه پس از طلوع '+number(first-sunrise,'min')+' · پیش از غروب '+number(sunset-last,'min')))+
   '<small>گام زمانی 2 دقیقه، گام شبکه 45 متر؛ موانع دور و ابر در این نمودار لحاظ نشده‌اند.</small>';
 }

 function routing(){
  line=[];graph=networks[tile.id];
  const body=route.lastElementChild;
  if(!graph?.verified||!graph.source){
   body.textContent='مسیریابی این پیست در دسترس نیست. اتصال تأییدشدهٔ مسیرهای اسکی و بالابرها و وضعیت فعالیت آن‌ها موجود نیست.';
   return;
  }
  body.innerHTML='<select aria-label="آغاز"></select><select aria-label="پایان"></select><select aria-label="اولویت"><option value="short">کوتاه</option><option value="wind">باد کمتر</option><option value="sun">آفتاب بیشتر</option><option value="shade">سایه بیشتر</option><option value="gentle">شیب ملایم</option></select><button>نمایش</button><button>پاک‌سازی</button><p></p><small>پیشنهاد اطلاعاتی؛ ایمنی یا خطر بهمن را تعیین نمی‌کند.</small>';
  const [a,b,pref]=body.querySelectorAll('select'),[go,clear]=body.querySelectorAll('button'),msg=body.querySelector('p');
  for(const [id,p] of Object.entries(graph.nodes))for(const select of [a,b])select.add(new Option(p.name,id));
  clear.onclick=()=>{line=[];msg.textContent='';invalidate()};
  a.onchange=b.onchange=pref.onchange=clear.onclick;
  go.onclick=()=>{
   const h=activeData()?.hourly,i=h?.time.indexOf(selected+'T'+String(tlHour).padStart(2,'0')+':00');
   const wind=alpineWindReading(h,i),stage=document.querySelector('.ski-stage');
   const freezing=freezingProfile(freezingSamples(stage.temperatureRows(),h?.time[i]));
   const scored=skiConditions(graph,tile,dem,selected,tlHour,activeData()?.utc_offset_seconds??12600,wind);
   const r=skiPath(scored,a.value,b.value,pref.value,Date.now());
   line=r?r.edges.flatMap(e=>e.path):[];
   msg.innerHTML=r?'اولویت '+pref.selectedOptions[0].text+' · '+distance(r.length)+' · تغییر ارتفاع '+metres(r.rise)+'<br>'+
    'دمای هوا، برف، دید، باد در ارتفاع انتخابی: '+[['temperature_2m','°C'],['snowfall','cm'],['visibility','m'],['wind_speed_10m','km/h']].map(([key,u])=>Number.isFinite(h?.[key]?.[i])?number(h[key][i].toFixed(1),u):'—').join(' · ')+'<br>تراز صفر تخمینی: '+(freezing?.bands.map(b=>[...new Set(b)].map(metres).join(' – ')).join('، ')||'—'):'مسیر تأییدشده در دسترس نیست.';
   invalidate();
  };
 }
 function refresh(){
  if(!tile||!tools.open)return;
  horizonInfo();
  if(route.open)routing();
 }
 horizon.ontoggle=()=>{if(horizon.open){measure.open=route.open=false;refresh();modes('sun')}else if(mode==='sun')modes('')};
 measure.ontoggle=()=>{
  if(measure.open){horizon.open=route.open=false;display();modes('add')}else if(mode==='move'||mode==='add')modes('');
  invalidate();
 };
 route.ontoggle=()=>{line=[];if(route.open){horizon.open=measure.open=false;modes('');refresh()}invalidate()};
 tools.ontoggle=()=>{
  if(!tools.open){
   for(const b of toggles)if(b.getAttribute('aria-expanded')==='true')b.click();
   measure.open=route.open=horizon.open=false;modes('');
  }else {refresh();invalidate()}
 };
 for(const b of toggles)b.addEventListener('click',()=>{
  if(b.getAttribute('aria-expanded')==='true'){
   tools.open=true;
   if(b!==toggles[0])horizon.open=false;
   else if(horizon.open)refresh();
  }else if(b===toggles[0])horizon.open=false;
 });
 return {
  update(source){
   if(!tools.open)return;
   if(tile!==source){
    if(mode==='move')mode='add';line=[];
    tile=source;dem=toolkitDEM(tile);points=[];chosen=-1;target=sky=day=null;dayKey=stamp='';display();
   }
   const key=selected+'|'+tlHour+'|'+displayModel+'|'+results[0]?.stamp;
   if(stamp!==key){stamp=key;refresh()}
  },
  tap(u,v,angle){
   if(!mode||!tools.open||!dem)return false;
   const p=dem.pick(u,v,angle);
   if(!p)return true;
   if(mode==='sun'){target=p;sky=null;dayKey='';horizonInfo();invalidate();return true}
   if(mode==='move')points[chosen]=p;
   else if(points.length<32){chosen=points.length;points.push(p)}
   else {values.textContent='حداکثر 32 نقطه؛ یک نقطه را حذف کنید.';return true}
   display();modes('add');return true;
  },
  draw(g,project){
   if(!tools.open||!dem)return;
   const xy=p=>project(dem.world(p));
   function marker(p,label,color){
    const [x,y]=xy(p);g.beginPath();g.arc(x,y,label?10:6,0,Math.PI*2);g.fillStyle=color;g.fill();g.strokeStyle='white';g.lineWidth=2;g.stroke();
    if(label){g.textAlign='center';g.font='bold 11px Segoe UI';g.fillStyle='white';g.fillText(label,x,y+4)}
   }
   const path=measure.open?profile?.samples:line;
   g.save();
   if(path?.length){
    g.beginPath();for(const p of path)g.lineTo(...xy(p));
    g.strokeStyle='#073154';g.lineWidth=5;g.stroke();g.strokeStyle='#69f2ff';g.lineWidth=2.5;g.stroke();
   }
   if(measure.open){
    points.forEach((p,i)=>marker(p,i+1,i===chosen?'#006db7':'#103956'));
    if(highlight)marker(highlight,'','#f17923');
   }
   if(target&&horizon.open&&!sun.hidden)marker(target,'','#ffa400');
   g.restore();
  }
 };
}
