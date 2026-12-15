import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import os from 'node:os';
const browser=process.env.SNOWRADAR_BROWSER||'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
test('Ski experience in a local browser',{skip:!fs.existsSync(browser),timeout:35000},async t=>{
// Isolated browser storage and intercepted provider requests. No live API access.
const errors=[];
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'sr-review-'));
const edge=spawn(browser,['--headless','--disable-gpu','--no-first-run','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
const wait=n=>new Promise(r=>setTimeout(r,n));
try{
const portfile=path.join(profile,'DevToolsActivePort');
for(let i=0;i<100&&!fs.existsSync(portfile);i++)await wait(100);
const port=parseInt(fs.readFileSync(portfile,'utf8'));
const targets=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
const socket=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
await new Promise(r=>socket.onopen=r);
let id=0;const tasks=new Map();
socket.onmessage=e=>{let m=JSON.parse(e.data);if(m.id)tasks.get(m.id)(m);if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description)};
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
for(const [j,m] of fixture.entries()){
 const h=m.hourly;
 for(const [key,arr] of Object.entries(h))h[key]=Array.from({length:7},(_,d)=>arr.map((v,i)=>{
 const values={time:date(d)+('T'+String(i).padStart(2,'0')+':00'),temperature_2m:-11+Math.sin(i/24*Math.PI)*7+d*.7+j*.2,snowfall:d===0?(i<7?1.5:0):d===2?.8:d===4?.3:0,cloud_cover:[24,5,96,60,90,35,20][d],weather_code:[1,0,73,2,71,1,1][d],wind_speed_10m:10+j+d,wind_gusts_10m:18+j+d,visibility:6800+j*300,wind_direction_10m:315};
 return values[key]??v;
 })).flat()
}
const html=fs.readFileSync('index.html','utf8');
const seed='localStorage.setItem("snowradar-apple-appearance","dark");localStorage.removeItem("snowradar-ui-density");localStorage.removeItem("snowradar-skier-mode");localStorage.removeItem("sr-section-fold-v1");const sample='+JSON.stringify(fixture)+';window.calls=0;window.fetch=async input=>{window.calls++;const model=new URL(input,location.href).searchParams.get("models");const i=["best_match","ecmwf_ifs025","gfs_seamless","icon_seamless","gem_global","jma_seamless","ukmo_global_deterministic_10km"].indexOf(model);return i<0?new Response(null,{status:404}):new Response(JSON.stringify(sample[i]))};';

 const click=async selector=>{
  assert(await run(`(()=>{const b=document.querySelector(${JSON.stringify(selector)});if(!b||b.disabled)return false;b.click();return true})()`),selector);
  await wait(140);
 };
 const view=v=>click('[data-view='+v+']');
 const read=selector=>run('document.querySelector('+JSON.stringify(selector)+')?.innerText');
 const file=path.join(profile,'app.html');
 fs.writeFileSync(file,html);
 await call('Page.enable');
 await call('Page.addScriptToEvaluateOnNewDocument',{source:seed});
 await call('Emulation.setDeviceMetricsOverride',{width:428,height:926,deviceScaleFactor:1,mobile:true});
 await call('Page.navigate',{url:pathToFileURL(file).href});
 await wait(1300);
 await t.test('Overview starts in Simple mode and preserves the Professional dashboard',async()=>{
  assert.equal(await run('document.body.dataset.skierMode'),'simple');
  assert.equal(await run("document.querySelector('#skiTabs [aria-pressed=true]').dataset.view"),'weather');
  await click('[data-mode=professional]');
  await view('compare');
  assert.equal(await run('document.querySelector(".outlook").offsetHeight'),0);
  assert.equal(await run('document.querySelectorAll(".ski-compare .ski-empty").length'),2);
  await view('weather');
  assert(await run('document.querySelector(".outlook").offsetHeight>0 && document.body.dataset.skierMode==="professional"'));
 });
 await run(`(()=>{
const store=(site,height,delta)=>{
 const loc=resorts[site];
 urls().forEach((url,i)=>{
 const u=new URL(url);for(const [k,v]of Object.entries({latitude:loc.lat,longitude:loc.lon,elevation:height}))u.searchParams.set(k,v);
 const data=structuredClone(sample[i]);
 data.hourly.temperature_2m=data.hourly.temperature_2m.map(v=>v+delta);
 data.hourly.snowfall=data.hourly.snowfall.map(v=>v?Math.max(0,v+delta/10):0);
 data.hourly.weather_code=data.hourly.weather_code.map(v=>site===1?73:height===1771?0:3);
 put('cache:'+u.href,{stamp:Date.now()-i*60000,data})
 })};
 store(0,1771,9);store(0,2836,4);store(1,3599,-2);store(2,3558,1);
})()`);
 await t.test('Compare uses the same time and tier, respects the model and does not request forecasts',async()=>{
  await view('compare');
  assert.deepEqual(await run("[...document.querySelectorAll('.ski-compare article> bdi')].map(e=>e.textContent)"),['3599 m','3901 m','3558 m']);
  assert.deepEqual(await run("[...document.querySelectorAll('.ski-weather strong')].map(e=>e.textContent)"),['-5.3 °C','-3.3 °C','-2.3 °C']);
  await run("const model=document.querySelector('#displayModel');model.value='0';model.dispatchEvent(new Event('change'))");
  await wait(260);
  assert.equal(await read('.ski-weather strong'),'-6.0 °C');
  await click('[data-day="1"]');await click('[data-step="1"]');
  assert.equal(await run("tlHour"),13);
  assert.equal(await run("selected"),date(1));
  assert.equal(await run("document.querySelector('.ski-weather strong').textContent"),'-5.4 °C');
  assert.equal(await run('window.calls'),7);
 });
 await t.test('Ski Mode links large controls, warnings and production time',async()=>{
  await view('ski');await click('[data-jump="14"]');
  assert.equal(await run('tlHour'),14);
  assert(await run("document.querySelector('.ski-jumps button').offsetHeight>=52 && document.querySelector('#skiPanel #smart-warnings')!==null"));
  assert.equal(await run("document.querySelector('.ski-readout bdi').textContent"),await run("number(activeData().hourly.temperature_2m[38],'°C',1)"));
 });
 await t.test('Snow separates daily accumulation, hourly snowfall, depth and missing readings',async()=>{
  await view('snow');
  assert.equal(await run('document.querySelectorAll(".ski-bars button").length'),24);
  assert.equal(await run('document.querySelector(".ski-bank:last-child bdi").textContent'),'0.0 cm');
  await click('[data-day="-1"]');
  assert.equal(await run('document.querySelector(".ski-bank:last-child bdi").textContent'),'10.5 cm');
  await run('activeData().hourly.snow_depth[5]=null;activeData().hourly.snowfall[5]=null');
  await click('.ski-bars [data-jump="5"]');
  assert.equal(await run('tlHour'),5);
  assert.equal(await read('.ski-bank bdi'),'—');
  assert.equal(await read('.ski-stage .ski-row > bdi'),'—');
  assert.equal(await run('window.calls'),7);
 });
 await t.test('Mountain pins synchronize selection and preserve time with one normal location load',async()=>{
  await view('elevation');
  assert.equal(await run('document.querySelectorAll(".ski-level").length'),3);
  assert.equal(await run('window.calls'),7);
  await click('[data-peak="2836"]');await wait(450);
  assert.equal(await run('point().elev'),2836);
  assert.equal(await run('tlHour'),5);
  assert.equal(await run('window.calls'),14);
  assert.equal(await run('document.querySelector(".ski-level[aria-pressed=true]").dataset.level'),'2836');
  await view('compare');
  assert.deepEqual(await run("[...document.querySelectorAll('.ski-compare article> bdi')].map(e=>e.textContent)"),['3124 m','2836 m','3098 m']);
  assert.equal(await run('document.querySelectorAll(".ski-empty").length'),2);
  await view('weather');
  assert.equal(await run("document.querySelector('.vista-strip [aria-pressed=true] time').textContent"),'05:00');
  assert.equal(await run('window.calls'),14);
 });
 await t.test('Compare changes resort only on explicit selection and reuses the saved preset',async()=>{
  await view('compare');
  await click('[data-site="1"]');await wait(400);
  assert.equal(await run('idx'),1);
  assert.equal(await run('point().elev'),3599);
  assert.equal(await run('tlHour'),5);
  assert.equal(await run('window.calls'),21);
  assert.equal(await run('document.querySelector(".ski-current h3").textContent'),'دیزین');
 });
 await t.test('Custom heights use an explicit comparison tier without guessing a match',async()=>{
  await run("document.getElementById('quickElev').value='3500';document.getElementById('quickApply').click()");
  await wait(420);
  assert.equal(await run('point().elev'),3500);
  assert.equal(await run("document.querySelectorAll('.ski-current').length"),0);
  await click('[data-basis="0"]');
  assert.deepEqual(await run("[...document.querySelectorAll('.ski-compare article> bdi')].map(e=>e.textContent)"),['2649 m','1771 m','2638 m']);
  assert.equal(await run('window.calls'),28);
 });
 assert.deepEqual(errors,[]);
 await call('Browser.close');socket.close();
 }finally{
  edge.kill();
  if(path.dirname(profile)===path.resolve(os.tmpdir()) && /^sr-review-[A-Za-z0-9]{6}$/.test(path.basename(profile)))
   fs.rmSync(profile,{recursive:true,force:true,maxRetries:5,retryDelay:150});
 }
});
