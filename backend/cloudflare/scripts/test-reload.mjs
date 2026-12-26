import fs from 'node:fs';
import https from 'node:https';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {runtimeRequire,certPath,runtimeRoot} from './paths.mjs';
import path from 'node:path';
const WebSocket=runtimeRequire()('ws');
const ca=fs.readFileSync(certPath);
const worker=path.join(runtimeRoot,'src/worker.mjs');
const original=fs.readFileSync(worker,'utf8');
const previous="headers.set('Cache-Control','no-store');";
const marker="headers.set('X-SnowRadar-Reload-Test','local');";
assert.ok(original.includes(previous)&&!original.includes(marker));
const url='https://localhost:4202',wait=ms=>new Promise(r=>setTimeout(r,ms));
function http(){return new Promise((ok,fail)=>{const r=https.get(url+'/version.json',{ca,timeout:3000},res=>{res.resume();res.on('end',()=>ok(res.headers))});r.on('error',fail);r.on('timeout',()=>r.destroy(Error('timeout')));})}
async function ready(marked){
 for(let i=0;i<80;i++){
  try{const h=await http();if(Boolean(h['x-snowradar-reload-test'])===marked)return}catch{}
  await wait(250);
 }
 throw Error('local rebuild not observed');
}
async function open(){
 const w=new WebSocket('wss://localhost:4202/group',{origin:url,ca,handshakeTimeout:5000});
 const queue=[];w.on('message',d=>queue.push(JSON.parse(d)));w.on('error',()=>{});
 await once(w,'open');
 return {w,send(op,extra={}){w.send(JSON.stringify({op,...extra}))},async next(type){for(let i=0;i<100;i++){const n=queue.findIndex(e=>e.type===type);if(n>=0)return queue.splice(0,n+1).at(-1);await wait(100)}throw Error('Missing '+type)}};
}
let a,b,extra;
try{
 a=await open();a.send('create',{site:'dizin',title:'Reload Test',alias:'Owner'});
 const session=await a.next('session');await a.next('state');
 a.send('share',{consent:true});await a.next('state');
 a.send('fix',{lat:36.03,lon:51.42,r:12,altitude:3000,stamp:Date.now()});await a.next('ack');
 a.send('invite');const invite=await a.next('invite');
 const closed=once(a.w,'close');
 // Reversible staging-only edit to ensure Wrangler builds genuinely new code.
 fs.writeFileSync(worker,original.replace(previous,previous+marker));
 await ready(true);
 const event=await Promise.race([closed.then(()=>true),wait(10000).then(()=>false)]);
 assert.equal(event,true,'old socket did not disconnect on rebuild');
 b=await open();b.send('resume',{token:session.token});assert.equal((await b.next('error')).reason,'expired');
 extra=await open();extra.send('join',{token:invite.token,alias:'Old Invite'});assert.equal((await extra.next('error')).reason,'invite');
 console.log('PASS: verified Worker code reload; old socket closed, resume token and invitation rejected, no position restored');
}finally{
 for(const c of [a,b,extra])c?.w.close();
 fs.writeFileSync(worker,original);
 await ready(false);
 assert.equal(fs.readFileSync(worker,'utf8'),original);
 console.log('Restored staging source byte-for-byte, preview responding');
}