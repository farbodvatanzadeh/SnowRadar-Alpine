import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {backendRoot,repoRoot,runtimeRoot,marker,checkRuntime,stageBuild,origin} from './paths.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const meta=JSON.parse(fs.readFileSync(path.join(repoRoot,'version.json'),'utf8'));
const base=fs.readFileSync(path.join(repoRoot,'index.html'));
if(meta.build!=='20261227.1'||sha(base)!==meta.htmlSha256)throw Error('Expected validated 20261227.1 root shell; refusing to stage another release.');
const html=base.toString('utf8');
if((html.match(/https:\/\/localhost:4199/g)||[]).length!==1||(html.match(/wss:\/\/localhost:4199\/group/g)||[]).length!==1)throw Error('Unexpected root gate');
// Never accept an unrelated existing directory.
if(fs.existsSync(runtimeRoot)){checkRuntime()}else{
 fs.mkdirSync(runtimeRoot);
 fs.writeFileSync(marker,JSON.stringify({kind:'snowradar-cloudflare-local-runtime-v1',source:backendRoot},null,2));
}
for(const dir of ['src','public','evidence'])fs.mkdirSync(path.join(runtimeRoot,dir),{recursive:true});
// Explicit allowlist. Do not copy any certificates, secrets, databases, logs
// or generated assets back into the repository.
for(const f of ['package.json','package-lock.json','wrangler.jsonc','src/worker.mjs','src/group-relay.mjs','src/site-bounds.mjs'])
 fs.copyFileSync(path.join(backendRoot,f),path.join(runtimeRoot,f));
for(const f of ['index.html','sw.js','version.json','update.html','manifest.webmanifest','apple-touch-icon.png','icon-192.png','icon-512.png'])
 fs.copyFileSync(path.join(repoRoot,f),path.join(runtimeRoot,'public',f));
fs.writeFileSync(path.join(runtimeRoot,'public/index.html'),html.replace('https://localhost:4199',origin).replace('wss://localhost:4199/group',origin.replace('https:','wss:')+'/group'));
execFileSync(process.execPath,[path.join(repoRoot,'prepare-release.mjs'),stageBuild],{cwd:path.join(runtimeRoot,'public'),stdio:'inherit'});
console.log('Integrated local runtime prepared outside repository: '+runtimeRoot);