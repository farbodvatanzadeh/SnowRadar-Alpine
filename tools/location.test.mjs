import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=f=>fs.readFileSync('ui/'+f,'utf8');
const {atlasPosition,atlasFix,atlasInside}=new Function(read('location.js')+';return {atlasPosition,atlasFix,atlasInside}')();
const {data}=JSON.parse(read('terrain.json'));
const dizin=JSON.parse(read('dizin.json'));
test('GPS inverts the DEM sampler at multiple elevations and bearings',()=>{
 for(const t of data){
  for(const [x,y] of [[225,49],[267,190],[245,205]]){
   const d=t.bearing===0?1:-1;
   const lat=t.lat+d*((y+.5-t.extra)*45-t.range)/110960;
   const lon=t.lon+d*(x+.5-240)*45/(111320*Math.cos(t.lat*Math.PI/180));
   const [u,v]=atlasPosition(t,lat,lon);
   assert.ok(Math.abs(u*40+239.5-x)<1e-7);
   assert.ok(Math.abs(v*40+t.extra-.5-y)<1e-7);
  }
 }
});
test('Dizin actual ring and off-mesh rejection',()=>{
 assert.ok(atlasInside([36.03,51.42],dizin.boundary));
 assert.ok(!atlasInside([36.04,51.38],dizin.boundary));
 for(const tile of data)assert.ok(atlasFix(tile,{coords:{latitude:0,longitude:0,accuracy:10},timestamp:1},2).error);
});
test('Reject unreliable fixes and avoid synthesizing sensor readings',()=>{
 const t=data[0],fix=(c,time=0)=>atlasFix(t,{coords:{latitude:t.lat,longitude:t.lon,accuracy:10,...c},timestamp:time},100);
 for(const c of [{accuracy:0},{accuracy:110},{accuracy:null},{latitude:NaN},{longitude:null}])assert.ok(fix(c).error);
 assert.ok(fix({},-30000).error);
 assert.equal(fix({heading:22,speed:0}).heading,null);
 assert.equal(fix({}).speed,null);
 assert.equal(fix({altitude:3000}).altitude,null);
 assert.equal(fix({altitude:3000,altitudeAccuracy:8}).altitude,3000);
 assert.equal(fix({speed:4,heading:123}).heading,123);
});
test('Location is inline and independent of persistence or network',()=>{
 const src=read('location.js');
 assert.doesNotMatch(src,/fetch\(|Storage|XMLHttpRequest|sendBeacon|indexedDB|console\./);
 assert.ok(fs.readFileSync('index.html','utf8').replaceAll('\r','').includes(src.replaceAll('\r','')));
});
