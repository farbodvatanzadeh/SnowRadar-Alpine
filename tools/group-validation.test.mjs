import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto,createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const read=p=>fs.readFileSync(p,'utf8').replaceAll('\r\n','\n');
const sha=s=>createHash('sha256').update(s).digest('hex');
test('group is fail-closed on production, HTTP, alternate hosts and preview frames',()=>{
 const source=read('ui/live-group.js');
 const forbidden=new Proxy({}, {get(){throw Error('group touched a disabled surface')}});
 for(const [origin,framed] of [
  ['https://farbodvatanzadeh.github.io',false],['http://localhost:4199',false],
  ['https://127.0.0.1:4199',false],['https://localhost:4200',false],
  ['null',false],['https://localhost:4199',true]
 ]){
  const window={};window.top=framed?{}:window;
  const fn=vm.runInNewContext(source+'\nmountainGroup',{location:{origin},window,document:forbidden,WebSocket:forbidden,localStorage:forbidden,navigator:forbidden});
  assert.equal(fn(forbidden,forbidden,forbidden,forbidden,forbidden,forbidden),null);
 }
 assert.doesNotMatch(source,/\b(localStorage|sessionStorage|indexedDB|document\.cookie|sendBeacon)\b/);
 assert.equal([...source.matchAll(/wss:\/\/[^'"\s]+/g)].length,1);
 assert.ok(source.includes('wss://localhost:4199/group'));
 assert.ok(source.includes("history.replaceState(null,'',location.pathname+location.search)"));
});
test('release metadata matches actual shell bytes and recovery link',()=>{
 const meta=JSON.parse(read('version.json')),raw=fs.readFileSync('index.html');
 assert.equal(sha(raw),meta.htmlSha256);
 assert.ok(raw.toString().includes('name="snowradar-build" content="'+meta.build+'"'));
 assert.ok(read('sw.js').includes("BUILD='"+meta.build+"',HTML_HASH='"+meta.htmlSha256+"'"));
 assert.ok(read('update.html').includes('index.html?sr_build='+meta.build));
});
test('forecast engine, weather providers and intelligence are untouched',()=>{
 const diff=execFileSync('git',['diff','--name-only','HEAD'],{encoding:'utf8'}).trim().split(/\r?\n/);
 for(const p of ['ui/weather-engine.js','ui/toolkit.js','ui/resort-offline.js','ui/snow-material.js','ui/alpine-renderer.js','ui/sun-exposure.js','ui/wind-exposure.js','ui/freezing-level.js'])assert.ok(!diff.includes(p),p);
 assert.ok(!diff.some(p=>p.startsWith('intelligence/')||p.startsWith('.github/')));
});
async function install({missing,tamper}={}){
 const worker=read('sw.js'),meta=JSON.parse(read('version.json'));
 const assets=['manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png'];
 const handlers={},opened=[],stored=[],requested=[];
 let unread=false,skipped=false;
 const fetch=async value=>{
  const file=new URL(value).pathname.slice(1);
  requested.push(file);
  if(assets.includes(file)){
   assert.equal(unread,false,'previous asset body must be drained before next fetch');
   if(file===missing)return {ok:false};
   unread=true;
   return {ok:true,clone(){return {arrayBuffer:async()=>{unread=false;return new ArrayBuffer(1)}}}};
  }
  if(file==='version.json')return new Response(JSON.stringify(meta));
  if(file==='index.html')return new Response(fs.readFileSync('index.html','utf8')+(tamper?'tamper':''));
  throw Error('unapproved request '+file);
 };
 const self={location:{href:'https://localhost:4199/sw.js'},addEventListener:(k,fn)=>handlers[k]=fn,skipWaiting:async()=>{skipped=true}};
 const caches={open:async name=>{opened.push(name);return {put:async(url)=>stored.push(url)}}};
 vm.runInNewContext(worker,{self,caches,fetch,crypto:webcrypto,TextEncoder,URL,Response,AbortController,setTimeout,clearTimeout,Uint8Array});
 let result;handlers.install({waitUntil:p=>result=p});
 if(missing||tamper){
  await assert.rejects(result,missing?/Missing asset/:/HTML integrity mismatch/);
  assert.deepEqual(opened,[]);assert.deepEqual(stored,[]);assert.equal(skipped,false);
 }else{
  await result;
  assert.deepEqual(requested,['version.json','index.html',...assets]);
  assert.equal(opened.length,1);assert.equal(stored.length,6);
  assert.ok(stored.at(-1).endsWith('/__shell_verified__'));assert.equal(skipped,true);
 }
}
test('verified shell drains each asset before next fetch and writes marker last',()=>install());
test('missing asset prevents opening or overwriting cache',()=>install({missing:'apple-touch-icon.png'}));
test('tampered HTML fails integrity before caching',()=>install({tamper:true}));
