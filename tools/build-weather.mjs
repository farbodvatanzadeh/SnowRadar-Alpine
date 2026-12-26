import fs from 'node:fs';
const read=p=>fs.readFileSync(p,'utf8').replaceAll('\r\n','\n');
let html=fs.readFileSync('index.html','utf8').replace(/<!-- snowradar-weather-engine:start -->[\s\S]*?<!-- snowradar-weather-engine:end -->/,'');
const icons=JSON.parse(read('ui/weather-icons.json'));
const parts={unknown:['unknown'],clear:['clear'],night:['night'],partly:['clear','cloud'],'partly-night':['night','cloud'],cloud:['cloud']};
for(const name of ['fog','wind','rain','mixed','snow','heavy','storm'])parts[name]=['cloud',name];
const vars=Object.entries(icons).map(([k,v])=>'--wx-'+k+':url('+v+')').join(';');
const rules=Object.entries(parts).map(([k,[a,b]])=>'.sr-weather-3d[data-kind="'+k+'"]{--art:var(--wx-'+a+');--effect:'+(b?'var(--wx-'+b+')':'none')+'}').join('\n');
const css=read('ui/weather-engine.css')+'\n:root{'+vars+'}\n'+rules;
function embed(name,source,anchor,comment){
 const first=comment+' WEATHER '+name+' BEGIN',last=comment+' WEATHER '+name+' END';
 const close=comment==='/*'?' */':'';
 const i=html.indexOf(first);
 if(i>=0)html=html.slice(0,i)+html.slice(html.indexOf(last,i)+last.length+close.length+1);
 if(!html.includes(anchor))throw Error(anchor);
 html=html.replace(anchor,()=>first+close+'\n'+source+'\n'+last+close+'\n'+anchor);
}
embed('CSS',css+'\n'+read('ui/dashboard.css'),'</style><!-- srv-style-end -->','/*');
const terrain=read('ui/terrain.js').replace("'/*TILES*/'",()=>read('ui/terrain.json').trim());
const atlas=read('ui/live-group.js')+'\n'+read('ui/toolkit.js')+'\n'+read('ui/resort-offline.js')+'\n'+read('ui/freezing-level.js')+'\n'+read('ui/wind-exposure.js')+'\n'+read('ui/sun-exposure.js')+'\n'+read('ui/location.js')+'\n'+read('ui/resort-map.js').replace("'/*DIZIN*/'",()=>JSON.stringify(JSON.parse(read('ui/dizin.json'))));
embed('JS',terrain+'\n'+atlas+'\n'+read('ui/snow-material.js')+'\n'+read('ui/alpine-renderer.js')+'\n'+read('ui/weather-engine.js')+'\n'+read('ui/dashboard.js'),'(()=>{const guide=document.getElementById(\'smart-skier\');','//');
fs.writeFileSync('index.html',html);
const cards=Object.keys(parts).map(k=>'<article><span class="sr-weather-3d" data-kind="'+k+'" '+(parts[k][1]&&parts[k][1]!=='cloud'?'data-wet':'')+'></span><p>'+k.replace('-',' ')+'</p></article>').join('');
fs.writeFileSync('weather-gallery.html','<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>SnowRadar weather gallery</title><style>'+css+'body{background:linear-gradient(125deg,#0b2138,#295477) fixed;color:#e5f3ff;font:16px system-ui;margin:5vw auto;width:90%;max-width:1040px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px}article{text-align:center;background:#b3dfff12;border:1px solid #fff2;border-radius:20px;padding:12px;text-transform:capitalize}.sr-weather-3d{width:112px;height:112px}p{margin:4px}</style><h1>SnowRadar · Weather gallery</h1><main>'+cards+'</main><p>Created by Farbod Vatanzadeh</p></html>');
