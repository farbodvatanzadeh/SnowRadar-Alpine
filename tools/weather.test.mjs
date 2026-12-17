import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
const read=p=>fs.readFileSync(p,'utf8').replaceAll('\r\n','\n');
const src=read('ui/weather-engine.js')+read('ui/alpine-renderer.js'),html=read('index.html');
test('offline shell contains current artwork, shader and presentation sources',()=>{
 for(const file of ['ui/alpine-renderer.js','ui/weather-engine.js','ui/weather-engine.css','ui/approved.js','ui/ski.js'])assert.ok(html.includes(read(file).trim().replace("'/*SKI_TABS*/'",JSON.stringify(read('ui/ski-tabs.html').trim()))),file);
 assert.doesNotMatch(src,/\bfetch\(|XMLHttpRequest|https?:\/\//);
 assert.equal(src.match(/getContext\('webgl2'/g).length,1);
 for(const uri of Object.values(JSON.parse(read('ui/weather-icons.json')))){
  assert.ok(html.includes(uri));assert.ok(read('weather-gallery.html').includes(uri));
 }
});
test('all supported codes select gallery art',()=>{
 const kind=vm.runInNewContext(src.slice(src.indexOf('function iconKind'),src.indexOf('const observed'))+';iconKind');
 for(const [name,codes] of Object.entries({unknown:[null,undefined,NaN],clear:[0],partly:[1,2],cloud:[3],fog:[45,48],rain:[51,53,55,56,57,61,63,65,66,67,80,81,82],snow:[71,73,77,85],heavy:[75,86],storm:[95,96,99]})){
  for(const code of codes)assert.equal(kind(code),name);
  assert.ok(read('weather-gallery.html').includes('data-kind="'+name+'"'));
 }
 assert.equal(kind(0,true),'night');assert.equal(kind(2,true),'partly-night');
});
test('production scripts and update lifecycle are unchanged outside the UI bundle',()=>{
 const base=execFileSync('git',['show','6b4fb32:index.html'],{encoding:'utf8'});
 const scripts=s=>[...s.matchAll(/<script\b[^>]*>[\s\S]*?<\/script>/g)].map(m=>m[0]).filter(v=>!v.includes('id="snowradar-visibility-layout"'));
 assert.deepEqual(scripts(html),scripts(base));
 const worker=s=>s.replace(/const BUILD=.*?;/,'');
 assert.equal(worker(read('sw.js')),worker(execFileSync('git',['show','6b4fb32:sw.js'],{encoding:'utf8'})));
});
