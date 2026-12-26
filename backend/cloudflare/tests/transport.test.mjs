import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import fs from 'node:fs';
import https from 'node:https';
import {createHash} from 'node:crypto';
import {runtimeRequire,certPath} from '../scripts/paths.mjs';
const WebSocket=runtimeRequire()('ws');
const ca=fs.readFileSync(certPath);
const origin='https://localhost:4202',base='wss://localhost:4202';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function get(path,headers={},method='GET'){
 return new Promise((ok,fail)=>{const r=https.request(origin+path,{ca,servername:'localhost',headers,method,timeout:5000},res=>{
 const chunks=[];res.on('data',d=>chunks.push(d));res.on('end',()=>ok({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks)}));
 });r.on('error',fail);r.on('timeout',()=>r.destroy(Error('timeout')));r.end()});
}
function raw(path='/group',o=origin){return new WebSocket(base+path,{ca,origin:o,handshakeTimeout:5000})}
async function rejectUpgrade(path,o){
 const w=raw(path,o);await new Promise((ok,fail)=>{w.once('error',ok);w.once('open',()=>{w.close();fail(Error('unexpected upgrade'))})});
}
async function closedWith(payload,code){
 const w=raw();await once(w,'open');const close=once(w,'close');w.on('error',()=>{});
 w.send(payload);assert.equal((await close)[0],code);
}
async function client(){
 const w=raw(),events=[];let wake;
 w.on('message',d=>{events.push(JSON.parse(d));wake?.()});
 await once(w,'open');
 return {w,events,send(op,args={}){w.send(JSON.stringify({op,...args}))},async next(type,pred=()=>true,timeout=5000){
  const end=Date.now()+timeout;
  do{
   const i=events.findIndex(x=>x.type===type&&pred(x));
   if(i>=0){const item=events[i];events.splice(0,i+1);return item}
   await Promise.race([new Promise(r=>wake=r),wait(100)]);wake=null;
  }while(Date.now()<end);
  throw Error('Timed out waiting for '+type);
 },close(){w.close()}};
}
const pos=()=>({lat:36.03,lon:51.42,r:12,altitude:3200,stamp:Date.now()});
test('TLS shell bytes, strict HTTP methods, exact host and route boundaries',async()=>{
 const v=await get('/version.json'),h=await get('/index.html'),root=await get('/');
 assert.equal(v.status,200);assert.equal(h.status,200);assert.deepEqual(h.body,root.body);
 assert.equal(createHash('sha256').update(h.body).digest('hex'),JSON.parse(v.body).htmlSha256);
 assert.equal(h.headers['referrer-policy'],'no-referrer');assert.equal(h.headers['cache-control'],'no-store');
 assert.equal((await get('/group')).status,403);
 assert.equal((await get('/src/worker.mjs')).status,404);assert.equal((await get('/wrangler.jsonc')).status,404);
 assert.equal((await get('/index.html',{},'POST')).status,404);
 assert.equal((await get('/index.html',{Host:'other.invalid'})).status,404);
});
test('WSS rejects foreign/missing origins, query token, wrong path and malformed frames',async()=>{
 await rejectUpgrade('/group','https://farbodvatanzadeh.github.io');
 await rejectUpgrade('/group','');
 await rejectUpgrade('/group?token=bogus',origin);
 await rejectUpgrade('/other',origin);
 await closedWith(Buffer.from('binary'),1003);
 await closedWith('{bad',1007);
 await closedWith('x'.repeat(1025),1009);
 await closedWith('ی'.repeat(513),1009);
});
test('real DO membership, one-use invitation, consent, isolation, meeting, resume and removal',async()=>{
 const all=[];const make=async()=>{const c=await client();all.push(c);return c};
 try{
  const a=await make(),b=await make(),stranger=await make(),other=await make();
  a.send('create',{site:'dizin',title:'Test',alias:'Owner'});await a.next('session');await a.next('state');
  other.send('create',{site:'dizin',title:'Other',alias:'Other'});await other.next('session');await other.next('state');
  stranger.send('fix',pos());assert.equal((await stranger.next('error')).type,'error');
  a.send('invite');const token=(await a.next('invite')).token;
  b.send('join',{token,alias:'Guest'});const session=await b.next('session');await b.next('state');await a.next('state',s=>s.members.length===2);
  stranger.send('join',{token,alias:'Replay'});assert.equal((await stranger.next('error')).reason,'invite');
  b.send('fix',pos());assert.equal((await b.next('error')).reason,'fix');
  b.send('share',{consent:true});await b.next('state',s=>s.members.some(m=>m.share));
  b.send('fix',pos());await b.next('ack');const point=await a.next('point');
  assert.equal(point.id,session.id);assert.equal(point.fix.lat,36.03);await wait(150);
  assert.equal(other.events.some(e=>e.type==='point'),false);
  b.send('meet',{lat:36.03,lon:51.42,title:'Meet'});await a.next('state',s=>s.meet?.name==='Meet');
  stranger.send('resume',{token:session.token});assert.equal((await stranger.next('error')).reason,'expired');
  b.close();await a.next('state',s=>s.members.some(m=>m.id===session.id&&!m.online&&m.fix===null));
  const resumed=await make();resumed.send('resume',{token:session.token});await resumed.next('session');await resumed.next('state');
  resumed.send('fix',pos());assert.equal((await resumed.next('error')).reason,'fix');
  a.send('remove',{target:session.id});await resumed.next('exit');await a.next('state',s=>s.members.length===1);
  a.send('end');await a.next('exit');other.send('end');await other.next('exit');
 }finally{for(const c of all)c.close()}
});
test('actual alarm revokes stale unauthenticated connection without further client activity',{timeout:45000},async()=>{
 const c=await client();const start=Date.now();const [code]=await once(c.w,'close');
 assert.ok(Date.now()-start>=29000&&Date.now()-start<44000);assert.equal(code,1000);
});

test('actual position lease alarm clears coordinates without client traffic',{timeout:75000},async()=>{
 const a=await client(),b=await client();
 try{
  a.send('create',{site:'dizin',title:'Lease Test',alias:'Owner'});
  await a.next('session');await a.next('state');
  a.send('invite');const token=(await a.next('invite')).token;
  b.send('join',{token,alias:'Synthetic'});const session=await b.next('session');await b.next('state');
  await a.next('state',s=>s.members.length===2);
  b.send('share',{consent:true});await b.next('state',s=>s.members.some(m=>m.share));
  b.send('fix',pos());await b.next('ack');await a.next('point');
  const start=Date.now();
  const expired=await a.next('state',s=>s.members.some(m=>m.id===session.id&&!m.share&&!m.fix),70000);
  assert.ok(Date.now()-start>=58000&&Date.now()-start<70000);
  assert.equal(expired.members.find(m=>m.id===session.id).fix,null);
  b.send('fix',pos());assert.equal((await b.next('error')).reason,'fix');
  a.send('end');await a.next('exit');
 }finally{a.close();b.close()}
});