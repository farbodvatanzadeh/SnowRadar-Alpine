import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import os from 'node:os';
import {repoRoot,runtimeRoot,certificatePin} from '../../scripts/paths.mjs';
process.chdir(repoRoot);
const output=path.join(runtimeRoot,'evidence');fs.mkdirSync(output,{recursive:true});
const browser=process.env.SNOWRADAR_BROWSER||path.join(process.env['ProgramFiles(x86)']||'','Microsoft/Edge/Application/msedge.exe');
test('Weather graphics review',{skip:!fs.existsSync(browser),timeout:450000},async t=>{
// Isolated browser storage and intercepted provider requests. No live API access.
const errors=[];
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'sr-review-'));
const edge=spawn(browser,['--headless','--ignore-certificate-errors-spki-list='+certificatePin(),'--enable-unsafe-swiftshader','--no-first-run','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
const wait=n=>new Promise(r=>setTimeout(r,n));
try{
const portfile=path.join(profile,'DevToolsActivePort');
for(let i=0;i<100&&!fs.existsSync(portfile);i++)await wait(100);
const port=parseInt(fs.readFileSync(portfile,'utf8'));
const targets=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
const socket=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
await new Promise(r=>socket.onopen=r);
let id=0;const tasks=new Map();
socket.onmessage=e=>{let m=JSON.parse(e.data);if(m.method==='Runtime.consoleAPICalled'&&m.params.args[0]?.value?.startsWith?.('Weather '))errors.push(m.params.args[1]?.description);if(m.id)tasks.get(m.id)(m);if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description)};
const call=(method,params={})=>new Promise((resolve,reject)=>{tasks.set(++id,m=>{tasks.delete(m.id);m.error?reject(m.error):resolve(m.result)});socket.send(JSON.stringify({id,method,params}))});
await call('Runtime.enable');
const run=async expression=>{
 const {result,exceptionDetails}=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
 if(exceptionDetails)throw Error(exceptionDetails.exception?.description||exceptionDetails.text);
 return result.value;
};
const fixture=JSON.parse(fs.readFileSync('intelligence/tests/regression.json'))[0].inputs;
const start=Date.now()+12600000;
const date=n=>new Date(start+n*86400000).toISOString().slice(0,10);
// Give each condition its own time slot before the app builds its forecast strips.
const cases=[['rain',63,2,0,20],['blizzard',75,0,3,68],['mixed',73,1,1,24],['fog',45,0,0,6]];
for(const [j,m] of fixture.entries()){
 const h=m.hourly;
 for(const [key,arr] of Object.entries(h))h[key]=Array.from({length:7},(_,d)=>arr.map((v,i)=>{
 const values={uv_index:Math.round(74*Math.max(0,Math.sin((i-6)*Math.PI/12))**2)/10,time:date(d)+('T'+String(i).padStart(2,'0')+':00'),temperature_2m:-11+Math.sin(i/24*Math.PI)*7+d*.7+j*.2,snowfall:d===0?(i<7?1.5:0):d===2?.8:d===4?.3:0,cloud_cover:[24,5,96,60,90,35,20][d],weather_code:[1,0,73,2,71,1,1][d],wind_speed_10m:10+j+d,wind_gusts_10m:18+j+d,visibility:6800+j*300,wind_direction_10m:315};
 if(d===3&&cases[i-10]){
  const [,code,rain,snow,wind]=cases[i-10];
  Object.assign(values,{rain,snowfall:snow,weather_code:code,wind_speed_10m:wind,cloud_cover:95,visibility:code===45?280:code===75?900:4200});
 }
 return values[key]??v;
 })).flat()
}

const seed='localStorage.setItem("snowradar-apple-appearance","dark");localStorage.removeItem("snowradar-ui-density");localStorage.removeItem("snowradar-skier-mode");localStorage.removeItem("sr-section-fold-v1");const sample='+JSON.stringify(fixture)+';window.calls=0;const nativeFetch=window.fetch;window.fetch=async (input,opts)=>{if(new URL(input,location.href).origin===location.origin)return nativeFetch(input,opts);window.calls++;if(!navigator.onLine)throw Error("offline");const model=new URL(input,location.href).searchParams.get("models");const i=["best_match","ecmwf_ifs025","gfs_seamless","icon_seamless","gem_global","jma_seamless","ukmo_global_deterministic_10km"].indexOf(model);return i<0?new Response(null,{status:404}):new Response(JSON.stringify(sample[i]))};';

 // Count completed submissions to the default framebuffer, separately from rAF.
 const instrument=`
 window.framesDrawn=0;window.ridgeDraws=0;window.airDraws=0;
 const proto=WebGL2RenderingContext.prototype, draw=proto.drawArrays, mesh=proto.drawArraysInstanced,bind=proto.bindFramebuffer;
 let bound=null;
 proto.bindFramebuffer=function(t,fb){bound=fb;return bind.call(this,t,fb)};
 proto.drawArrays=function(...args){
  if(args[0]===this.TRIANGLES){if(!bound)framesDrawn++;else airDraws++}
  return draw.apply(this,args)
 };
 proto.drawArraysInstanced=function(...args){ridgeDraws++;return mesh.apply(this,args)};
 `;
 const click=async selector=>{
  assert(await run(`(()=>{const b=document.querySelector(${JSON.stringify(selector)});if(!b||b.disabled)return false;b.click();return true})()`),selector);
  await wait(140);
 };
 const view=v=>click('[data-view='+v+']');
 const read=selector=>run('document.querySelector('+JSON.stringify(selector)+')?.innerText');
 const dir=output,file=path.join(profile,'view.html');
const runBuild=async(name,w,h)=>{
 fs.writeFileSync(file,name==='before'?execFileSync('git',['show','HEAD:index.html'],{maxBuffer:16*1024*1024}):fs.readFileSync('index.html'));
 await call('Emulation.setDeviceMetricsOverride',{width:w,height:h,mobile:w<750,deviceScaleFactor:1});
 await call('Page.navigate',{url:pathToFileURL(file).href+'?v='+name});
 await wait(1800);
};
await call('Page.enable');await call('Performance.enable');
await call('Page.addScriptToEvaluateOnNewDocument',{source:seed+instrument+"window.warn=[];console.warn=(...v)=>warn.push(v.map(String).join(' '))"});
const snap=async name=>{
 await wait(640);
 const s=await run("[document.querySelector('.sr-weather-canvas').dataset.terrain,document.querySelector('#appSky').className,calls,window.warn]");
 console.log(name,s,errors);
 fs.writeFileSync(path.join(dir,name+'.jpg'),Buffer.from((await call('Page.captureScreenshot',{format:'jpeg',quality:94})).data,'base64'));
};
const change=async n=>{await run("document.getElementById('resort').value="+n+"; document.getElementById('resort').dispatchEvent(new Event('change'))");await wait(800)};
const origin='https://localhost:4202';
const button='.atlas-location button',status='.atlas-location small',out='.gps-readings';
const permission=setting=>call('Browser.setPermission',{permission:{name:'geolocation'},setting,origin});
const fix=async(latitude,longitude,accuracy=12,altitude=3200)=>{await call('Emulation.setGeolocationOverride',{latitude,longitude,accuracy,altitude,altitudeAccuracy:8,speed:5,heading:126});await wait(520)};
await call('Page.addScriptToEvaluateOnNewDocument',{source:`
window.starts=window.stops=0;
for(const k of ['watchPosition','clearWatch']){
 const orig=navigator.geolocation[k].bind(navigator.geolocation);
 navigator.geolocation[k]=(...args)=>{if(k==='watchPosition')starts++;else stops++;return orig(...args)}
}`});
await call('Emulation.setDeviceMetricsOverride',{width:428,height:926,deviceScaleFactor:1,mobile:true});
const digest=async()=> (await import("node:crypto")).createHash("sha256").update(await run("JSON.stringify(activeData().hourly)")).digest('hex');
await runBuild('before',428,926);await wait(1500);await change(1);await wait(500);const before=await digest();
await permission('denied');await call('Page.navigate',{url:origin});await wait(3500);
await change(1);await view('elevation');
const show=async()=>{await wait(500);await run("resortAtlas.scrollIntoView({block:'start',behavior:'instant'})");await wait(550);assert.equal(await run('resortAtlas.hidden'),false)};
await show();console.log('Forecast digest',before,await digest());assert.equal(await digest(),before);
const material=()=>run(`(()=>{
 const c=resortAtlas.querySelector('canvas'),pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
 let gold=0,blue=0;
 for(let i=0;i<pixels.length;i+=16){
  if(pixels[i]-pixels[i+2]>60)gold++;
  if(pixels[i+2]-pixels[i]>50)blue++;
 }
 return [gold,blue]
})()`);
const readM=async()=>Object.fromEntries((await call('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
async function measure(label){
 await wait(1300);
 const start=await readM(),frames=await run('framesDrawn');
 await wait(3500);
 const end=await readM(),dt=end.Timestamp-start.Timestamp;
 console.log(label,{busy:100*(end.TaskDuration-start.TaskDuration)/dt,hz:((await run('framesDrawn'))-frames)/dt,heap:end.JSHeapUsedSize});
}
const open=async sel=>{await run("document.querySelector('"+sel+"').open=true");await wait(400)};
const scroll=async sel=>{await run("document.querySelector('"+sel+"').scrollIntoView({block:'start',behavior:'instant'})");await wait(440)};
const tap=async(dx,dy)=>{
 const {x,y}=await run("(()=>{const b=document.querySelector('.atlas-window canvas').getBoundingClientRect();return {x:b.x+b.width*"+dx+",y:b.y+b.height*"+dy+"}})()");
 for(const type of ['mousePressed','mouseReleased'])await call('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});await wait(220)
};
console.log('init',errors,await run("[!!document.querySelector('.resort-offline'),!!navigator.serviceWorker.controller,awaitPlaceholder,idx,point(),results.map(x=>offlineForecastValid(x))]".replace("awaitPlaceholder","document.querySelector('meta[name=snowradar-build]')?.content")));
const req=await run('calls');
await open('.atlas-kit');await click('.sun-toggle');await open('.kit-horizon');await scroll('.atlas-window');await tap(.46,.51);await scroll('.kit-horizon');
console.log('sun',await read('.kit-horizon'),errors);await snap('Horizon');
await click('.sun-toggle');await open('.kit-measure');await scroll('.kit-measure');
for(const p of [[.28,.6],[.51,.49],[.71,.66]]){await scroll('.atlas-window');await tap(...p)}
console.log('measure',await read('.kit-values'),errors);await run("const sliderReview=document.querySelector('.kit-chart input');sliderReview.value=sliderReview.max/2;sliderReview.dispatchEvent(new Event('input'))");await scroll('.kit-actions');await snap('Measure');
await open('.kit-route');console.log('route',await read('.kit-route'));
console.log('requests',req,await run('calls'));
assert.equal(req,await run('calls'));for(const n of [1,0,2]){
 if(n!==1)await change(n);
 await open('.resort-offline');await run("document.querySelector('.resort-offline select').value="+n);await wait(500);
 await click('.resort-offline button');await wait(900);console.log(n,await run("document.querySelector('.resort-offline [role=status]').textContent"),errors);
}

await permission('granted');
const saved=async()=>run("(async()=>{const c=await caches.open((await caches.keys()).find(n=>n.startsWith('snowradar-resorts')));return Promise.all((await c.keys()).map(async k=>[k.url,(await (await c.match(k)).blob()).size]))})()");
console.log('bytes',await saved());assert.equal((await saved()).length,3);
await call('Emulation.setDeviceMetricsOverride',{width:1366,height:950,mobile:false,deviceScaleFactor:1});
for(const [n,lat,lon] of [[2,36.021309,51.465815],[0,35.89,51.41],[1,36.03,51.42]]){
 await change(n);await show();
 await open('.atlas-kit');await open('.kit-measure');await scroll('.atlas-window');
 await tap(.47,.51);await tap(.57,.48);await wait(300);console.log(n,await read('.kit-values'),errors);
 assert.match(await read('.kit-values'),/km/);
 await fix(lat,lon);await click(button);await wait(700);assert.match(await read(out),/12 m/);await click(button);
 await click('.kit-measure .kit-actions button:nth-child(2)');await tap(.42,.44);await click('.kit-measure .kit-actions button:nth-child(3)');
 assert.equal(await run("document.querySelectorAll('.kit-points button').length"),1);
 await click('.kit-measure .kit-actions button:nth-child(4)');
 await click('.sun-toggle');await open('.kit-horizon');await scroll('.kit-horizon');await tap(.55,.41);
 assert.match(await read('.kit-horizon'),/طلوع/);
 if(n===0)await snap('Desktop');
 await click('.sun-toggle');await open('.kit-route');assert.match(await read('.kit-route'),/دسترس نیست/);
}
await run("window.loss=document.querySelector('.sr-weather-canvas').getContext('webgl2').getExtension('WEBGL_lose_context');loss.loseContext()");
await wait(600);await run("loss.restoreContext()");await wait(1450);console.log('restored',await run("appSky.className"),errors);assert.match(await run('appSky.className'),/sr-weather-ready/);
await run("document.querySelector('.resort-offline select').value=0");await click('.resort-offline button:last-child');await wait(700);assert.equal((await saved()).length,2);
await run("Array.from(Object.keys(localStorage)).filter(k=>k.startsWith('cache:')).forEach(k=>localStorage.removeItem(k))");
await call('Network.enable');
const offline=offline=>call('Network.emulateNetworkConditions',{offline,latency:0,downloadThroughput:0,uploadThroughput:0});
await offline(true);
await call('Page.reload',{ignoreCache:false});await wait(3000);await view('elevation');await show();
console.log('offline fallback',await run("[idx,results.map(r=>r.warning),navigator.onLine]"),errors);assert.equal(await digest(),before);
await fix(36.03,51.42);await click(button);await wait(700);assert.match(await read(out),/12 m/);await click(button);
await open('.atlas-kit');await click('.wind-toggle');await wait(550);await click('.freeze-toggle');await wait(400);
await run("results.forEach(r=>r.stamp-=3600000);for(const k of Object.keys(localStorage).filter(k=>k.startsWith('cache:'))){const r=JSON.parse(localStorage[k]);r.stamp-=3600000;localStorage[k]=JSON.stringify(r)}");
const req2=await run("calls");await offline(false);await wait(3200);console.log('reconnect',req2,await run('calls'),errors);assert.equal(await run("calls")-req2,7);
assert.deepEqual(errors,[]);
await call('Browser.close');socket.close()}finally{edge.kill()}});