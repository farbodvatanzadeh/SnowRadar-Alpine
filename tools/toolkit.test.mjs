import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const read=f=>fs.readFileSync(new URL('../ui/'+f+'.js',import.meta.url),'utf8');
const {toolkitDEM,terrainMeasure,mountainSkyline,horizonDay,skiPath,skiConditions,writeResortPack,readResortPack,resortExpired}=
 Function(['sun-exposure','wind-exposure','toolkit','resort-offline'].map(f=>read(f).split('queueMicrotask')[0]).join('\n')+
 '\nreturn {toolkitDEM,terrainMeasure,mountainSkyline,horizonDay,skiPath,skiConditions,writeResortPack,readResortPack,resortExpired}')();
const site={lat:36.03,lon:51.42,z:3000,x:0,y:0};
test('east ridge delays direct light independently of astronomical day',()=>{
 const ridge=mountainSkyline(site,{sign:1,elevation:(x,y)=>Math.hypot(x,y)>1200?NaN:3000+Math.max(0,x*.5)});
 assert.ok(ridge[90]>26);assert.equal(ridge[270],0);
 const calc=sky=>horizonDay(site,'2026-03-21',12600,sky);
 const flat=calc(Array(360).fill(0)),blocked=calc(ridge);
 assert.ok(flat.sunrise>340&&flat.sunrise<400&&flat.sunset>1060&&flat.sunset<1140);
 assert.equal(blocked.sunrise,flat.sunrise);assert.ok(blocked.first>flat.first+75);
 assert.equal(blocked.last,flat.last);assert.ok(blocked.minutes<flat.minutes);
 const dark=calc(Array(360).fill(90));assert.equal(dark.minutes,0);assert.equal(dark.first,null);
});
const tile={...site,eye:3000,width:400,height:240,range:2430,extra:0,rgba:new Uint8Array(400*240*4)};
for(let i=0;i<tile.rgba.length;i+=4)tile.rgba[i]=128;
test('map projection inverted after rotation on north and south terrain',()=>{
 for(const bearing of [0,180]){
  const d=toolkitDEM({...tile,bearing}),p=d.point(150,210);
  assert.equal(p.lat>site.lat,bearing===0);assert.equal(p.z,3000);
  for(const a of [-.5,0,.7]){
   const [x,h,y]=d.world(p),s=Math.sin(a),c=Math.cos(a);
   const q=d.pick(x*c+y*s,(y*c-x*s)*.76+h*.65,a);
   assert.ok(Math.hypot(q.x-p.x,q.y-p.y)<.02);
  }
  assert.equal(d.pick(60,0,0),undefined);
 }
});
test('multi-segment profile includes ridge, net slope and endpoint',()=>{
 const point=(x,y)=>({x,y,z:x*.5+Math.min(y,120-y)});
 const m=terrainMeasure([point(0,0),point(120,0),point(120,120)],{point});
 assert.equal(m.horizontal,240);assert.equal(m.rise,60);assert.equal(m.percent,25);
 assert.ok(Math.abs(m.angle-14.036)<.001);assert.ok(m.ground>m.straight);
 assert.equal(m.samples.at(-1).distance,240);assert.equal(m.samples[6].z,120);
 assert.equal(terrainMeasure([point(0,0)],{point}).angle,null);
});
const nodes={a:site,b:{x:1,y:0,z:2999},c:{x:2,y:0,z:2998}};
const edge=(from,to,type)=>({verified:true,source:'fixture',status:'open',expires:20,type,from,to,length:2,path:[nodes[from],nodes[to]]});
const graph={verified:true,source:'fixture',nodes,edges:[edge('a','b','lift'),edge('b','c','trail')]};
test('only directed verified connected open paths, no off-piste or stale fallback',()=>{
 const route=g=>skiPath(g,'a','c','short',10);
 assert.equal(route(graph).rise,-2);assert.equal(route(graph).length,4);
 assert.equal(skiPath(graph,'c','a','short',10),null);
 assert.equal(route(null),null);
 for(const patch of [{verified:false},{expires:9},{status:'unknown'},{path:[site,null]},{length:NaN},{type:'lift'},{type:'shortcut'},{source:''},{path:[site,nodes.c]}])
  assert.equal(route({...graph,edges:[graph.edges[0],{...graph.edges[1],...patch}]}),null);
 assert.equal(route({...graph,edges:graph.edges.slice(1)}),null);
 const scored=skiConditions(graph,tile,toolkitDEM(tile),'2026-06-21',12,12600,{speed:12,direction:10});
 for(const key of ['sun','shade','gentle','wind'])assert.equal(skiPath(scored,'a','c',key,10).length,4);
});
test('atomic per-site forecast, timestamps, integrity, quota, interruption and eviction',async()=>{
 const row={stamp:Date.now(),data:{hourly:{time:['2026-12-26T10:00'],temperature_2m:[0]}}};
 const p={schema:1,height:3500,site:1,rows:[{row,height:3500}]};
 let stored;
 const c={match:()=>stored?.clone(),put:(_,r)=>{stored=r}};
 const check=()=>readResortPack(c,'k',1);
 await writeResortPack(c,'k',p);
 assert.equal(resortExpired(row.stamp,row.stamp+1799999),false);
 assert.equal(resortExpired(row.stamp,row.stamp+1800000),true);
 await assert.rejects(writeResortPack(c,'k',{...p,rows:[]}));
 for(const name of ['AbortError','QuotaExceededError']){
  await assert.rejects(writeResortPack({...c,put:()=>{throw new DOMException('failed',name)}},'k',p),{name});
  assert.deepEqual(await check(),p);
 }
 await assert.rejects(readResortPack(c,'k',0));
 stored=new Response('{}',{headers:stored.headers});await assert.rejects(check());
 stored=null;assert.equal(await check(),null);
});
