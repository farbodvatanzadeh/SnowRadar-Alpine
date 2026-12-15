import fs from 'node:fs';
const file=new URL('../index.html',import.meta.url),read=n=>fs.readFileSync(new URL(n,import.meta.url),'utf8');let html=fs.readFileSync(file,'utf8');
for(const name of ['style','section','script'])html=html.replace(new RegExp('<!-- srv-'+name+'-start -->[\\s\\S]*?<!-- srv-'+name+'-end -->','g'),'');
const wrap=(name,text)=>'<!-- srv-'+name+'-start -->'+text+'<!-- srv-'+name+'-end -->';
// Inline the two pre-rendered textures for atomic, offline shell updates.
const textures=['ridge','vapor'].map(name=>'#appSky '+(name==='ridge'?'.relief':'.sky-cloud')+'{background-image:url(data:image/webp;base64,'+fs.readFileSync(new URL('../ui/'+name+'.webp',import.meta.url)).toString('base64')+')}').join('\n');
html=html.replace('</head>',wrap('style','<style>'+read('visibility.css')+'\n'+read('smart-skier.css')+'\n'+read('numeric-display.css')+'\n'+textures+'\n'+read('../ui/alpine.css')+'\n'+read('../ui/approved.css')+'\n'+read('../ui/ski.css')+'</style>')+'</head>');
const anchor='<!-- sri-section-start -->';if(!html.includes(anchor))throw Error('Footer anchor missing');html=html.replace(anchor,wrap('section',read('smart-skier.html')+read('visibility-card.html'))+anchor);
html=html.replace('SnowRadar Intelligence 1.0</span>','SnowRadar Intelligence 1.1</span>');
const report=JSON.stringify(JSON.parse(read('operational-reports.json'))).replaceAll('<','\\u003c');
const source=read('visibility-core.js')+'\nglobalThis.SnowRadarOperationalReports='+report+';\n'+read('visibility-ui.js');
// Compile the original snow-quality expression for read-only comparisons of other days.
const quality=html.match(/let snowHours=ii\.filter[^{\n]+?;add\('کیفیت احتمالی برف تازه',([^;]+?)\);/);
if(!quality)throw Error('Production snow quality expression unavailable');
const setup=quality[0].slice(0,quality[0].indexOf(";add("));
const windowRule=html.match(/if\(a\.some\(i=>(at\(i,'weather_code'\)[^;]+?)\)\)continue;/);
if(!windowRule)throw Error('Production skiing-window exclusion unavailable');
// Reuse the production table's hour groups when formatting its unrounded readings.
const periodSets=html.match(/tlData=data;tlDay=day;const h=data\?\.hourly,ii=dataDays\(data\)\[day\]\|\|\[\];const sets=(\[[^;]+\]);/);
if(!periodSets)throw Error('Production period groups unavailable');
const numeric=read('numeric-display.js').replace('/* production period groups */',()=>periodSets[1]);
const dailyPresentation='(()=>{'+read('daily-weather.mjs').replace(/^export /gm,'')+'\n'+read('forecast-mode-ui.js')+'\n})();';
const smart=`(()=>{const guide=document.getElementById('smart-skier');document.getElementById('overview').after(guide);guide.classList.add('panel');guide.hidden=false;
function excludedFromWindow(h,i){const at=(i,k)=>h?.[k]?.[i];return ${windowRule[1]}}
function productionQuality(data,day){const h=data?.hourly,ii=dataDays(data)[day]||[],s=summary(data,day),at=(i,k)=>h?.[k]?.[i];${setup};return ${quality[1]}}
${read('smart-skier.js')}
})();`;
html=html.replace('<script id="snowradar-updater">',wrap('script','<script type="application/x-snowradar" id="snowradar-visibility-ui">'+source+'</script><script type="application/x-snowradar" id="snowradar-visibility-layout">'+read('visibility-layout.js')+'\n'+read('../ui/range.js')+'\n'+smart+'\n'+numeric+'\n'+dailyPresentation+'\n'+read('../ui/alpine.js')+'\n'+read('../ui/approved.js')+'\n'+read('../ui/ski.js').replace("'/*SKI_TABS*/'",JSON.stringify(read('../ui/ski-tabs.html').trim()))+'</script>')+'<script id="snowradar-updater">');fs.writeFileSync(file,html);console.log('Integrated read-only Visibility 1.1 overlay. Run prepare-release with a NEW build.');
