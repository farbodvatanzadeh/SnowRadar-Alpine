import {fileURLToPath} from 'node:url';
import test from 'node:test';import fs from 'node:fs';import vm from 'node:vm';import crypto from 'node:crypto';import assert from 'node:assert/strict';
const dir=fileURLToPath(new URL('../../',import.meta.url)),base='https://farbodvatanzadeh.github.io/SnowRadar-Alpine/',metadata=JSON.parse(fs.readFileSync(dir+'/version.json'));
let assertions=0;function ok(value,label){assert(value,label);assertions++}
const tick=()=>new Promise(r=>setImmediate(r));
class MemoryCache{constructor(){this.data=new Map()}async put(k,v){this.data.set(String(k),v.clone())}async match(k){return this.data.get(String(k))?.clone()}}
async function workerTest(){const events={},stores=new Map(),deleted=[],calls=[];let offline=false,broken=false,claimed=false;
 const caches={open:async k=>{if(!stores.has(k))stores.set(k,new MemoryCache());return stores.get(k)},keys:async()=>[...stores.keys()],delete:async k=>{deleted.push(k);return stores.delete(k)}};
 const prefix='snowradar-shell-v1:'+encodeURIComponent('/SnowRadar-Alpine/')+':';for(const name of [prefix+'old','snowradar-weather','other-app', 'snowradar-shell-v1:'+encodeURIComponent('/other/')+':old'])await caches.open(name);
 const scope={location:{href:base+'sw.js'},registration:{update:async()=>{}},clients:{claim:async()=>{claimed=true},matchAll:async()=>[]},skipWaiting:async()=>{},addEventListener:(name,fn)=>events[name]=fn};
 const context={self:scope,caches,URL,Response,AbortController,setTimeout,clearTimeout,TextEncoder,crypto:crypto.webcrypto,fetch:async(url,options)=>{calls.push({url,options});if(offline)throw Error('offline');const path=new URL(url).pathname.slice('/SnowRadar-Alpine/'.length)||'index.html';if(broken&&path==='index.html')return new Response('<html>old deployment</html>');try{return new Response(fs.readFileSync(dir+'/'+path),{status:200})}catch{return new Response('missing',{status:404})}}};
 vm.runInNewContext(fs.readFileSync(dir+'/sw.js','utf8'),context);
 async function event(name,args={}){let promise;events[name]({...args,waitUntil:p=>{promise=p}});return promise}
 broken=true;let failed=false;try{await event('install')}catch{failed=true}ok(failed,'bad HTML prevents installation');ok(!deleted.length&&stores.has(prefix+'old'),'failed install preserves old caches');broken=false;
 await event('install');ok(stores.has(prefix+metadata.build),'verified shell staged');ok(calls.every(c=>c.options.cache==='no-store'),'install bypasses HTTP cache');
 await event('activate');ok(claimed,'worker claims scope');ok(!stores.has(prefix+'old'),'old managed shell removed');ok(stores.has('snowradar-weather')&&stores.has('other-app')&&stores.has('snowradar-shell-v1:'+encodeURIComponent('/other/')+':old'),'weather unrelated and other-scope caches retained');
 async function fetchEvent(url,mode='navigate'){let result;events.fetch({request:{url,mode,method:'GET'},respondWith:p=>{result=p},waitUntil:()=>{}});return result}
 offline=true;const response=await fetchEvent(base+'index.html?sr_build='+metadata.build);ok(response.status===200,'offline navigation served');ok((await response.text()).includes('snowradar-updater'),'offline HTML contains updater and app');
 ok(await fetchEvent('https://api.open-meteo.com/v1/forecast?x=1','cors')===undefined,'weather fetch never intercepted');ok(await fetchEvent(base+'unrelated.html')===undefined,'unrelated page not intercepted');
 let versionFailed=false;try{await fetchEvent(base+'version.json','cors')}catch{versionFailed=true}ok(versionFailed,'version metadata never served stale offline');
 offline=false;broken=true;const fallback=await fetchEvent(base);ok((await fallback.text()).includes('snowradar-updater'),'invalid network HTML falls back to verified shell');
 const current=stores.get(prefix+metadata.build);current.data.delete(base+'__shell_verified__');await caches.open(prefix+'new-old');let activateFailed=false;try{await event('activate')}catch{activateFailed=true}ok(activateFailed&&stores.has(prefix+'new-old'),'unverified activation never deletes prior shell');
}
async function clientCase({remote=metadata,current=metadata.build,query='',offline=false,badHtml=false,sessionBlocked=false,records=[],editing=false}={}){
 const handlers={},messages={},sources=[{dataset:{},textContent:'forecast engine'},{dataset:{legacySw:'true'},textContent:'old registration'},{dataset:{},textContent:'ui layer'}],executed=[],storage=new Map(),requests=[],nav=[];let href=base+'index.html'+query;let registerOptions;
 storage.set('snowradar-update-attempts:/SnowRadar-Alpine/',JSON.stringify(records));
 const elements={'snowradar-version':{},refresh:{disabled:false}};
 const document={hidden:false,activeElement:{matches:()=>editing},querySelector:()=>({content:current}),getElementById:id=>elements[id],querySelectorAll:()=>sources,createElement:()=>({remove(){}}),body:{append:s=>executed.push(s.textContent)},addEventListener:(n,f)=>handlers[n]=f};
 const sw={register:async(url,options)=>{registerOptions={url,options};return {update:async()=>{}}},addEventListener:(n,f)=>messages[n]=f};
 const context={document,navigator:{onLine:!offline,serviceWorker:sw},location:{get href(){return href},protocol:'https:',hostname:'farbodvatanzadeh.github.io',hash:'',replace:url=>nav.push(url)},history:{replaceState:(a,b,url)=>{href=url}},window:{addEventListener:(n,f)=>handlers[n]=f},sessionStorage:{getItem:k=>{if(sessionBlocked)throw Error('denied');return storage.get(k)},setItem:(k,v)=>{if(sessionBlocked)throw Error('denied');storage.set(k,v)}},URL,AbortController,setTimeout,clearTimeout,setInterval:()=>{},Response,TextEncoder,crypto:crypto.webcrypto,fetch:async(url,options)=>{requests.push({url,options});if(offline)throw Error('offline');return new URL(url).pathname.endsWith('version.json')?new Response(JSON.stringify(remote)):new Response(badHtml?'bad':fs.readFileSync(dir+'/index.html','utf8'))}};
 vm.runInNewContext(fs.readFileSync(dir+'/index.html','utf8').match(/<script id="snowradar-updater">([\s\S]*?)<\/script>/)[1],context);for(let i=0;i<100&&!executed.length&&!nav.length;i++)await new Promise(r=>setTimeout(r,5));
 return {executed,requests,nav,registerOptions,handlers,messages,context,href,storage,elements};
}
async function clientTest(){
 let c=await clientCase();ok(c.executed.join(',')==='forecast engine,ui layer','original scripts execute once in order and legacy registration skipped');ok(c.requests.length===1,'current build checks metadata only');ok(c.registerOptions.options.updateViaCache==='none','worker update bypasses HTTP cache');ok(c.registerOptions.options.scope==='/SnowRadar-Alpine/','project subpath scope correct');ok(!c.nav.length,'first install does not reload');
 c.handlers.pageshow({persisted:true});for(let i=0;i<5;i++)await tick();ok(c.executed.length===2,'BFCache recheck never reruns scripts');ok(c.requests.every(r=>!r.url.includes('open-meteo')),'updater never calls weather API');
 c=await clientCase({current:'20261129.1'});if(c.nav.length!==1)console.log({nav:c.nav,executed:c.executed,requests:c.requests.length,note:c.elements['snowradar-version']});ok(c.nav.length===1&&!c.executed.length,'verified newer shell navigates before weather startup');ok(new URL(c.nav[0]).searchParams.get('sr_build')===metadata.build,'reload uses version token');
 c=await clientCase({current:'20261129.1',badHtml:true});ok(!c.nav.length&&c.executed.length===2,'partial deployment retains and starts existing app');
 c=await clientCase({offline:true});ok(c.executed.length===2&&!c.requests.length,'offline starts existing app immediately');
 c=await clientCase({current:'20261129.1',query:'?sr_build='+metadata.build});ok(!c.nav.length&&c.executed.length===2,'same-target URL guard prevents repeated reload');
 c=await clientCase({current:'20261129.1',query:'?sr_attempt=2',sessionBlocked:true});ok(!c.nav.length,'query retry cap works with storage unavailable');
 c=await clientCase({current:'20261129.1',records:[{build:metadata.build,time:Date.now()}]});ok(!c.nav.length,'session retry guard prevents retry of attempted build');
 c=await clientCase({query:'?sr_attempt=2&sr_build='+metadata.build});ok(!new URL(c.href).searchParams.has('sr_attempt'),'successful verified startup resets URL attempt budget');
 c=await clientCase({remote:{...metadata,entry:'https://other.example/app'}});ok(!c.nav.length&&c.executed.length===2,'invalid cross-origin manifest rejected');
}
test('Service Worker verified install, cache scope, offline shell and tamper rejection',workerTest);
test('Application updater offline startup, partial deployment and reload loop guards',clientTest);
