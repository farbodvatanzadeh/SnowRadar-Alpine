import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import os from 'node:os';
const browser=process.env.SNOWRADAR_BROWSER||path.join(process.env['ProgramFiles(x86)']||'','Microsoft/Edge/Application/msedge.exe');
test('Weather graphics review',{skip:!fs.existsSync(browser),timeout:180000},async t=>{
// Isolated browser storage and intercepted provider requests. No live API access.
const errors=[];
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'sr-review-'));
const edge=spawn(browser,['--headless','--enable-unsafe-swiftshader','--no-first-run','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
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
const html=fs.readFileSync('index.html','utf8');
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
 const file=path.join(profile,'app.html');
 fs.writeFileSync(file,html);
 await call('Page.enable');
 await call('Page.addScriptToEvaluateOnNewDocument',{source:seed+instrument});
 await call('Emulation.setDeviceMetricsOverride',{width:428,height:926,deviceScaleFactor:1,mobile:true});
 await call('Page.navigate',{url:pathToFileURL(file).href});
 await wait(1300);
const output=path.resolve('../SnowRadar-UI');fs.mkdirSync(output,{recursive:true});
const shot=async name=>{if(!process.env.SNOWRADAR_ALL_SHOTS&&!['uv-mobile','uv-desktop','glass'].includes(name)){await wait(1550);return}await wait(1550);fs.writeFileSync(path.join(output,name+'.jpg'),Buffer.from((await call('Page.captureScreenshot',{format:'jpeg',quality:90})).data,'base64'));};
const report=()=>run(`[document.querySelector('#appSky').dataset.error||document.querySelector('#appSky').className,document.querySelectorAll('.sr-weather-3d').length,document.querySelector('.vista-heading .wx')?.dataset.kind,document.documentElement.scrollWidth,window.calls,performance.memory.usedJSHeapSize,document.querySelector('.sr-weather-canvas')?.width]`);
console.log(await report(),errors);assert.deepEqual(errors,[]);assert.ok((await report())[0].includes('sr-weather-ready'));await shot('mobile');
await call('Performance.enable');
async function bench(name){
 await wait(550);
 const metrics=async()=>Object.fromEntries((await call('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
 await call('HeapProfiler.collectGarbage');
 await run('framesDrawn=ridgeDraws=airDraws=0');const start=await metrics();
 const frames=await run(`new Promise(resolve=>{let start=performance.now(),n=0;function frame(t){n++;if(t-start>=2000)resolve(n*1000/(t-start));else requestAnimationFrame(frame)}requestAnimationFrame(frame)})`);
 const end=await metrics();
 const duration=end.Timestamp-start.Timestamp;const counts=await run('[framesDrawn,ridgeDraws,airDraws]'); console.log(name,{sceneHz:counts[0]/duration,terrainPasses:counts[1],airHz:counts[2]/duration,callbackHz:frames,mainThread:(end.TaskDuration-start.TaskDuration)/(end.Timestamp-start.Timestamp),heap:end.JSHeapUsedSize,nodes:end.Nodes});
}
console.log('Renderer',await run("(()=>{const gl=document.querySelector('.sr-weather-canvas').getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');return ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)})()"));
await bench('new');
// Dashboard interactions must use the existing seven fixture requests.
const visiblePanels=()=>run("dashDefault.filter(id=>document.getElementById(id).offsetHeight>0)");
const primary=['timeline','skiPro','uvPanel','skiRanking'];
assert.deepEqual(await visiblePanels(),primary);
assert.ok(await run("document.querySelector('.sr-agreement').offsetHeight>0&&document.getElementById('settings').hidden"));
await click('#days button:nth-child(4)');await wait(300);
assert.ok(await run("document.getElementById('visibility-risk').hidden&&[...document.querySelectorAll('#smart-warnings button')].filter(b=>b.offsetHeight&&b.textContent.includes('دید')).length>=2"));
await click('#smart-warnings button');
assert.ok(await run("document.getElementById('srv-fold').open&&document.getElementById('visibility-risk').offsetHeight>0"));
await click('.sr-agreement');
assert.ok(await run("document.getElementById('confidence').offsetHeight>0"));
await click('.sr3-bottom a[href="#settings"]');
assert.ok(await run("document.querySelector('#settings details').open&&document.getElementById('settings').offsetHeight>0"));
await click('#dashSettings summary');
await click('#dashList .sr-dashrow:nth-child(4) input');
await click('#dashList + .sr-dashrow input');
assert.ok((await visiblePanels()).includes('compact16'));
assert.equal(await run('calls'),7);
await call('Page.reload');await wait(1500);
assert.ok((await visiblePanels()).includes('compact16'));
assert.ok(await run("!document.getElementById('settings').hidden"));
await click('#dashReset');
assert.deepEqual(await visiblePanels(),primary);
await click('#days button:nth-child(2)');await run('setTl(12)');await wait(300);
// Exercise the presentation with an isolated cache, without turning on collection.
await run(`(()=>{
 localStorage.setItem('snowradar-intelligence-v1',JSON.stringify({schema:1,generatedAt:new Date().toISOString(),future:[{site:'tochal-3901',target:selected+'T12:00:00+03:30',variable:'snowfall',disagreementRange:[0,1.4]}]}));
 document.getElementById('sri-enabled').checked=true;
 window.dispatchEvent(new StorageEvent('storage',{key:'snowradar-intelligence-v1'}));
})()`);
assert.ok(await run("document.querySelector('.sr-snow-note').textContent.includes('1.4')"));
await run('setTl(13)');await wait(250);
assert.equal(await run("document.querySelector('.sr-snow-note').textContent"),'');
await run("document.getElementById('sri-enabled').checked=false;localStorage.removeItem('snowradar-intelligence-v1')");
assert.equal(await run('calls'),7);
assert.deepEqual(errors,[]);

const glass=v=>run("(glassRange.value="+v+",glassRange.dispatchEvent(new Event('input')),[glassRange.value,glassValue.textContent,getComputedStyle(document.querySelector('.vista-deck')).backgroundColor,getComputedStyle(document.querySelector('.vista-deck')).backdropFilter])");
for(let v=0;v<=100;v+=5){
 const result=await glass(v);assert.deepEqual(result.slice(0,2),[String(v),v+'%']);
 if(v===100)assert.deepEqual(result.slice(2),['rgba(11, 33, 57, 0)','none']);
}
await shot('glass');
assert.deepEqual(await run("[...document.querySelector('.sr-graphics-setting select').options].map(o=>o.value)"),['auto','full','ultra']);
await run("localStorage.setItem('snowradar-graphics-v1','battery')");
await call('Page.reload');await wait(1500);
assert.equal(await run("localStorage.getItem('snowradar-graphics-v1')"),'auto');
assert.equal(await run('glassRange.value'),'100');
await glass(35);
await run("if(uvPanel.classList.contains('sr-folded'))uvPanel.querySelector('.sr-fold-button').click()");
for(const width of [390,1280]){
 await call('Emulation.setDeviceMetricsOverride',{width,height:840,deviceScaleFactor:1,mobile:width<700});
 await wait(400);await run("uvPanel.scrollIntoView({block:'center',behavior:'instant'})");
 await shot(width===390?'uv-mobile':'uv-desktop');
 assert.deepEqual(await run("[uvMax.textContent,uvLevel.textContent,uvGraph.querySelectorAll('circle').length,uvPanel.getBoundingClientRect().right<=innerWidth,calls]"),['7.4','زیاد',24,true,7]);
 const readings=await run("[...uvGraph.querySelectorAll('circle')].map(dot=>Math.round((117-dot.cy.baseVal.value)/9*10)/10)");
 assert.deepEqual(readings,fixture[0].hourly.uv_index.slice(0,24));
}
await call('Emulation.setDeviceMetricsOverride',{width:428,height:926,deviceScaleFactor:1,mobile:true});
await run("scrollTo({top:0,behavior:'instant'})");
await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
await wait(300);
assert.ok(await run("document.querySelectorAll('.sr-weather-3d').length>0 && [...document.querySelectorAll('.sr-weather-3d')].every(e=>e.getAnimations({subtree:true}).length===0)"));
await call('Emulation.setEmulatedMedia',{features:[]});await wait(300);
assert.equal((await report())[0],'app-sky sr-weather-ready');
assert.equal((await report())[4],7);
await run("document.getElementById('glassToggle').click()");await shot('settings');
await run("document.getElementById('glassToggle').click()");
for(const quality of ['full','ultra','auto']){
 await run(`(()=>{const q=document.querySelector('.sr-graphics-setting select');q.value='${quality}';q.dispatchEvent(new Event('change'))})()`);
 await wait(450);assert.equal(await run("localStorage.getItem('snowradar-graphics-v1')"),quality);
 assert.equal(await run('document.body.dataset.graphics'),quality);
 console.log(quality,await report());

}
await run("document.getElementById('theme').click()");await shot('theme');
await run("document.getElementById('theme').click();setTl(7)");await shot('dawn');
await run("setTl(22)");await shot('night');
await run("document.querySelectorAll('#days button')[2].click();setTl(11)");await shot('snow');await bench('snow');console.log(await report(),errors);
await run("document.querySelectorAll('#days button')[3].click()");
for(const [j,[name]] of cases.entries()){
 await run('setTl('+(10+j)+')');
 await shot(name);assert.equal(await run(`document.querySelector('.vista-strip [aria-pressed=true] .wx').dataset.kind`),name==='blizzard'?'heavy':name);assert.equal((await report())[2],name==='blizzard'?'heavy':name);console.log(name,await report());
}
await run("window.loss=document.querySelector('.sr-weather-canvas').getContext('webgl2').getExtension('WEBGL_lose_context');loss.loseContext()");
await wait(400);assert.equal((await report())[0],'app-sky');
await run("loss.restoreContext()");await wait(850);assert.equal((await report())[0],'app-sky sr-weather-ready');
for(const width of [320,390,768,1280]){
 await call('Emulation.setDeviceMetricsOverride',{width,height:800,deviceScaleFactor:1,mobile:width<700});
 await wait(300);assert.ok((await report())[3]<=width);
}
await run("document.querySelectorAll('#days button')[1].click();setTl(12)");await shot('sun');console.log(await report(),errors);
await call('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
for(const q of ['auto','full','ultra']){
 await run("(()=>{const q=document.querySelector('.sr-graphics-setting select');q.value='"+q+"';q.onchange();document.querySelectorAll('#days button')[2].click();setTl(10)})()");
 await wait(1350);assert.equal((await report())[2],'snow');await bench('Desktop snow '+q);console.log(await report());
}
await run("document.querySelectorAll('#days button')[0].click();setTl(12)");await shot('ultra');await run("document.body.insertAdjacentHTML('beforeend','<style id=solo>body>*:not(#appSky){visibility:hidden!important}#appSky:after{display:none!important}</style>')");await shot('terrain');
await run("document.querySelectorAll('#days button')[1].click();setTl(17)");await shot('sunset');await run("document.getElementById('solo').remove()");
await run("setTl(22)");await shot('moonlight');await run("document.querySelectorAll('#days button')[2].click();setTl(10)");await shot('ultra-snow');
await call('Emulation.setDeviceMetricsOverride',{width:1280,height:820,deviceScaleFactor:1,mobile:false});
await call('Page.navigate',{url:pathToFileURL(path.resolve('weather-gallery.html')).href});await shot('gallery');
await call('Emulation.setDeviceMetricsOverride',{width:428,height:926,deviceScaleFactor:1,mobile:true});
fs.writeFileSync(file,execFileSync('git',['show','6b4fb32:index.html']));
await call('Page.navigate',{url:pathToFileURL(file).href});await wait(1300);await bench('baseline');
fs.writeFileSync(file,html);
const fallback=await call('Page.addScriptToEvaluateOnNewDocument',{source:"const ctx=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...a){return k==='webgl2'?null:ctx.call(this,k,...a)}"});
await call('Page.reload');await wait(1200);assert.equal((await report())[0],'app-sky');assert.ok((await report())[1]>0);
await call('Page.removeScriptToEvaluateOnNewDocument',{identifier:fallback.identifier});
await call('Page.navigate',{url:'http://localhost:4173/'});await wait(3500);
console.log('PWA',await report(),await run("!!navigator.serviceWorker.controller"));
assert.ok(await run('!!navigator.serviceWorker.controller'));
await glass(100);
await call('Network.enable');
await call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
await call('Page.reload',{ignoreCache:false});await wait(2500);console.log('Offline',await report(),errors);assert.equal((await report())[0],'app-sky sr-weather-ready');
assert.ok((await report())[1]>0);

 assert.equal(await run('glassRange.value'),'100');
 assert.deepEqual(errors,[]);
 await call('Browser.close');socket.close();
 }finally{
  edge.kill();
  if(path.dirname(profile)===path.resolve(os.tmpdir()) && /^sr-review-[A-Za-z0-9]{6}$/.test(path.basename(profile)))
   fs.rmSync(profile,{recursive:true,force:true,maxRetries:5,retryDelay:150});
 }
});
