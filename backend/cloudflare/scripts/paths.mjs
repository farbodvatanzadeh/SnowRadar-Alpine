import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {X509Certificate,createHash} from 'node:crypto';
export const backendRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export const repoRoot=path.resolve(backendRoot,'../..');
export const origin='https://localhost:4202',stageBuild='20261226.10';
export const runtimeRoot=path.resolve(process.env.SNOWRADAR_BACKEND_RUNTIME||path.join(repoRoot,'../SnowRadar-Cloudflare-Integrated-Runtime'));
const inside=(root,target)=>{const rel=path.relative(root,target);return rel===''||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel))};
export function externalPath(p,description){
 const abs=path.resolve(p);
 // Resolve existing ancestors to reject a symlink/junction into the repository.
 let ancestor=abs;while(!fs.existsSync(ancestor)){const parent=path.dirname(ancestor);if(parent===ancestor)break;ancestor=parent}
 const resolved=path.resolve(fs.realpathSync(ancestor),path.relative(ancestor,abs));
 if(inside(repoRoot,abs)||inside(fs.realpathSync(repoRoot),resolved))throw Error(description+' must be outside the repository');
 return resolved;
}
externalPath(runtimeRoot,'Runtime');
export const certPath=externalPath(process.env.SNOWRADAR_TLS_CERT||path.join(repoRoot,'../SnowRadar-Group/localhost.pem'),'TLS certificate');
export const keyPath=externalPath(process.env.SNOWRADAR_TLS_KEY||path.join(repoRoot,'../SnowRadar-Group/localhost.key'),'TLS private key');
export const marker=path.join(runtimeRoot,'.snowradar-local-runtime.json');
export function checkRuntime(){
 const m=JSON.parse(fs.readFileSync(marker,'utf8'));
 if(m.kind!=='snowradar-cloudflare-local-runtime-v1'||path.resolve(m.source)!==backendRoot)throw Error('Runtime ownership marker mismatch');
}
export const runtimeRequire=()=>{checkRuntime();return createRequire(pathToFileURL(path.join(runtimeRoot,'package.json')))};
export const certificatePin=()=>{const x=new X509Certificate(fs.readFileSync(certPath));if(Date.parse(x.validTo)<=Date.now())throw Error('Development certificate expired');return createHash('sha256').update(x.publicKey.export({format:'der',type:'spki'})).digest('base64')};