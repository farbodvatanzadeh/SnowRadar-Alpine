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

const origin='https://localhost:4202',dir=output;
const version=await (await fetch('http://127.0.0.1:'+port+'/json/version')).json();
function remote(url){
 const ws=new WebSocket(url),tasks=new Map();let seq=0;
 const ready=new Promise(r=>ws.onopen=r);
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){tasks.get(m.id)?.(m);tasks.delete(m.id)}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text)};
 return async(method,params={})=>{await ready;return new Promise((ok,fail)=>{tasks.set(++seq,r=>r.error?fail(Error(r.error.message)):ok(r.result));ws.send(JSON.stringify({method,id:seq,params}))})};
}
const browserCall=remote(version.webSocketDebuggerUrl);try{
async function make(n){
 const {browserContextId}=await browserCall('Target.createBrowserContext');
 const {targetId}=await browserCall('Target.createTarget',{browserContextId,url:'about:blank',newWindow:true});
 const call=remote('ws://127.0.0.1:'+port+'/devtools/page/'+targetId);
 const run=async expression=>{const v=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(v.exceptionDetails)throw Error(v.exceptionDetails.exception?.description);return v.result.value};
 const waitFor=async expression=>{for(let i=0;i<80;i++){if(await run(expression))return;await wait(250)}throw Error('timeout '+n+' '+expression)};
 const act=async op=>{await run("document.querySelector('[data-sg="+op+"]').click()");await wait(260)};
 const snap=async (name,sel)=>{
  await run("document.querySelector('"+sel+"').scrollIntoView({block:'center',behavior:'instant'})");await wait(500);
  fs.writeFileSync(path.join(dir,name+'.jpg'),Buffer.from((await call('Page.captureScreenshot',{format:'jpeg',quality:94})).data,'base64'));
 };
 await call('Page.enable');await call('Runtime.enable');
 const width=[428,320,390,1440,412][n];
 await call('Emulation.setDeviceMetricsOverride',{width,height:n===3?1050:926,deviceScaleFactor:1,mobile:n!==3});
 const fixes=[[36.03,51.42],[36.034,51.413],[36.022,51.424],[36.028,51.429],[36.023,51.412]];
 await call('Page.addScriptToEvaluateOnNewDocument',{source:seed+";window.tally=0;window.rejectGPS=()=>{};navigator.geolocation.watchPosition=(ok,err)=>{tally++;window.rejectGPS=()=>err({code:1});const fix=()=>ok({timestamp:Date.now(),coords:{latitude:"+fixes[n][0]+",longitude:"+fixes[n][1]+",accuracy:8,altitude:"+ (3140+n*27)+",altitudeAccuracy:12,speed:1,heading:50}});setTimeout(fix,100);return setInterval(fix,1500)};navigator.geolocation.clearWatch=id=>clearInterval(id);"});
 await call('Page.navigate',{url:origin});
 await waitFor("document.querySelector('.ski-group')&&document.querySelector('[data-view=elevation]')&&!!window.calls");
 await run("document.getElementById('resort').value=1;document.getElementById('resort').dispatchEvent(new Event('change'))");
 await wait(850);await run("document.querySelector('[data-view=elevation]').click()");
 await waitFor("!resortAtlas.hidden");
 await run("resortAtlas.scrollIntoView();document.querySelector('.ski-group').open=true;document.querySelector('.sg-alias').value="+JSON.stringify(['آرمان','بهار','درسا','کیان','نیما'][n]));
 await wait(700);
 console.log('ready',n,await run("[document.hidden,innerWidth,document.documentElement.scrollWidth,calls,document.querySelector('.ski-group select').value]"));
 return {run,act,call,snap,waitFor,requests:await run("calls")};
}
const a=await make(0);
await a.run("document.querySelector('.sg-title').value='دوستان دیزین'");
await a.act('create');await a.waitFor("document.querySelectorAll('.sg-member').length===1");
const group=[a];
for(let n=1;n<5;n++){
 const b=await make(n);group.push(b);
 await a.act('invite');await a.waitFor("!!document.querySelector('.sg-link input').value");
 const url=await a.run("document.querySelector('.sg-link input').value");
 await b.run('location.hash='+JSON.stringify(new URL(url).hash));await wait(400);await b.act('join');
 await b.waitFor("document.querySelectorAll('.sg-member').length==="+(n+1));
 assert.equal(await b.run("location.hash"),'');
 const token=new URL(url).hash.slice(5);
 assert.equal(await b.run("JSON.stringify([Object.values(localStorage),Object.values(sessionStorage)]).includes("+JSON.stringify(token)+")"),false);
}
for(const b of group){
 assert.equal(await b.run("tally"),0);
 await b.act('share');
}
await a.waitFor("document.querySelectorAll('.sg-member small').length===5");
console.log('all five visible',errors);
for(const b of group)assert.equal(await b.run('calls'),b.requests);
await a.act('meet');await a.run("document.querySelector('.sg-place').value='ایستگاه'");await a.act('meet');await wait(800);
const {x,y}=await a.run("(()=>{const b=document.querySelector('.atlas-window canvas').getBoundingClientRect();return{x:b.left+b.width*.52,y:b.top+b.height*.36}})()");
for(const type of ['mousePressed','mouseReleased'])await a.call('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});
await group[2].waitFor("document.querySelector('[data-sg=focus]').textContent.includes('ایستگاه')");
await a.snap('mobile-map','.atlas-window');await a.snap('members','.ski-group');
await group[1].snap('narrow','.sg-members');await group[3].snap('desktop','.atlas-window');
for(const b of group)assert.ok(await b.run('document.documentElement.scrollWidth<=innerWidth+1'));
await group[4].act('share');await a.waitFor("document.querySelectorAll('.sg-member small').length===4");
await group[2].run('rejectGPS()');await wait(1800);await a.waitFor("document.querySelectorAll('.sg-member small').length===3");
const b=group[1];await b.call('Network.enable');
const offline=offline=>b.call('Network.emulateNetworkConditions',{offline,latency:0,downloadThroughput:0,uploadThroughput:0});
await offline(true);await wait(1000);await b.waitFor("document.querySelector('.sg-status').textContent.includes('آفلاین')");
await offline(false);await b.waitFor("document.querySelector('.sg-status').textContent.startsWith('متصل')");
await a.waitFor("document.querySelectorAll('.sg-member small').length===3");
const hidden=group[3];
await hidden.run("Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))");
await a.waitFor("document.querySelectorAll('.sg-member small').length===2");
assert.equal(await hidden.run("document.querySelector('[data-sg=share]').getAttribute('aria-pressed')"),'false');
await hidden.run("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))");
assert.equal(await hidden.run("document.querySelector('[data-sg=share]').getAttribute('aria-pressed')"),'false');
for(const member of group){
 const keys=await member.run("caches.keys()");
 assert.ok(keys.every(k=>k.startsWith('snowradar-shell-v1:')||k.startsWith('snowradar-resorts-v1:')));
}
console.log('Invite URL scrubbed, no invitation token in Web Storage; hidden-page pause and cache isolation passed');
await t.test('map teardown immediately revokes a synthetic GPS fix',async()=>{
 await a.waitFor("[...document.querySelectorAll('.sg-member')].some(row=>row.textContent.includes('بهار')&&row.querySelector('small'))");
 const teardown=await b.run(`(()=>{
  const sent=[],original=WebSocket.prototype.send;
  WebSocket.prototype.send=function(payload){sent.push(JSON.parse(payload));return original.call(this,payload)};
  try{
   resortMap.lost();
   return {sent,pressed:document.querySelector('[data-sg=share]').getAttribute('aria-pressed')};
  }finally{WebSocket.prototype.send=original}
 })()`);
 assert.equal(teardown.pressed,'false');
 assert.ok(teardown.sent.some(message=>message.op==='pause'),'teardown must send pause synchronously, before the next UI tick');
 await a.waitFor("[...document.querySelectorAll('.sg-member')].some(row=>row.textContent.includes('بهار')&&!row.querySelector('small')&&row.textContent.includes('متوقف'))");
});
await a.run("document.querySelector('.sg-member:last-child button:last-child').click()");
await group[4].waitFor("document.querySelector('.sg-active').hidden");
await a.run("window.confirm=()=>true");await a.act('end');
await b.waitFor("document.querySelector('.sg-active').hidden");
assert.deepEqual(errors,[]);console.log('consent, meeting, stop, revocation, reconnect, removal and end passed');
}finally{await browserCall('Browser.close')}
}finally{edge.kill()}});
