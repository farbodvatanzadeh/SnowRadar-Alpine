import https from 'node:https';
import fs from 'node:fs';
const r=https.get('https://localhost:4202/version.json',{ca:fs.readFileSync(process.argv[2])},res=>{
 let b='';res.on('data',d=>b+=d);
 res.on('end',()=>{try{if(res.statusCode!==200||JSON.parse(b).build!=='20261226.10')process.exit(1)}catch{process.exit(1)}})
});
r.on('error',()=>process.exit(1));r.setTimeout(3000,()=>r.destroy());