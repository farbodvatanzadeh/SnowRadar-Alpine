import {spawn} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {checkRuntime,runtimeRoot,certPath,keyPath,backendRoot} from './paths.mjs';
import {createHash} from 'node:crypto';
checkRuntime();
if(!fs.existsSync(keyPath)||!fs.existsSync(certPath))throw Error('Local TLS certificate/key required; no network fallback.');
const cli=path.join(runtimeRoot,'node_modules/wrangler/bin/wrangler.js');
if(!fs.existsSync(cli))throw Error('Run npm ci in the external runtime first.');
for(const file of ['package.json','package-lock.json','wrangler.jsonc','src/worker.mjs','src/group-relay.mjs','src/site-bounds.mjs']){
 if(!fs.readFileSync(path.join(runtimeRoot,file)).equals(fs.readFileSync(path.join(backendRoot,file))))throw Error('Run prepare-local.mjs to refresh '+file);
}
const meta=JSON.parse(fs.readFileSync(path.join(runtimeRoot,'public/version.json'),'utf8'));
const html=fs.readFileSync(path.join(runtimeRoot,'public/index.html'));
if(meta.build!=='20261226.10'||createHash('sha256').update(html).digest('hex')!==meta.htmlSha256)throw Error('Unverified integrated shell');
const env={...process.env,PATH:path.dirname(process.execPath)+path.delimiter+process.env.PATH,WRANGLER_SEND_METRICS:'false',CI:'true',WRANGLER_LOG:'warn'};
for(const k of Object.keys(env))if(/^(CLOUDFLARE|CF)_(API|ACCOUNT|TOKEN|EMAIL)/i.test(k))delete env[k];
const child=spawn(process.execPath,[cli,'dev','--local','--ip','127.0.0.1','--port','4202','--local-protocol','https','--https-key-path',keyPath,'--https-cert-path',certPath,'--persist-to',path.join(runtimeRoot,'.wrangler/local-state'),'--log-level','warn'],{cwd:runtimeRoot,env,stdio:'inherit',windowsHide:true});
child.on('exit',code=>process.exitCode=code??1);
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>child.kill(signal));