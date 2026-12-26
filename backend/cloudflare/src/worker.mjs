import {DurableObject} from 'cloudflare:workers';
import {relay} from './group-relay.mjs';
const ORIGIN='https://localhost:4202';
const ASSETS=new Set(['/','/index.html','/sw.js','/version.json','/update.html','/manifest.webmanifest','/apple-touch-icon.png','/icon-192.png','/icon-512.png']);
const reject=(status=404)=>new Response(null,{status,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
const local=request=>new URL(request.url).origin===ORIGIN && request.method==='GET';
const socketRequest=request=>local(request)&&new URL(request.url).pathname==='/group'&&!new URL(request.url).search&&request.headers.get('Origin')===ORIGIN&&request.headers.get('Upgrade')?.toLowerCase()==='websocket';
export default {
 async fetch(request,env){
  if(!local(request))return reject();
  const url=new URL(request.url);
  if(url.pathname==='/group'){
   if(!socketRequest(request))return reject(403);
   return env.GROUPS.get(env.GROUPS.idFromName('snowradar-local-v1')).fetch(request);
  }
  if(!ASSETS.has(url.pathname))return reject();
  if(url.pathname==='/')url.pathname='/index.html';
  const upstream=await env.ASSETS.fetch(new Request(url.href,{method:'GET'}));
  if(!upstream.ok)return reject(upstream.status);
  const headers=new Headers(upstream.headers);
  headers.set('Cache-Control','no-store');headers.set('Referrer-Policy','no-referrer');
  headers.set('X-Content-Type-Options','nosniff');headers.set('Content-Security-Policy',"frame-ancestors 'none'");
  return new Response(upstream.body,{status:upstream.status,headers});
 }
};
export class SkiGroup extends DurableObject {
 constructor(ctx,env){
  super(ctx,env);
  this.ctx=ctx;this.core=relay();this.sockets=new Set();this.allowance=60;this.last=Date.now();this.due=Infinity;
 }
 // Standard WebSocket API deliberately prevents hibernation with connected
 // sessions. All protocol state stays volatile; no attachments or KV/SQL data.
 schedule(){
  const next=this.core.nextDeadline();
  if(next>=this.due)return;
  this.due=next;
  // Only the alarm timestamp is durable. An earlier alarm may safely wake
  // sooner than necessary when a fix/invite is replaced or revoked.
  this.ctx.waitUntil(this.ctx.storage.setAlarm(Math.max(Date.now()+1,next)).catch(()=>{
   this.due=Infinity;
   // If expiry cannot be scheduled, fail closed. No restoration of positions.
   for(const c of [...this.sockets])c.drop(1011);
   this.core=relay();
  }));
 }
 async alarm(){
  this.due=Infinity;this.core.sweep();this.schedule();
 }
 async fetch(request){
  if(!socketRequest(request))return reject(403);
  const now=Date.now();
  this.core.sweep();
  this.allowance=Math.min(60,this.allowance+(now-this.last)/1000);this.last=now;
  if(this.allowance<1||this.sockets.size>=32)return reject(429);
  this.allowance--;
  const [client,server]=Object.values(new WebSocketPair());
  server.accept();
  let active=true;
  const c={
   send:data=>{
    if(!active)return;
    try{
     if(server.readyState!==1||server.bufferedAmount>16384){c.drop(1011);return}
     server.send(JSON.stringify(data));
    }catch{c.drop(1011)}
   },
   close:()=>c.drop(1000),
   drop:code=>{
    if(!active)return;
    active=false;this.sockets.delete(c);this.core.disconnect(c);
    try{server.close(code||1000)}catch{}
    this.schedule();
   }
  };
  this.sockets.add(c);this.core.connect(c);
  server.addEventListener('message',e=>{
   if(!active)return;
   if(typeof e.data!=='string'){c.drop(1003);return}
   if(e.data.length>1024||new TextEncoder().encode(e.data).length>1024){c.drop(1009);return}
   let value;try{value=JSON.parse(e.data)}catch{c.drop(1007);return}
   try{this.core.message(c,value);this.schedule()}catch{c.drop(1011)}
  });
  server.addEventListener('close',()=>c.drop(1000));
  server.addEventListener('error',()=>c.drop(1011));
  this.schedule();
  return new Response(null,{status:101,webSocket:client});
 }
}