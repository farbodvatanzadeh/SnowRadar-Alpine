import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=f=>fs.readFileSync(new URL('../ui/'+f+'.js',import.meta.url),'utf8');
const {snowMaterial,snowSignature}=Function(read('sun-exposure')+read('freezing-level')+read('snow-material')+';return {snowMaterial,snowSignature}')();
const date='2026-12-26',time=Array.from({length:24},(_,i)=>date+'T'+String(i).padStart(2,'0')+':00');
const site={lat:36.03,lon:51.42,bearing:180,eye:3100};
function fixture(values={},hour=12,rows=[],mountain=site){
 const h={time};
 for(const [key,value] of Object.entries(values))h[key]=Array.isArray(value)?value:Array(24).fill(value);
 const before=JSON.stringify(h);
 const input=snowMaterial(h,time[hour],rows,mountain,date,hour,12600);
 assert.equal(JSON.stringify(h),before);
 assert.ok(Object.values(input).every(Number.isFinite));
 return input;
}
test('recent snow fades over time and ignores future snowfall',()=>{
 const snowfall=time.map((_,i)=>i===8?3:i===18?10:null);
 assert.equal(fixture({snowfall},7).fresh,0);
 assert.ok(fixture({snowfall},8).fresh>fixture({snowfall},14).fresh);
 assert.ok(fixture({snowfall},18).fresh>fixture({snowfall},8).fresh);
 assert.equal(fixture({snowfall:time.map((_,i)=>i?0:3)},12).fresh,0);
});
test('rock, partial, packed, fresh, frozen, wet and wind inputs have distinct render keys',()=>{
 const base={temperature_2m:-3,snow_depth:.75,wind_direction_10m:300,wind_speed_10m:8};
 const inputs=[{snow_depth:0},{snow_depth:.09},{},{snowfall:2},{temperature_2m:-16},{temperature_2m:5,rain:2},{wind_speed_10m:55}].map(s=>fixture({...base,...s}));
 assert.equal(new Set(inputs.map(snowSignature)).size,7);
 const [rock,mixed,packed,powder,cold,wet,wind]=inputs;
 assert.equal(rock.coverage,0);assert.ok(mixed.coverage>0&&mixed.coverage<packed.coverage);
 assert.ok(powder.fresh>.9);assert.equal(cold.snowTemp,-16);assert.equal(wet.soaking,1);assert.equal(wind.transport,1);
});
test('missing sensors supply no temperature, wet or wind evidence',()=>{
 const m=fixture({temperature_2m:null,wind_speed_10m:60,snow_depth:null});
 assert.equal(m.thermal,0);assert.equal(m.soaking,0);assert.equal(m.transport,0);assert.equal(m.layered,0);
 assert.equal(fixture({temperature_2m:0}).thermal,1);
});
test('forecast elevation profiles preserve inversions and reject single samples',()=>{
 const rows=[[-6,3600],[3,3100],[-1,2700]].map(([t,z])=>({z,h:{time,temperature_2m:time.map(()=>t)}}));
 const m=fixture({},12,rows);
 assert.equal(m.layered,1);assert.deepEqual([m.layerT0,m.layerT1,m.layerT2],[-1,3,-6]);
 assert.equal(fixture({},12,rows.slice(0,1)).layered,0);
});
test('solar light direction respects the selected hour and resort orientation',()=>{
 for(const mountain of [site,{lat:35.89,lon:51.41,bearing:0},{lat:36.021309,lon:51.465815,bearing:0}]){
  const at=h=>fixture({},h,[],mountain);
  assert.ok(at(22).lightY<0&&at(12).lightY>0);
  assert.ok(at(9).lightX*at(15).lightX<0);
 }
});
test('material source is embedded offline and confined to presentation',()=>{
 const src=read('snow-material');
 assert.ok(fs.readFileSync('index.html','utf8').includes(src));
 assert.doesNotMatch(src,/\bfetch\(|WebSocket|XMLHttpRequest|localStorage|indexedDB|geolocation/);
});
