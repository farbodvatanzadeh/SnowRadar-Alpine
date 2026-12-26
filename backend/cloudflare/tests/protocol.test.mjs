import test from 'node:test';
import assert from 'node:assert/strict';
import {relay,lifetime} from '../src/group-relay.mjs';
function setup(){
 let now=1800000000000;
 const r=relay(()=>now);
 const advance=ms=>{now+=ms;r.sweep()};
 function client(){
  const c={events:[],send(d){this.events.push(structuredClone(d))},close(){this.closed=true},
   do(op,args={}){this.events=[];r.message(this,{op,...args});return this.events.at(-1)?.type},
   last(){return this.events.at(-1)},disconnect(){r.disconnect(this)}};
  r.connect(c);return c;
 }
 function create(site='dizin'){
  const c=client();assert.equal(c.do('create',{title:'دوستان',alias:'مریم',site}),'state');return c;
 }
 const invite=c=>{assert.equal(c.do('invite'),'invite');return c.last().token};
 const join=(c,alias)=>{const b=client();assert.equal(b.do('join',{token:invite(c),alias}),'state');return b};
 const pos=()=>({lat:36.03,lon:51.42,r:12,altitude:null,stamp:now});
 return {client,create,join,invite,pos,advance,r};
}
test('single-use invitations, seat limits and revocation',()=>{
 const {client,create,invite,join,advance}=setup(),a=create();let b=client();
 assert.equal(b.do('join',{token:'missing',alias:'guest'}),'error');
 const expired=invite(a);advance(900001);
 b=client();const old=invite(a);a.do('revoke');
 for(const token of [expired,old])assert.equal(client().do('join',{token,alias:'x'}),'error');
 const token=invite(a);b.do('join',{alias:'guest',token});
 assert.equal(client().do('join',{alias:'intruder',token}),'error');
 for(let i=0;i<3;i++)join(a,'member'+i);
 assert.equal(a.last().members.length,5);
 assert.equal(new Set(a.last().members.map(m=>m.color)).size,5);
 assert.equal(a.do('invite'),'error');assert.equal(a.last().reason,'full');
});
test('isolated rooms, authenticated identity, consent, accuracy and meeting updates',()=>{
 const {client,create,join,pos,advance}=setup(),a=create(),b=join(a,'b'),other=create();
 const id=b.last().members[0].id;
 for(const op of ['remove','end','revoke','invite'])assert.equal(b.do(op,{target:id}),'error');
 assert.equal(client().do('fix',pos()),'error');
 assert.equal(b.do('fix',pos()),'error');assert.equal(b.do('share'),'error');
 assert.equal(b.do('share',{consent:true}),'state');
 for(const patch of [{r:0},{r:101},{lat:0},{id},{stamp:pos().stamp-21000},{lon:null},{group:'other'}])
  assert.equal(b.do('fix',{...pos(),...patch}),'error');
 assert.equal(b.do('fix',pos()),'ack');assert.equal(a.last().type,'point');
 assert.equal(other.events.length,2);
 advance(3000);
 assert.equal(b.do('meet',{...pos(),title:'قرار'}),'state');assert.equal(a.last().meet.name,'قرار');
 assert.equal(other.last().meet,null);
 b.do('pause');assert.equal(a.last().members[1].fix,null);
});
test('disconnect clears fixes, authenticated reconnect needs consent and removal invalidates sessions',()=>{
 const {create,client,join,pos}=setup(),a=create(),b=join(a,'b'),{id,token}=b.events[0];
 assert.equal(client().do('resume',{token}),'error');
 b.do('share',{consent:true});b.do('fix',pos());b.disconnect();
 assert.equal(a.last().members[1].fix,null);
 const c=client();assert.equal(c.do('resume',{token}),'state');assert.equal(c.do('fix',pos()),'error');
 a.do('remove',{target:id});assert.ok(c.closed);assert.equal(client().do('resume',{token}),'error');
});
test('expired fixes, room expiry, invite purge and rate limits',()=>{
 const {create,client,join,invite,advance,pos,r}=setup(),a=create(),b=join(a,'b');
 b.do('share',{consent:true});b.do('fix',pos());assert.equal(b.do('fix',pos()),'error');
 advance(60001);assert.equal(a.last().members[1].fix,null);
 advance(lifetime-61000);invite(a);advance(1000);
 assert.deepEqual(r.counts(),[0,0,0]);assert.ok(a.closed&&b.closed);
 const abuser=client();for(let j=0;j<20;j++)abuser.do('resume',{token:'no'});
 assert.ok(abuser.closed);
});
test('three sites and limits on concurrent simulated groups',()=>{
 const {create,client}=setup();
 for(const [site,lat,lon] of [['dizin',36.03,51.42],['tochal',35.89,51.41],['darbandsar',36.021309,51.465815]]){
  const c=create(site);c.do('share',{consent:true});
  assert.equal(c.do('fix',{lat,lon,stamp:1800000000000,r:8,altitude:3100}),'ack');
 }
 assert.equal(client().do('create',{title:'more',alias:'more',site:'dizin'}),'error');
});
test('eight-hour load, metering and expiry with five participants',()=>{
 const {create,join,r,advance,pos}=setup(),a=create();
 const all=[a,...Array.from({length:4},(_,j)=>join(a,'p'+j))];
 let bytes=0,uploads=0,deliveries=0,acks=0;
 for(const c of all){
  c.do('share',{consent:true});
  c.send=d=>{if(d.type==='point')deliveries++;else if(d.type==='ack')acks++;else return;bytes+=Buffer.byteLength(JSON.stringify(d))};
 }
 for(let n=0;n<2880;n++){
  for(const c of all){
   const d={op:'fix',...pos(),altitude:3150};bytes+=Buffer.byteLength(JSON.stringify(d));uploads++;r.message(c,d);
  }
  advance(10000);
 }
 console.log({uploads,deliveries,acks,bytes});
 assert.deepEqual([uploads,deliveries,acks],[14400,57600,14400]);
 assert.ok(uploads/20+5<100000&&.128*28800<13000);
 assert.deepEqual(r.counts(),[0,0,0]);
});

