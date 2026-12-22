import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=f=>fs.readFileSync('ui/'+f,'utf8');
const src=read('sun-exposure.js');
const {alpineSun,exposureGrid,decodeTerrain,terrainTiles}=new Function(src+'\n'+read('terrain.js').replace("'/*TILES*/'",()=>read('terrain.json'))+';return {alpineSun,exposureGrid,decodeTerrain,terrainTiles}')();

test('Solar geometry against SPA reference and local solstice noon',()=>{
 // Reda & Andreas SPA reference example, apparent altitude ~39.89°.
 const p=alpineSun({lat:39.742476,lon:-105.1786},'2003-10-17',12+30/60+30/3600,-25200);
 assert.ok(Math.abs(p.azimuth-194.34)<.5&&Math.abs(p.elevation-39.89)<.5);
 for(const site of terrainTiles.data){
  for(const [date,declination] of [['2026-12-22',-23.44],['2026-06-21',23.44]]){
   const noon=alpineSun(site,date,12,12600);
   assert.ok(Math.abs(noon.elevation-(90-site.lat+declination))<.2);
   assert.ok(Math.abs(noon.azimuth-180)<9);
   const morning=alpineSun(site,date,9,12600),evening=alpineSun(site,date,15,12600);
   assert.ok(morning.azimuth<180&&evening.azimuth>180);
   assert.equal(morning.x>0,site.bearing===0);
   assert.equal(evening.x>0,site.bearing===180);
   assert.ok(alpineSun(site,date,23,12600).rise<0);
  }
 }
});
test('Synthetic ridge casts shadow away from sun, slope faces and true vertical scale',()=>{
 const w=480,h=240,rgba=new Uint8Array(w*h*4);
 function set(x,y,m){
  const z=(m*1.32/1800+2)*64,k=4*(y*w+x);
  rgba[k]=Math.floor(z);rgba[k+1]=Math.round(255*(z%1));
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)set(x,y,x===230?100:0);
 const g=exposureGrid({width:w,height:h,range:2700,extra:0,rgba,bearing:0});
 const testRay=(x,sign,rise)=>g.lit(w*90+x,x,90,{x:sign,y:0,rise});
 assert.equal(testRay(225,1,.3),false);
 assert.equal(testRay(225,-1,.3),true);
 assert.equal(testRay(235,-1,.3),false);
 assert.equal(testRay(225,1,.5),true);
 assert.equal(testRay(229,1,.7),false);
 assert.equal(testRay(229,-1,.7),true);
});
test('All DEMs produce changing solar masks, sunset, night and no provider calls',async()=>{
 for(const t of terrainTiles.data){
  const grid=exposureGrid(await decodeTerrain(t));
  const mask=h=>grid.mask(alpineSun(t,'2026-12-22',h,12600));
  const morning=mask(9),noon=mask(12),afternoon=mask(15);
  assert.ok(morning.some(Boolean)&&noon.some(Boolean)&&afternoon.some(Boolean));
  assert.ok(morning.some((p,i)=>p!==afternoon[i]));
  assert.ok(mask(16).some(Boolean));
  assert.ok(!mask(17).some(Boolean)&&!mask(22).some(Boolean));
 }
 assert.doesNotMatch(src,/fetch\(|XMLHttpRequest|sendBeacon|localStorage/);
});
