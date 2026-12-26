// Loopback simulation only. All state is volatile. No persistence or telemetry.
import {randomBytes,createHash} from 'node:crypto';
import sites from './site-bounds.mjs';
const token=()=>randomBytes(32).toString('base64url');
const digest=s=>createHash('sha256').update(s).digest('hex');
const name=s=>typeof s==='string'&&/^[\p{L}\p{M}\p{N} ‌_-]{1,24}$/u.test(s)&&s.trim();
export const lifetime=8*3600000;
function inside(site,{lat,lon},r){
 if(![lat,lon,r].every(Number.isFinite)||r<=0||r>100)return false;
 const sign=site.bearing===180?-1:1;
 const y=site.range+sign*(lat-site.lat)*110960;
 return Math.abs(lon-site.lon)*111320*Math.cos(site.lat*Math.PI/180)+r<8010&&
  y-r>54-site.extra*45&&y+r<10692;
}
export function relay(clock=Date.now){
 const rooms=new Set(),sessions=new Map(),invites=new Map(),clients=new Map();
 function pause(m){m.share=false;m.fix=null}
 function state(g){
  return {type:'state',name:g.name,site:g.site.id,end:g.end,meet:g.meet,
   members:[...g.members].map(m=>({id:m.id,name:m.name,color:m.color,online:!!m.c,updated:Number.isFinite(m.last)?m.last:null,share:m.share,fix:m.fix,owner:m===g.owner}))};
 }
 function emit(g,event=state(g),except){
  for(const m of g.members)if(m.c&&m!==except)m.c.send(event);
 }
 function revoke(g){for(const [k,v] of invites)if(v.g===g)invites.delete(k)}
 function remove(m){
  pause(m);m.g.members.delete(m);sessions.delete(m.key);
  if(m.c){clients.delete(m.c);m.c.send({type:'exit'});m.c.close();m.c=null}
 }
 function end(g){
  for(const m of g.members)remove(m);
  g.meet=null;revoke(g);rooms.delete(g);
 }
 function sweep(){
  const now=clock();
  for(const [k,v] of invites)if(now>=v.end)invites.delete(k);
  for(const g of rooms){
   if(now>=g.end){end(g);continue}
   let changed=false;
   for(const m of g.members){
    if(!m.c&&now-m.lost>=120000){
     remove(m);changed=true;
     if(g.owner===m){revoke(g);g.owner=g.members.values().next().value}
     continue;
    }
    if((m.share&&now-m.lease>=60000)||(m.fix&&now-m.fix.stamp>=60000)){pause(m);changed=true}
   }
   if(!g.members.size)end(g);else if(changed)emit(g);
  }
  for(const [c,a] of clients)if(!a.member&&now-a.at>30000){clients.delete(c);c.close()}
 }
 function disconnect(c){
  const m=clients.get(c)?.member;clients.delete(c);
  if(m&&m.c===c){m.c=null;m.lost=clock();pause(m);emit(m.g)}
 }
 function connect(c){
  if(clients.size>=32){c.close();return}
  clients.set(c,{at:clock(),budget:16,last:clock()});
 }
 function message(c,d){
  sweep();
  const a=clients.get(c),now=clock();
  if(!a)return;
  const fail=(reason='invalid')=>c.send({type:'error',reason});
  if(!d||typeof d!=='object'||Array.isArray(d))return fail();
  const op=d.op;
  let m=a.member;
  a.budget=Math.min(16,a.budget+(now-a.last)/1500);a.last=now;
  if(--a.budget<0&&!(m&&['pause','leave','end'].includes(op))){
   disconnect(c);c.close();return;
  }
  if(!m){
   let g,secret;
   const key=typeof d.token==='string'?digest(d.token):'';
   if(op==='resume'){
    m=sessions.get(key);
    if(!m||m.c||!m.g.members.has(m))return fail('expired');
    g=m.g;
   }else{
    const alias=name(d.alias);
    if(!alias)return fail('name');
    if(op==='create'){
     const site=sites.find(t=>t.id===d.site),title=name(d.title);
     if(!site||!title||rooms.size>=3)return fail();
     g={name:title,site,end:now+lifetime,members:new Set(),meet:null};
     rooms.add(g);
    }else if(op==='join'){
     const invite=invites.get(key);
     if(!invite)return fail('invite');
     g=invite.g;
     if(g.members.size>=5)return fail('full');
     if([...g.members].some(p=>p.name.toLowerCase()===alias.toLowerCase()))return fail('name');
     invites.delete(key);
    }else return fail();
    secret=token();
    const color=[0,1,2,3,4].find(i=>![...g.members].some(p=>p.color===i));
    m={g,id:randomBytes(12).toString('hex'),name:alias,color,key:digest(secret),last:-Infinity};
    g.owner??=m;g.members.add(m);sessions.set(m.key,m);
   }
   pause(m);m.c=c;a.member=m;
   c.send({type:'session',id:m.id,token:secret});emit(g);return;
  }
  const g=m.g;
  if(m.c!==c||sessions.get(m.key)!==m||!g.members.has(m)||g.end<=now)return fail('expired');
  if('id' in d||'group' in d||'member' in d)return fail();
  if(op==='ping'){c.send({type:'pong'});return}
  if(op==='leave'){
   if(g.members.size===1)end(g);else{
    remove(m);if(g.owner===m){revoke(g);g.owner=g.members.values().next().value}emit(g);
   }
   return;
  }
  if(op==='pause')pause(m);
  else if(op==='share'){
   if(d.consent!==true)return fail();
   m.share=true;m.lease=now;
  }else if(op==='fix'){
   const {lat,lon,r,altitude,stamp}=d;
   if(!m.share||!inside(g.site,d,r)||!Number.isFinite(stamp)||stamp>now+1000||now-stamp>20000||
     stamp<=m.lastStamp||now-m.last<9000||!(altitude===null||Number.isFinite(altitude)&&altitude>=-500&&altitude<=9000))return fail('fix');
   m.last=m.lease=now;m.lastStamp=stamp;
   m.fix={lat,lon,r,altitude,stamp,at:now};
   emit(g,{type:'point',id:m.id,fix:m.fix},m);
   c.send({type:'ack',at:now,fix:m.fix});return;
  }else if(op==='meet'){
   if(!name(d.title)||!inside(g.site,d,1))return fail();
   g.meet={name:name(d.title),lat:d.lat,lon:d.lon};
  }else if(op==='clear')g.meet=null;
  else if(m!==g.owner)return fail();
  else if(op==='invite'){
   const count=[...invites.values()].filter(v=>v.g===g).length;
   if(count+g.members.size>=5)return fail('full');
   const code=token();
   invites.set(digest(code),{g,end:Math.min(now+900000,g.end)});
   c.send({type:'invite',token:code});return;
  }else if(op==='revoke'){revoke(g);c.send({type:'revoked'});return}
  else if(op==='remove'){
   const other=[...g.members].find(p=>p.id===d.target);
   if(!other||other===m)return fail();
   remove(other);revoke(g);
  }else if(op==='end'){end(g);return}
  else return fail();
  emit(g);
 }
 // Adapter-only deadline enumeration; no credentials or location are persisted.
 function nextDeadline(){
  let at=Infinity;
  for(const v of invites.values())at=Math.min(at,v.end);
  for(const g of rooms){
   at=Math.min(at,g.end);
   for(const m of g.members){
    if(!m.c)at=Math.min(at,m.lost+120000);
    if(m.share)at=Math.min(at,m.lease+60000);
    if(m.fix)at=Math.min(at,m.fix.stamp+60000);
   }
  }
  for(const a of clients.values())if(!a.member)at=Math.min(at,a.at+30001);
  return at;
 }
 return {connect,message,disconnect,sweep,nextDeadline,counts:()=>[rooms.size,sessions.size,invites.size]};
}