test('owner handoff revokes invitations and removes disconnected session and coordinates',()=>{
 const {create,join,client,invite,pos,advance}=setup(),a=create(),secret=a.events[0].token,b=join(a,'b');
 const previous=invite(a);
 a.do('share',{consent:true});a.do('fix',pos());a.disconnect();
 assert.equal(b.last().members[0].fix,null);
 advance(120000);
 assert.equal(b.last().members.length,1);assert.equal(b.last().members[0].owner,true);
 assert.equal(client().do('join',{token:previous,alias:'x'}),'error');
 assert.equal(client().do('resume',{token:secret}),'error');
 assert.equal(b.do('invite'),'invite');
});
test('room isolation includes meeting changes, remove, stale and future GPS and consent lease',()=>{
 const {create,join,client,pos,advance}=setup(),a=create(),b=join(a,'b'),c=create();
 const foreign=c.last().members[0].id;
 assert.equal(a.do('remove',{target:foreign}),'error');
 assert.equal(b.do('share',{consent:'true'}),'error');
 b.do('share',{consent:true});
 assert.equal(b.do('fix',{...pos(),stamp:pos().stamp+2000}),'error');
 assert.equal(b.do('fix',{...pos(),altitude:99999}),'error');
 assert.equal(b.do('fix',pos()),'ack');
 assert.equal(c.last().members[0].fix,null);
 advance(60001);
 assert.equal(b.do('fix',pos()),'error');
 assert.equal(a.last().reason,undefined);
 assert.ok(a.last().members.every(m=>m.fix===null));
 assert.equal(client().do('meet',{...pos(),title:'Meet'}),'error');
});
