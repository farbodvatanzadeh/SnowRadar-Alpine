import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {relay} from '../src/group-relay.mjs';
import vm from 'node:vm';
import {repoRoot,backendRoot,runtimeRoot,origin,stageBuild,checkRuntime} from '../scripts/paths.mjs';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const read=(root,p)=>fs.readFileSync(path.join(root,p),'utf8').replaceAll('\r\n','\n');
test('root and external runtime agree; backend configuration fails closed; only source can enter Git',()=>{
 checkRuntime();
 const meta=JSON.parse(read(repoRoot,'version.json'));
 assert.equal(meta.build,'20261226.8');
 assert.equal(sha(fs.readFileSync(path.join(repoRoot,'index.html'))),meta.htmlSha256);
 for(const p of ['package.json','package-lock.json','wrangler.jsonc','src/worker.mjs','src/group-relay.mjs','src/site-bounds.mjs'])
  assert.deepEqual(fs.readFileSync(path.join(runtimeRoot,p)),fs.readFileSync(path.join(backendRoot,p)),p);
 const worker=read(backendRoot,'src/worker.mjs');
 assert.doesNotMatch(worker,/storage\.(put|sql|deleteAll)|serializeAttachment|console\.(log|debug|info)/);
 assert.ok(worker.includes("const ORIGIN='"+origin+"'"));
 const cfg=JSON.parse(read(backendRoot,'wrangler.jsonc'));
 assert.equal(cfg.workers_dev,false);assert.equal(cfg.preview_urls,false);assert.equal(cfg.observability.enabled,false);
 assert.equal(cfg.assets.run_worker_first,true);assert.ok(!cfg.routes&&!cfg.route&&!cfg.account_id);
 const runner=read(backendRoot,'scripts/local-dev.mjs');
 assert.ok(runner.includes("'dev','--local','--ip','127.0.0.1'"));assert.doesNotMatch(runner,/'--remote'|'deploy'|'login'/);
 const pages=read(repoRoot,'.github/workflows/pages.yml');
 assert.match(pages,/cp index\.html sw\.js version\.json update\.html manifest\.webmanifest icon-192\.png icon-512\.png apple-touch-icon\.png \.nojekyll site\//);
 assert.doesNotMatch(pages,/cp -r \./);
 const listed=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','--','backend/cloudflare'],{cwd:repoRoot,encoding:'utf8'}).trim().split(/\r?\n/);
 assert.ok(listed.includes('backend/cloudflare/package-lock.json'));
 for(const f of listed)assert.doesNotMatch(f,/(^|\/)(node_modules|\.wrangler|\.local|\.tools|public|evidence|\.preview-browser-profile)(\/|$)|\.(pem|key|crt|cer|pfx|p12|log|sqlite[^/]*|db|zip|tgz|jpg|webp|png)$|\/\.env(?:\.|$)|\/\.dev\.vars(?:\.|$)/i,f);
 for(const f of ['node_modules/x.js','.wrangler/state.sqlite','public/index.html','evidence/result.log','localhost.key','private.pem','.env.local','.dev.vars.local']){
  const gitPath='backend/cloudflare/'+f;
  assert.equal(execFileSync('git',['check-ignore','--no-index',gitPath],{cwd:repoRoot,encoding:'utf8'}).trim(),gitPath);
 }
});
test('integrated shell only changes loopback port and release identifiers; production disabled',()=>{
 const html=read(runtimeRoot,'public/index.html'),base=read(repoRoot,'index.html'),meta=JSON.parse(read(runtimeRoot,'public/version.json'));
 assert.equal(meta.build,stageBuild);assert.equal(sha(fs.readFileSync(path.join(runtimeRoot,'public/index.html'))),meta.htmlSha256);
 assert.ok(read(runtimeRoot,'public/sw.js').includes(meta.htmlSha256));assert.ok(read(runtimeRoot,'public/update.html').includes('sr_build='+meta.build));
 assert.equal(html.replaceAll(stageBuild,'20261226.8').replaceAll('localhost:4202','localhost:4199'),base);
 const fnText=read(repoRoot,'ui/live-group.js').replaceAll('localhost:4199','localhost:4202');
 for(const [where,framed] of [['https://farbodvatanzadeh.github.io',false],['http://localhost:4202',false],['https://127.0.0.1:4202',false],['https://localhost:4201',false],['null',false],[origin,true]]){
  const window={};window.top=framed?{}:window;const fn=vm.runInNewContext(fnText+'\nmountainGroup',{location:{origin:where},window});
  assert.equal(fn(),null);
 }
});
test('adapter preserves validated protocol except bundled minimal resort bounds and deadline helper',()=>{
 const old=read(repoRoot,'tools/group-relay.mjs'),adapt=read(backendRoot,'src/group-relay.mjs');
 const strip=s=>s.replace(/import \{readFileSync\} from 'node:fs';\nconst sites=.*?;/,"import sites from './site-bounds.mjs';").replace(/ \/\/ Adapter-only deadline enumeration;[\s\S]*?return \{connect,message,disconnect,sweep,nextDeadline,counts:/,' return {connect,message,disconnect,sweep,counts:');
 assert.equal(strip(adapt),strip(old));
 const bounds=JSON.parse(read(backendRoot,'src/site-bounds.mjs').replace(/^export default /,'').replace(/;\s*$/,''));
 const tiles=JSON.parse(read(repoRoot,'ui/terrain.json')).data;
 assert.deepEqual(bounds,tiles.map(({id,lat,lon,bearing,range,extra})=>({id,lat,lon,bearing,range,extra})));
});
test('precise deadlines: unauth, lease, disconnect, invitation and room; no stale data',()=>{
 let now=1800000000000;const r=relay(()=>now);
 const make=()=>{const c={events:[],send(d){this.events.push(structuredClone(d))},close(){this.closed=true},op(op,args={}){r.message(this,{op,...args})}};r.connect(c);return c};
 const a=make();assert.equal(r.nextDeadline(),now+30001);
 a.op('create',{title:'Test',alias:'Owner',site:'dizin'});assert.equal(r.nextDeadline(),now+8*3600000);
 a.op('invite');const token=a.events.at(-1).token;assert.equal(r.nextDeadline(),now+900000);
 const b=make();b.op('join',{token,alias:'Member'});assert.equal(r.nextDeadline(),now+8*3600000);
 b.op('share',{consent:true});assert.equal(r.nextDeadline(),now+60000);
 b.op('fix',{lat:36.03,lon:51.42,r:12,altitude:null,stamp:now});
 now+=60000;r.sweep();assert.equal(a.events.at(-1).members[1].fix,null);assert.equal(a.events.at(-1).members[1].share,false);
 r.disconnect(b);assert.equal(r.nextDeadline(),now+120000);now+=120000;r.sweep();assert.equal(a.events.at(-1).members.length,1);
 a.op('end');assert.equal(r.nextDeadline(),Infinity);assert.deepEqual(r.counts(),[0,0,0]);
});