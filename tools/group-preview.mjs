// Run from the private review folder, with ws, localhost.pem and localhost.key there.
import {createSecureServer} from 'node:http2';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {relay} from './group-relay.mjs';
const {WebSocketServer}=createRequire(resolve('local.cjs'))('ws');
const port=4199,host='localhost:'+port;
const app=relay();
const files=new Map(['index.html','manifest.webmanifest','sw.js','update.html','version.json','apple-touch-icon.png','icon-192.png','icon-512.png'].map(f=>['/'+f,f]));
const types={html:'text/html; charset=utf-8',js:'application/javascript',png:'image/png',json:'application/json',webmanifest:'application/manifest+json'};
const server=createSecureServer({allowHTTP1:true,key:readFileSync('localhost.key'),cert:readFileSync('localhost.pem')},(req,res)=>{
 const path=req.url.split('?')[0],f=files.get(path==='/'?'/index.html':path);
 if(!f||(req.headers[':authority']||req.headers.host)!==host||req.method!=='GET'){res.writeHead(404);res.end();return}
 const bytes=readFileSync(new URL('../'+f,import.meta.url));
 res.writeHead(200,{'Content-Length':bytes.length,'Content-Type':types[f.split('.').pop()],'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"frame-ancestors 'none'"});
 res.end(bytes);
});
const ws=new WebSocketServer({noServer:true,maxPayload:1024,perMessageDeflate:false});
let allowance=60;
setInterval(()=>{allowance=Math.min(60,allowance+1);app.sweep()},1000).unref();
server.on('upgrade',(req,socket,head)=>{
 if(req.headers.host!==host||req.headers.origin!=='https://'+host||req.url!=='/group'||!allowance||ws.clients.size>=32)return socket.destroy();
 allowance--;
 ws.handleUpgrade(req,socket,head,s=>{
  const c={send(data){if(s.readyState===1&&s.bufferedAmount<16384)s.send(JSON.stringify(data));else s.terminate()},close:()=>s.close()};
  s.on('error',()=>s.terminate());
  s.on('close',()=>app.disconnect(c));
  s.on('message',(data,binary)=>{
   if(binary)return s.terminate();
   try{app.message(c,JSON.parse(data.toString()))}catch{s.terminate()}
  });
  app.connect(c);
 });
});
server.listen(port,'127.0.0.1',()=>console.log('SnowRadar local HTTPS preview https://'+host+'/'));
