import http from 'node:http';import fs from 'node:fs';import path from 'node:path';
const root=process.cwd(),port=Number(process.env.PORT||4173);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'};
http.createServer((req,res)=>{let url;try{url=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch{res.writeHead(400).end();return}
const file=path.resolve(root,'.'+(url==='/'?'/index.html':url));
if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
fs.readFile(file,(err,b)=>{if(err){res.writeHead(404).end();return}res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});res.end(b)})}).listen(port,'127.0.0.1',()=>console.log('SnowRadar preview http://127.0.0.1:'+port));

