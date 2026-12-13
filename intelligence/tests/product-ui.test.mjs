import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';

const read=file=>fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8');
const html=read('index.html');
const release=JSON.parse(read('version.json'));

test('2.0 offline shell embeds current UI sources and no network loader',()=>{
 for(const file of ['ui/alpine.css','ui/alpine.js','ui/range.js']){
  const source=read(file).replaceAll('\r\n','\n');
  assert.ok(html.includes(source),file+' must be rebuilt');
  assert.doesNotMatch(source,/\bfetch\(|XMLHttpRequest|https?:\/\/|@import/);
 }
 assert.match(html,/Created by Farbod Vatanzadeh/);
 assert.match(html,/© 2026 Farbod Vatanzadeh\. All rights reserved\./);
});

test('release metadata agrees with the exact packaged bytes and recovery link',()=>{
 const digest=createHash('sha256').update(html).digest('hex');
 assert.equal(release.htmlSha256,digest);
 assert.ok(html.includes('v'+release.version+' · '+release.build));
 assert.ok(read('sw.js').includes("BUILD='"+release.build+"',HTML_HASH='"+digest+"'"));
 assert.ok(read('update.html').includes('index.html?sr_build='+release.build));
});

test('weather presentation includes accessible control labels and limited motion',()=>{
 assert.match(read('ui/alpine.js'),/aria-controls/);
 assert.match(read('ui/alpine.js'),/aria-expanded/);
 assert.match(read('ui/alpine.css'),/prefers-reduced-motion:reduce/);
 assert.doesNotMatch(read('ui/range.js'),/requestAnimationFrame|setInterval/);
});
