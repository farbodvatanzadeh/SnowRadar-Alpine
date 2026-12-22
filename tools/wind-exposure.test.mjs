import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=f=>fs.readFileSync('ui/'+f,'utf8').replaceAll('\r','');
const src=read('wind-exposure.js');
const {alpineWindReading,alpineWindVector,alpineWindGrid,terrainTiles,decodeTerrain}=
 new Function(src+'\n'+read('terrain.js').replace("'/*TILES*/'",()=>read('terrain.json'))+
 ';return {alpineWindReading,alpineWindVector,alpineWindGrid,terrainTiles,decodeTerrain}')();

test('Incoming cardinal winds respect DEM orientation and rotate with the camera',()=>{
 for(const tile of terrainTiles.data){
  const sign=tile.id==='dizin'?-1:1;
  for(const [degrees,x,y] of [[0,0,1],[90,1,0],[180,0,-1],[270,-1,0]]){
   const [u,v]=alpineWindVector(degrees,tile.bearing);
   assert.ok(Math.abs(u-x*sign)<1e-8&&Math.abs(v-y*sign)<1e-8);
  }
 }
 const rotate=new Function('flow','angle',src.slice(src.indexOf('  const [u,v]=flow.vector'),src.indexOf('  const r=Math.hypot(W,H)'))+'return theta');
 const north={vector:alpineWindVector(0,0)};
 assert.ok(Math.abs(rotate(north,0)-Math.PI/2)<1e-8);
 assert.ok(Math.abs(Math.cos(rotate(north,Math.PI/2))+1)<1e-8);
 assert.ok(Math.sin(rotate({vector:alpineWindVector(0,180)},0))<0);
});
test('Missing, variable, calm and due north never become fake winds',()=>{
 const at=(s,d,g)=>alpineWindReading({wind_speed_10m:[s],wind_direction_10m:[d],wind_gusts_10m:[g]},0);
 assert.deepEqual(at(null,NaN,-1),{speed:null,direction:null,gust:null});
 assert.deepEqual(at(0,0),{speed:0,direction:0,gust:null});
 assert.equal(at(15,360).direction,0);
 assert.equal(at(12,361,22).direction,null);
 assert.equal(at(20,88,50).gust,50);
});
test('Synthetic hill changes windward face when wind reverses and exposes crest',()=>{
 const w=120,h=120,rgba=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const z=Math.max(0,500-25*Math.abs(x-59)),a=(2+1.32*z/1800)*64,i=4*(y*w+x);
  rgba[i]=a;rgba[i+1]=Math.round(255*(a%1));
 }
 const sample=alpineWindGrid({width:w,height:h,rgba,extra:0,range:2700,bearing:0});
 const east=sample(90).mask,west=sample(270).mask;
 const at=(m,x)=>m[30*60+(x>>1)];
 assert.ok(at(east,69)>at(east,49));
 assert.ok(at(west,49)>at(west,69));
 assert.ok(at(east,59)>at(east,31));
 assert.equal(at(east,69),at(west,49));
});
test('All three packaged DEMs yield exposure contrast without mutating terrain or using a provider',async()=>{
 for(const tile of terrainTiles.data){
  const data=await decodeTerrain(tile),initial=data.rgba.slice();
  const compute=alpineWindGrid(data),a=compute(45),b=compute(225);
  assert.equal(a.mask.length,data.width*data.height/4);
  assert.ok(a.mask.some(v=>v>180)&&a.mask.some(v=>v<80));
  assert.ok(a.mask.some((v,i)=>Math.abs(v-b.mask[i])>100));
  assert.equal(a.bands.length,3);
  assert.deepEqual(data.rgba,initial);
 }
 assert.doesNotMatch(src,/fetch\(|XMLHttpRequest|sendBeacon|localStorage/);
 assert.ok(fs.readFileSync('index.html','utf8').replaceAll('\r','').includes(src.trim()));
});
