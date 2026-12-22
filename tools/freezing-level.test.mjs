import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src=fs.readFileSync('ui/freezing-level.js','utf8');
const {freezingProfile,freezingSamples,freezingWeather}=new Function(src+';return {freezingProfile,freezingSamples,freezingWeather}')();
const profile=(...temps)=>freezingProfile(temps.map((t,i)=>({z:2500+500*i,t})));

test('Linear interpolation, irregular elevations, custom levels and reversed gradients',()=>{
 assert.deepEqual(profile(1,-3).bands,[[2625,2625]]);
 assert.deepEqual(profile(-1,3).bands,[[2625,2625]]);
 assert.deepEqual(freezingProfile([{z:3580,t:-2},{z:3100,t:4}]).bands,[[3420,3420]]);
 assert.deepEqual(profile(1,-1,1,-1).bands,[[2750,2750],[3250,3250],[3750,3750]]);
 assert.deepEqual(profile(-4,4,-4).bands,[[2750,2750],[3250,3250]]);
});
test('Exact zeros, tangencies and consecutive zero intervals do not double-count',()=>{
 assert.deepEqual(profile(0,3).bands,[[2500,2500]]);
 assert.deepEqual(profile(1,0,1).bands,[[3000,3000]]);
 assert.deepEqual(profile(-1,0,1).bands,[[3000,3000]]);
 assert.deepEqual(profile(-1,0,0,-2).bands,[[3000,3500]]);
 assert.deepEqual(profile(0,0,0).bands,[[2500,3500]]);
});
test('All above or below freezing, including nonmonotonic profiles, yield no extrapolation',()=>{
 for(const p of [profile(2,4,1),profile(-3,-7,-2)])assert.deepEqual(p.bands,[]);
});
test('Reject missing, nonfinite and duplicate inputs, interpolate across an absent middle only with valid bounds',()=>{
 assert.equal(profile(null,undefined,NaN),null);
 assert.equal(profile('2',null,0),null);
 assert.equal(profile(Infinity,1),null);
 assert.equal(freezingProfile([{z:2700,t:2},{z:2700,t:-3}]),null);
 assert.deepEqual(profile(1,null,-1).bands,[[3000,3000]]);
});
test('Use exact same valid hour, without nearest-hour or day substitution',()=>{
 const rows=[{z:3000,h:{time:['2026-12-22T11:00'],temperature_2m:[4]}},{z:3400,h:{time:['2026-12-23T11:00'],temperature_2m:[-2]}}];
 assert.equal(freezingProfile(freezingSamples(rows,'2026-12-22T11:00')),null);
 assert.doesNotMatch(src,/fetch\(|XMLHttpRequest|sendBeacon|localStorage/);
});
test('Snow advice requires more than temperature',()=>{
 const h={time:['2026-12-22T11:00','2026-12-22T12:00'],temperature_2m:[2,-2]};
 const note=()=>freezingWeather([{h}],h.time[1]);
 assert.equal(note(),'');
 h.snow_depth=[1,1];assert.equal(note(),'');
 h.rain=[2,0];assert.match(note(),/انجماد/);
 h.temperature_2m[1]=3;assert.equal(note(),'');
 h.cloud_cover=[20,20];assert.match(note(),/نرم/);
});