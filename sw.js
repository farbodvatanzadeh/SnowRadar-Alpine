/* SnowRadar application shell only. Weather requests and storage are out of scope. */
'use strict';
const BUILD='20261226.8',HTML_HASH='061450f82da6dd7b68d5de1e1c2904d60e443565eb96db0146f4b33991b4e086';
const BASE=new URL('./',self.location.href),INDEX=new URL('index.html',BASE).href;
const PREFIX='snowradar-shell-v1:'+encodeURIComponent(BASE.pathname)+':',CACHE=PREFIX+BUILD;
const ASSETS=['manifest.webmanifest','icon-192.png','icon-512.png','apple-touch-icon.png'];
async function digest(text){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))].map(v=>v.toString(16).padStart(2,'0')).join('')}
function isApp(text){return text.includes('<meta name="application-name" content="SnowRadar">')&&text.includes('<meta name="snowradar-build" content="')}
async function network(url,timeout=7000){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);try{const u=new URL(url);u.searchParams.set('__sr_check',String(Date.now()));return await fetch(u.href,{cache:'no-store',credentials:'same-origin',signal:controller.signal,redirect:'error'})}finally{clearTimeout(timer)}}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const metadataResponse=await network(new URL('version.json',BASE));if(!metadataResponse.ok)throw Error('Version unavailable');const meta=await metadataResponse.json();
 if(meta.build!==BUILD||meta.htmlSha256!==HTML_HASH)throw Error('Deployment is not consistent yet');
 const response=await network(INDEX);if(!response.ok)throw Error('HTML unavailable');const html=await response.clone().text();
 if(!isApp(html)||!html.includes('<meta name="snowradar-build" content="'+BUILD+'">')||await digest(html)!==HTML_HASH)throw Error('HTML integrity mismatch');
 // Fetch every asset before committing; a failed installation retains the old worker/cache.
 // Drain each response before opening another request. Chromium can defer a fourth
 // concurrent service-worker fetch while earlier response bodies are unread.
 const assets=[];for(const path of ASSETS){const url=new URL(path,BASE),r=await network(url);if(!r.ok)throw Error('Missing asset '+path);await r.clone().arrayBuffer();assets.push([url.href,r])}
 const cache=await caches.open(CACHE);await cache.put(INDEX,response);for(const [url,r] of assets)await cache.put(url,r);
 await cache.put(new URL('__shell_verified__',BASE).href,new Response(JSON.stringify({build:BUILD,hash:HTML_HASH}),{headers:{'Content-Type':'application/json'}}));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE),marker=await cache.match(new URL('__shell_verified__',BASE).href),shell=await cache.match(INDEX);
 if(!marker||!shell||await digest(await shell.text())!==HTML_HASH)throw Error('Shell not verified; old caches retained');
 const meta=await marker.json();if(meta.build!==BUILD||meta.hash!==HTML_HASH)throw Error('Invalid shell marker');
 await Promise.all((await caches.keys()).filter(key=>key.startsWith(PREFIX)&&key!==CACHE).map(key=>caches.delete(key)));
 await self.clients.claim();
 for(const client of await self.clients.matchAll({type:'window'}))client.postMessage({type:'SNOWRADAR_READY',build:BUILD});
})()));
async function navigation(request,event){
 const cache=await caches.open(CACHE);
 try{const response=await network(request.url,5000);const text=response.ok?await response.clone().text():'';
  if(!response.ok||!isApp(text))throw Error('Invalid navigation response');
  if(await digest(text)===HTML_HASH)await cache.put(INDEX,response.clone());
  else event.waitUntil(self.registration.update().catch(()=>{}));
  return response;
 }catch(error){const offline=await cache.match(INDEX);if(offline)return offline;return new Response('SnowRadar: offline shell unavailable. Reconnect and reopen.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}})}
}
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);if(request.method!=='GET'||url.origin!==BASE.origin)return;
 // Never intercept/copy/cache Open-Meteo requests or unrelated sites/apps.
 if(url.pathname===new URL('version.json',BASE).pathname){event.respondWith(network(url));return}
 if(request.mode==='navigate'&&(url.pathname===BASE.pathname||url.pathname===new URL('index.html',BASE).pathname)){event.respondWith(navigation(request,event));return}
 if(ASSETS.some(path=>url.pathname===new URL(path,BASE).pathname))event.respondWith((async()=>{const cache=await caches.open(CACHE);return await cache.match(url.origin+url.pathname)||network(url)})());
});
self.addEventListener('message',event=>{if(event.data?.type==='SNOWRADAR_VERSION')event.ports[0]?.postMessage({build:BUILD})});
