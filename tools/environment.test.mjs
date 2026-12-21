import fs from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const read=f=>fs.readFileSync('ui/'+f,'utf8');
const terrain=read('terrain.js').replace("'/*TILES*/'",()=>read('terrain.json'));
const {decodeTerrain,terrainTiles:{width,spacing,data}}=new Function(terrain+';return {terrainTiles,decodeTerrain}')();
const map=JSON.parse(read('dizin.json'));

test('local terrain tiles decode with bounded, correctly oriented heights at forecast anchors',async()=>{
 assert.deepEqual(data.map(s=>s.id),['tochal','dizin','darbandsar']);
 assert.deepEqual(data.map(s=>s.bearing),[0,180,0]);
 for(const [index,s] of data.entries()){
  const {rgba}=await decodeTerrain(s);
  assert.equal(rgba.length,width*s.height*4);
  const mid=s.range/spacing+s.extra;
  let m=0;
  for(const x of [width/2-1,width/2])for(const y of [mid-1,mid]){
   const i=(y*width+x)*4;
   m+=((rgba[i]+rgba[i+1]/255)/64-2)*1800/1.32+s.eye;
  }
  assert.ok(Math.abs(m/4-[3698,3140,2639][index])<30,s.id+' '+m/4);
 }
 await assert.rejects(decodeTerrain({...data[0],height:data[0].height+1}));
});

test('Dizin route inventory, stations and traced perimeter stay inside DEM interpolation bounds',()=>{
 assert.deepEqual(['g','c','s'].map(k=>map.lines.filter(l=>l.type===k).length),[4,3,9]);
 assert.equal(new Set(map.lines.map(l=>l.id)).size,16);
 assert.equal(Object.keys(map.points).length,18);
 assert.deepEqual(map.boundary[0],map.boundary.at(-1));
 const t=data[1];
 for(const [lat,lon] of [...map.boundary,...Object.values(map.points),...map.lines.flatMap(l=>l.path)]){
  const u=(t.lon-lon)*111320*Math.cos(t.lat*Math.PI/180)/spacing+width/2-.5;
  const v=(t.range+(t.lat-lat)*110960)/spacing+t.extra-.5;
  assert.ok(u>=0&&u<width-1&&v>=0&&v<t.height-1);
 }
 const pairs=JSON.parse(read('resort-map.js').match(/const stationPairs=(.*);/)[1]);
 for(const [i,[low,high]] of pairs.entries()){
  assert.deepEqual(map.lines[i].path[0],map.points[low]);
  assert.deepEqual(map.lines[i].path.at(-1),map.points[high]);
 }
});
test('V3 data ships inline with attribution and without runtime fetches',()=>{
 const html=fs.readFileSync('index.html','utf8');
 for(const s of data)assert.ok(html.includes(s.bytes));
 assert.ok(html.includes(JSON.stringify(map)));
 for(const f of ['terrain.js','resort-map.js','alpine-renderer.js'])assert.doesNotMatch(read(f),/\b(fetch|XMLHttpRequest|WebSocket)\b/);
 assert.match(map.source,/OpenStreetMap/);
});