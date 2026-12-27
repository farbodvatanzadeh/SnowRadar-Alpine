// The projected overlay uses exactly the atlas vertex transform. Display
// symbols are enlarged for legibility. No positions come from map pixels.
let resortMap={frame(){},lost(){},sync(){}};
queueMicrotask(()=>{
 const empty={lines:[],points:{},boundary:[]};
 const maps={tochal:empty,darbandsar:{...empty},dizin:'/*DIZIN*/'};
 const names={g:'تله‌کابین',c:'تله‌سیژ',s:'تله‌اسکی بشقابی یا میله‌ای',p:'اماکن'};
 const colors={g:'#57ffcc',c:'#ffce55',s:'#ff6e79'};
 const directory=['کلبه‌های چوبی','گیشه بلیت','سالن ورودی','مدرسه اسکی','پایگاه اورژانس','پایین کابین دره','پایین کابین شاله','پایین سیژ چمن','پایین کابین چمن','کافه چمن و سالن ویژه','بالای سیژ چمن','بالای کابین چمن','رستوران چمن','ایستگاه شاله · عنوان پایین در فهرست رسمی','پایین کابین قله','پایین سیژ قله','پایین سیژ سیچال','رستوران شاله','اسنک‌بار','رستوران آف پیست','بالای کابین دره','ورودی پارکینگ بالا','بالای کابین قله','بالای سیژ قله','بالای سیژ سیچال','رستوران قله سیچال'];
 // Printed map elevations only. Points without a clear adjacent label omit it.
 const stationPairs=[[6,21],[7,14],[8,11],[9,12],[15,23],[16,24],[17,25]];
 const labels={13:3015,21:3267,23:3653,25:3403};
 const root=document.createElement('section');
 root.id='resortAtlas';root.hidden=true;
 root.innerHTML=`<div class="atlas-top"><strong>نقشهٔ دیزین</strong><small>حرکت نمایشی · وضعیت فعالیت نامشخص</small></div>
 <small>بافت و پوشش برف شبیه‌سازی تخمینی است؛ بیانگر یخ یا وضعیت پیست نیست.</small>
 <div class="atlas-window" tabindex="0" aria-label="نقشه سه‌بعدی دیزین؛ کشیدن برای جابه‌جایی، دو انگشت برای بزرگ‌نمایی و چرخش">
 <canvas></canvas><canvas></canvas>
 <div class="atlas-tools">${[['in','+','بزرگ‌نمایی'],['out','−','کوچک‌نمایی'],['left','↶','چرخش چپ'],['right','↷','چرخش راست'],['reset','⌂','نمای اولیه']].map(([key,text,label])=>'<button data-op="'+key+'" aria-label="'+label+'">'+text+'</button>').join('')}</div>
 </div><div class="atlas-layers">${Object.keys(names).map(k=>'<button data-layer="'+k+'" style="--key:'+(colors[k]||'#98cfff')+'" aria-pressed="true">'+(k==='s'?'تله‌اسکی':names[k])+'</button>').join('')}</div>
 <select aria-label="انتخاب بالابر یا محل"><option value="">انتخاب بالابر یا محل</option></select>
 <output aria-live="polite"></output><small>ارتفاع‌ها از نقشهٔ پیست · مرز تقریبی · برای مسیریابی نیست</small>
 <small dir="ltr"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> · ODbL · Mapzen / NASA SRTM</small>`;
 const [base,overlay]=root.querySelectorAll('canvas'),box=root.querySelector('.atlas-window');
 const ctx=base.getContext('2d'),g=overlay.getContext('2d'),menu=root.querySelector('select'),info=root.querySelector('output');
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const layers={g:true,c:true,s:true,p:true};
 let tile,data,paint,visible=false,dirty=true,W,H,unit,zoom=1,angle=0,dx=0,dy=0;
 let hits=[],routeHits=[],state,key='',timer=0,stamp=0,wind=0,animTime=0;
 const stage=document.querySelector('.ski-stage');
 if(!stage)return;
 stage.before(root);
 const invalidate=()=>{dirty=true;if(visible&&!root.hidden)paint?.()};
 const sunlight=mountainSun(root,invalidate,motion);
 const windLayer=mountainWind(root,invalidate);
 const freeze=mountainFreezing(root,stage,invalidate,motion);
 const kit=mountainTools(root,box,invalidate);
 let glide=0;
 function cancel(){cancelAnimationFrame(glide);glide=0}
 function focusFix(fix){
  cancel();
  const [x,y]=project(position([fix.lat,fix.lon]));
  const startX=dx,startY=dy,start=performance.now();
  function step(now){
   const f=motion.matches?1:1-Math.pow(1-Math.min(1,(now-start)/320),3);
   dx=startX-f*(x-W/2)/unit;dy=startY+f*(y-H/2)/unit;
   invalidate();glide=f<1?requestAnimationFrame(step):0;
  }
  step(start);
 }
 const gps=atlasLocation(root,{
  tile:()=>tile,boundary:()=>data.boundary,focus:focusFix,cancel,
  refresh(){if(tile&&visible&&!root.hidden&&!document.hidden){drawOverlay(performance.now());if(!timer&&!motion.matches)timer=setTimeout(tick,qualityHz);}else g.clearRect(0,0,W,H)}
 });
 const group=mountainGroup(root,box,gps,()=>tile,fix=>{gps.manual();focusFix(fix)},invalidate);
 function sync(){
  const p=point(),site=terrainTiles.data.find(t=>t.lat===p.lat&&t.lon===p.lon);
  root.hidden=document.querySelector('.sr-weather-canvas')?.dataset.terrain!==site?.id||document.getElementById('appSky').classList.contains('sr-no-forecast')||!document.getElementById('appSky').classList.contains('sr-weather-ready')||!(document.body.dataset.skiView==='elevation'&&maps[site?.id]&&!document.getElementById('skiPanel').hidden);
  if(root.hidden){group?.pause();gps.stop();clearTimeout(timer);timer=0;tile=null;return}
  if(data!==maps[site.id]){
   group?.pause();gps.stop();data=maps[site.id];menu.length=1;
   angle=dx=0;zoom=1;dy=site.id==='tochal'?-1.35:0;
   const dizin=site.id==='dizin';
   const title='نقشهٔ '+({dizin:'دیزین',tochal:'توچال',darbandsar:'دربندسر'})[site.id];
   root.querySelector('strong').textContent=title;
   box.setAttribute('aria-label',title+' · حرکت، چرخش و بزرگ‌نمایی');
   for(const el of root.querySelectorAll('.atlas-layers,:scope > select,output,.atlas-top small,output+small'))el.hidden=!dizin;
   if(dizin){
   data.lines.forEach((l,i)=>menu.add(new Option(names[l.type]+' · '+l.name,'l'+i)));
   directory.forEach((s,i)=>menu.add(new Option((i+1)+' · '+s,'p'+(i+1))));
   explain();
   }
  }
  invalidate();
 }
 new MutationObserver(sync).observe(stage,{childList:true});
 new ResizeObserver(invalidate).observe(box);
 new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)invalidate();else if(!group?.sharing())gps.stop()}).observe(box);
 function explain(){
  const k=menu.value,n=+k.slice(1),line=data.lines[n];
  if(!k)info.textContent='روی خط یا ایستگاه بزنید · برای جابه‌جایی نقشه را بکشید.';
  else if(k[0]==='l'){
   const pair=stationPairs[n];
   info.textContent=names[line.type]+' '+line.name+' · '+(n>13?'فقط در دادهٔ باز نقشه':'مسیر تقریبی')+
    (pair?' · ایستگاه‌های '+pair.join(' و '):' · بالابر سطحی');
  }
  else info.textContent=directory[n-1]+(labels[n]?' · '+labels[n]+' m':'')+(data.points[n]?' · جای تقریبی':' · مختصات تأیید نشده؛ روی نقشه جانمایی نشده است.');
 }
 function position([lat,lon]){
  const [x,z]=atlasPosition(tile,lat,lon);
  const u=(x/12+.5)*tile.width-.5,v=z*40+tile.extra-.5;
  const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
  const h=(dx,dy)=>{const k=((j+dy)*tile.width+i+dx)*4;return (tile.rgba[k]+tile.rgba[k+1]/255)/64-2};
  return [x,((1-a)*h(0,0)+a*h(1,0))*(1-b)+((1-a)*h(0,1)+a*h(1,1))*b,z-1.35];
 }
 function project([x,h,z]){
  const c=Math.cos(angle),s=Math.sin(angle);
  return [W/2+unit*(x*c+z*s+dx),H/2-unit*((z*c-x*s)*.76+h*.65+dy)];
 }
 function center(){
  gps.manual();
  const k=menu.value,n=+k.slice(1),l=data.lines[n];
  const p=k[0]==='p'?data.points[n]:l?.path[Math.floor(l.path.length/2)];
  if(p&&tile&&k){
   dx=dy=0;const [x,y]=project(position(p));dx=(W/2-x)/unit;dy=(y-H/2)/unit;
   zoom=Math.max(zoom,k[0]==='p'?2.4:1.55);
  }
  explain();invalidate();
 }
 menu.onchange=()=>{
  const k=menu.value;
  if(k){
   const type=k[0]==='p'?'p':data.lines[+k.slice(1)].type;
   layers[type]=true;root.querySelector('[data-layer='+type+']').setAttribute('aria-pressed','true');
  }
  center();
 };
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 function move(x,y,scale,turn){
  gps.manual();
  zoom=clamp(zoom*scale,.82,8);angle+=turn;
  dx=clamp(dx+x/unit,-6,6);dy=clamp(dy-y/unit,-6,6);invalidate();
 }
 root.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  const {op,layer}=b.dataset;if(!op&&!layer)return;
  if(layer){
   layers[layer]=!layers[layer];b.setAttribute('aria-pressed',layers[layer]);
   if(!layers[layer]){menu.value='';explain()}
   invalidate();
  }else if(op==='reset'){gps.manual();zoom=1;angle=dx=0;dy=tile?.id==='tochal'?-1.35:0;menu.value='';explain();invalidate()}
  else move(0,0,op==='in'?1.32:op==='out'?1/1.32:1,op==='left'?-.26:op==='right'?.26:0);
 };
 const fingers=new Map();
 let tap;
 const pair=()=>{const [a,b]=fingers.values();return b?[Math.hypot(a.x-b.x,a.y-b.y),Math.atan2(b.y-a.y,b.x-a.x)]:null};
 overlay.onpointerdown=e=>{
  overlay.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  tap=fingers.size===1?[e.clientX,e.clientY]:null;
 };
 overlay.onpointermove=e=>{
  const a=fingers.get(e.pointerId);if(!a)return;
  const x=e.clientX-a.x,y=e.clientY-a.y,prev=pair();
  a.x=e.clientX;a.y=e.clientY;
  if(tap&&Math.hypot(a.x-tap[0],a.y-tap[1])>5)tap=null;
  const next=pair();
  if(!tap)move(x/fingers.size,y/fingers.size,prev?next[0]/Math.max(1,prev[0]):1,prev?next[1]-prev[1]:0);
 };
 overlay.onpointercancel=e=>{fingers.delete(e.pointerId);tap=null};
 overlay.onpointerup=e=>{
  fingers.delete(e.pointerId);if(!tap)return;tap=null;
  const x=e.offsetX,y=e.offsetY;
  if(group?.tap(x,y,(x-W/2)/unit-dx,(H/2-y)/unit-dy,angle))return;
  if(kit.tap((x-W/2)/unit-dx,(H/2-y)/unit-dy,angle))return;
  let best=16,id='';
  for(const [a,b,k] of hits){const d=Math.hypot(x-a,y-b);if(d<best){best=d;id=k}}
  if(!id)for(const [[a,b],[c,d],k] of routeHits){
   const u=c-a,v=d-b,t=clamp(((x-a)*u+(y-b)*v)/(u*u+v*v||1),0,1);
   const dist=Math.hypot(x-a-t*u,y-b-t*v);if(dist<best){best=dist;id=k}
  }
  if(data.lines.length){menu.value=id;explain();invalidate()}
 };
 overlay.addEventListener('wheel',e=>{e.preventDefault();move(0,0,Math.exp(-e.deltaY*.0012),0)},{passive:false});
 box.onkeydown=e=>{
  const v={ArrowLeft:[-32,0],ArrowRight:[32,0],ArrowUp:[0,-32],ArrowDown:[0,32]}[e.key];
  if(v){e.preventDefault();move(...v,1,0)}
 };
 function stroke(path,color,width){
  g.beginPath();path.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
  g.strokeStyle=color;g.lineWidth=width;g.stroke();
 }
 function badge(x,y,label,selected=false){
  g.direction='ltr';g.font='bold 12px Segoe UI';const w=g.measureText(label).width+11;
  g.fillStyle=selected?'#fff':'#082444eb';g.beginPath();g.roundRect(x-w/2,y-10,w,20,7);g.fill();
  g.fillStyle=selected?'#052443':'white';g.fillText(label,x,y+4);
 }
 function cabin(x,y,type,t){
  const size=Math.min(1.6,.89+zoom*.1);
  g.save();g.translate(x,y);g.scale(size,size);
  g.rotate(Math.sin(t*.002+x*.02)*Math.min(.11,Math.abs(wind)*.035));
  stroke([[0,0],[0,6]],'#123049',1.8);
  if(type==='g'){
   const fill=g.createLinearGradient(-6,6,6,16);
   fill.addColorStop(0,'#eaffff');fill.addColorStop(.24,'#47dfbc');fill.addColorStop(1,'#076253');
   g.beginPath();g.roundRect(-6,5,12,11,3);g.fillStyle=fill;g.fill();g.stroke();
   g.fillStyle='#153550';g.fillRect(-5,7,6,5);g.fillRect(2,7,3,5);
  }else{
   stroke([[-4,6],[-4,13],[5,13],[5,7],[-4,7]],'#102c47',2);
   stroke([[-5,12],[5,12]],colors.c,3);
  }
  g.restore();
 }
 function drawLocation({lat,lon,r,heading},time){
  const [x,y]=project(position([lat,lon]));
  const pulse=motion.matches?0:.5+.5*Math.sin(time*.003);
  const sign=tile.bearing===180?-1:1;
  g.save();g.translate(x,y);
  // Project a horizontal uncertainty disk using the same camera as the terrain.
  g.beginPath();g.ellipse(0,0,r*unit/1800,r*unit*.76/1800,0,0,Math.PI*2);
  g.fillStyle='rgba(20,122,255,'+(.18+.08*pulse)+')';g.fill();
  g.lineWidth=1;g.strokeStyle='#1574efbf';g.stroke();
  if(heading!==null){
   const a=heading*Math.PI/180+angle;
   g.rotate(Math.atan2(sign*Math.sin(a),sign*.76*Math.cos(a)));
   g.beginPath();g.moveTo(0,-23);g.lineTo(-7,-10);g.lineTo(7,-10);g.closePath();
   g.fillStyle='#096afb';g.fill();g.strokeStyle='white';g.stroke();
  }
  // A separate halo keeps the dot visible when the true disk is subpixel.
  g.beginPath();g.arc(0,0,12+pulse*4,0,Math.PI*2);
  g.fillStyle='rgba(12,115,255,'+(.24-.13*pulse)+')';g.fill();
  g.beginPath();g.arc(0,0,7+pulse*.7,0,Math.PI*2);
  g.shadowColor='#002e79';g.shadowBlur=6;g.fillStyle='#057aff';g.fill();
  g.shadowBlur=0;g.strokeStyle='white';g.lineWidth=2.6;g.stroke();g.restore();
 }
 // Clip directional symbols to the same DEM perimeter as atlasGrid.
 let flowBounds,flowKey;
 function drawFlow(t){
  if(!windLayer.animated())return;
  const key=[tile.id,W,H,angle,unit,dx,dy].join();
  if(key!==flowKey){
   flowKey=key;flowBounds=new Path2D();
   const edge=(col,row)=>{
    const k=4*(row*tile.width+col);
    const height=(tile.rgba[k]+tile.rgba[k+1]/255)/64-2;
    flowBounds.lineTo(...project([(col+.5-tile.width/2)/40,height,(row+.5-tile.extra)/40-1.35]));
   };
   const end=tile.height-2;
   for(let x=60;x<420;x++)edge(x,1);
   for(let y=2;y<=end;y++)edge(419,y);
   for(let x=418;x>=60;x--)edge(x,end);
   for(let y=end-1;y>1;y--)edge(60,y);
   flowBounds.closePath();
  }
  g.save();g.clip(flowBounds);windLayer.draw(g,W,H,t,angle);g.restore();
 }
 function drawOverlay(now){
  if(!tile||!visible||root.hidden||document.hidden)return;
  animTime+=motion.matches?0:Math.min(150,now-stamp);stamp=now;
  const t=animTime;
  hits=[];routeHits=[];
  g.clearRect(0,0,W,H);g.lineJoin=g.lineCap='round';g.direction='ltr';g.textAlign='center';
  drawFlow(t);
  g.setLineDash([4,5]);stroke(data.boundary.map(p=>project(position(p))),'#173047ae',1.6);g.setLineDash([]);
  const labelsToDraw=[];
  data.lines.forEach((l,i)=>{
   if(!layers[l.type])return;
   const code='l'+i,active=menu.value===code,col=colors[l.type],surface=l.type==='s';
   const coords=l.path.map(position);
   const posts=coords.map(([x,h,z])=>project([x,h+(surface?.004:.037),z]));
   const cable=[];
   posts.forEach(([x,y],j)=>{
    const foot=project(coords[j]);
    if(j){
     const [a,b]=posts[j-1];routeHits.push([[a,b],[x,y],code]);
     cable.push([(a+x)*.5,(b+y)*.5+(surface?0:Math.min(5,Math.hypot(x-a,y-b)*.038))]);
    }
    cable.push([x,y]);
    if(!surface){
     stroke([foot,[x,y]],'#243950',1.5);
     stroke([[x-3,y],[x+3,y]],'#d2efff',2);
    }
   });
   stroke(cable,'#06162cac',active?6:3.3);stroke(cable,col,active?3.5:surface?1.4:2);
   for(const j of [0,posts.length-1]){
    const [x,y]=posts[j];
    const poi=stationPairs[i]?.[j===0?0:1];
    hits.push([x,y,poi&&layers.p?'p'+poi:code]);
    const base=coords[j];
    // A compact tow terminal and a sheave, distinct from the passenger halls.
    if(surface){
     const r=Math.min(9,3+zoom);
     stroke([[x,y],[x,y-r*1.6]],'#213447',2.4);
     g.beginPath();g.ellipse(x,y-r*1.6,r,r*.65,0,0,2*Math.PI);
     g.fillStyle=col;g.fill();g.strokeStyle='#25394e';g.lineWidth=1.2;g.stroke();
     g.fillStyle='#fffbef';g.fillRect(x-1,y-r*1.6-1,2,2);
     continue;
    }
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
    const shape=height=>corners.map(([a,b])=>project([base[0]+a*.037,base[1]+height,base[2]+b*.021]));
    const floor=shape(.004),roof=shape(.048);
    const windows=shape(.026),lintel=shape(.042);
    const face=(vertices,fill)=>{
     g.beginPath();for(const [u,v]of vertices)g.lineTo(u,v);
     g.closePath();g.fillStyle=fill;g.fill();g.strokeStyle='#082341';g.lineWidth=.85;g.stroke();
    };
    for(let b=0;b<4;b++){
     const next=(b+1)%4;
     if(floor[next][0]<=floor[b][0])continue;
     face([floor[b],floor[next],roof[next],roof[b]],b%2?'#20324d':col);
     face([windows[b],windows[next],lintel[next],lintel[b]],'#163953');
     if(zoom>1.3)stroke([lintel[b],lintel[next]],'#a8d7e8',.8);
    }
    const ridge=[-1,1].map(a=>project([base[0]+a*.037,base[1]+.063,base[2]]));
    face([roof[2],roof[3],...ridge],'#f4fcff');
    face([roof[0],roof[1],ridge[1],ridge[0]],'#bed3e4');
    const end=project([base[0],base[1]+.03,base[2]]);
    stroke([[end[0]-3,end[1]],[end[0]+3,end[1]]],'#102b44',1.8);
   }
   if(!surface){
    const u=((t/26000+i*.273)%1)*(cable.length-1),k=Math.floor(u),f=u-k;
    const [x,y]=cable[k],[a,b]=cable[k+1];cabin(x+f*(a-x),y+f*(b-y),l.type,t);
   }
   if(active)labelsToDraw.push([...posts[Math.floor(posts.length*.5)],l.name,true]);
  });
  const marked=[];
  if(layers.p)for(const [id,p] of Object.entries(data.points).sort(([a],[b])=>Number(!!labels[b])-Number(!!labels[a]))){
   const [x,y]=project(position(p)),active=menu.value==='p'+id;
   const label=id+(labels[id]?' · '+labels[id]+' m':'');
   const width=labels[id]?82:25;
   if(x<width/2||x>W-width/2||y<11||y>H-11)continue;
   if(!active&&marked.some(([a,b,w])=>Math.abs(x-a)<(w+width)/2&&Math.abs(b-y)<23))continue;
   marked.push([x,y,width]);hits.push([x,y,'p'+id]);labelsToDraw.push([x,y,label,active]);
  }
  if(state.snow>.01){
   g.fillStyle='#ffffffbe';
   for(let i=0;i<state.snow*160;i++){
    const x=((i*123.7+wind*t*.038)%W+W)%W,y=(i*41+t*(.028+.013*(i%4)))%H;
    g.fillRect(x,y,1+i%2,1+i%2);
   }
  }
  const fix=gps.current(),marker=fix&&project(position([fix.lat,fix.lon]));
  labelsToDraw.sort((a,b)=>a[3]-b[3]).forEach(([x,y,label,selected])=>{
   if(marker&&Math.abs(marker[0]-x)<64&&Math.abs(marker[1]-y)<34){
    const shift=marker[1]<H/2?39:-39;
    stroke([[x,y],[x,marker[1]+shift]],'#254875',1);
    y=marker[1]+shift;
   }
   badge(x,y,label,selected);
  });
  kit.draw(g,project);
  if(fix)drawLocation(fix,t);
  group?.draw(g,p=>project(position([p.lat,p.lon])));
 }
 function tick(){
  timer=0;if(root.hidden||!visible||document.hidden||motion.matches||(!windLayer.animated()&&!gps.current()&&!data.lines.length&&state.snow<=.01))return;
  drawOverlay(performance.now());
  timer=setTimeout(tick,data.lines.length||state.snow>.01||windLayer.animated()?qualityHz:125);
 }
 let qualityHz=100;
 function frame(source,s,quality,w,h,clock,drift){
  if(!source||!maps[source.id]||root.hidden||!visible)return;
  const windMask=windLayer.update(source);
  const profile=freeze.update(source);
  const hash=[source.id,selected,tlHour,freeze.identity(),windLayer.identity(),s.phase,s.bearing,s.mist,s.cloud,s.snow,s.wind,s.axis,s.blanket,snowSignature(s),quality,w,h].join();
  if(!dirty&&hash===key&&tile===source)return;
  W=box.clientWidth;H=box.clientHeight;
  if(!W||!H)return;
  key=hash;tile=source;dirty=false;state=s;wind=s.wind;
  const scale=Math.min(quality==='ultra'?2:quality==='full'?1.5:1.15,devicePixelRatio,w/W,h/H);
  const width=Math.floor(W*scale),height=Math.floor(H*scale);
  if(base.width!==width||base.height!==height){
   base.width=width;base.height=height;overlay.width=width;overlay.height=height;
  }
  g.setTransform(width/W,0,0,height/H,0,0);
  const analysis=windMask||sunlight(source);
  unit=Math.min(W/2.12,H/2.59)*zoom;
  group?.sync(source);
  kit.update(source);
  drawOverlay(performance.now());
  qualityHz=quality==='ultra'?50:quality==='full'?67:95;
  if(!timer&&!motion.matches)timer=setTimeout(tick,qualityHz);
  return {profile,sun:analysis,ctx,width,height,pose:[Math.cos(angle),Math.sin(angle),unit*2/W,unit*2/H],slide:[dx,dy]};
 }
 document.addEventListener('visibilitychange',invalidate);
 motion.addEventListener?.('change',invalidate);
 root.addEventListener('click',e=>e.stopPropagation());
 paint=()=>window.dispatchEvent(new Event('sr-atlas'));
 resortMap={frame,lost(){group?.pause();root.hidden=true;gps.stop();tile=null;clearTimeout(timer);timer=0},sync};sync();
});
