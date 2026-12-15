// Shared SVG artwork from the approved standalone prototype. Keep the existing
// code-to-condition mapping and accessible names for every production renderer.
(()=>{
const sky=document.getElementById('appSky');
const svg=document.createElementNS(document.querySelector('header svg').namespaceURI,'svg');
svg.setAttribute('width','0');svg.setAttribute('height','0');svg.setAttribute('aria-hidden','true');
svg.innerHTML='<defs id="art"></defs>';
sky.append(svg);
const list=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const gradient=(id,colors)=>'<radialGradient id="'+id+'" cx=".29" cy=".18" r=".88">'+colors.split(' ').map((color,i)=>'<stop offset="'+[0,.32,.61,.86,1][i]+'" stop-color="#'+color+'"/>').join('')+'</radialGradient>';
const ball=(x,y,r,id)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="url(#'+id+')"/>';
const rays=list(12,i=>'<rect x="57" y="3" width="6" height="13" rx="3" transform="rotate('+i*30+' 60 60)" fill="url(#gold)"/>');
const sunshine=rays+ball(60,60,37,'gold')+'<path d="M33 53Q38 28 67 30" stroke="#fff9ce" stroke-width="4" opacity=".8" fill="none" stroke-linecap="round"/>';
const moon='<path d="M71 12A48 48 0 1 0 108 78A47 47 0 0 1 71 12" fill="url(#luna)"/><path d="M83 29l4 10 10 4-10 4-4 11-4-11-11-4 11-4Z" fill="#fff1bc"/>';
const cloud='<g>'+ball(81,67,22,'shadow')+ball(48,57,31,'ice')+ball(75,58,23,'ice')+'<rect x="11" y="54" width="99" height="39" rx="19.5" fill="url(#bed)"/>'+ball(30,71,22,'ice')+ball(86,68,25,'ice')+ball(58,57,34,'ice')+'<path d="M15 81Q24 96 53 89Q83 98 104 82Q99 94 87 94H31Q21 94 15 81" fill="#aaccec" opacity=".58"/><path d="M34 47Q42 26 62 28" stroke="white" opacity=".77" stroke-width="4" fill="none" stroke-linecap="round"/></g>';
const back=(shape,front)=>'<g transform="translate(40 0) scale(.66)">'+shape+'</g><g transform="translate(0 26) scale(.86)">'+front+'</g>';
const flakes=list(3,i=>'<g transform="translate('+(29+i*31)+' '+(94+(i%2)*9)+')" stroke="#56cdfb" stroke-width="4.3" stroke-linecap="round"><path d="M0 -9V9M-8 -4.5 8 4.5M-8 4.5 8 -4.5"/></g>');
const front='<g transform="translate(0 -14)">'+cloud+'</g>';
const icons={clear:sunshine,night:moon,part:back(sunshine,cloud),moon:back(moon,cloud),cloud,snow:front+flakes,fog:front+'<path d="M20 88h61M44 101h57" stroke="#bce3f8" stroke-width="7" stroke-linecap="round"/>',rain:front+'<path d="m31 87-6 14m36-14-6 20m36-20-6 14" stroke="#34bdf6" stroke-width="7" stroke-linecap="round"/>'};

icons.unknown='<path d="M60 11A49 49 0 1 1 59.9 11M44 60H76" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>';
icons.storm=front+'<path d="M57 71 42 98H59L54 118 80 86H63L70 71Z" fill="#ffbe47"/>';
$('art').innerHTML=gradient('gold','fffad8 ffe17b ffb42c ff8a12 ffbb3d')+gradient('ice','ffffff f4fbff d7e9fc 90b6dd c8e3f9')+gradient('bed','eef7ff dcecff bcd8ef 9abcd9 aed4f3')+gradient('shadow','accae6 a4c3df 98b6cc 658bb8 b5dcf2')+gradient('luna','ffffff d6efff 9cc4f7 6889cf e1f4ff')+'<linearGradient id="tint" x2="0" y2="1"><stop stop-color="#64c8fd" stop-opacity=".35"/><stop offset="1" stop-color="#49bfff" stop-opacity="0"/></linearGradient>'+Object.entries(icons).map(([k,v])=>'<symbol id="w-'+k+'" viewBox="0 0 120 120">'+v+'</symbol>').join('');

wxIcon=function(code,night=false){
 const kind=skyType(code),key=kind==='clear'&&night?'night':kind==='partly'?(night?'moon':'part'):kind;
 const el=document.createElement('span');
 el.className='wx '+kind;
 el.setAttribute('role','img');
 el.setAttribute('aria-label',weather(code)[1]);
 el.innerHTML='<svg viewBox="0 0 120 120" aria-hidden="true"><use href="#w-'+key+'"/></svg>';
 return el;
};
const terrain=document.createElement('div');
terrain.className='relief';
const distant=terrain.cloneNode();
distant.classList.add('far');
sky.append(distant,terrain);
for(const name of ['mist','tone','shade']){
 const layer=document.createElement('div');
 layer.className='sky-'+name;
 sky.append(layer);
}
const motion=matchMedia('(prefers-reduced-motion: reduce)');
// Crossfade two static gradients. Animating inherited sky colors would
// invalidate every snow particle and SVG descendant on every frame.
const outgoing=document.createElement('div');
outgoing.className='sky-outgoing';
sky.prepend(outgoing);
let gradientBefore='',fade;
function transitionSky(){
 const background=getComputedStyle(sky).backgroundImage;
 if(background===gradientBefore)return;
 fade?.cancel();
 if(gradientBefore&&!document.hidden&&!motion.matches&&outgoing.animate){
  outgoing.style.backgroundImage=gradientBefore;
  fade=outgoing.animate([{opacity:1},{opacity:0}],{duration:850,easing:'ease-out'});
 }
 gradientBefore=background;
}
new MutationObserver(transitionSky).observe(document.body,{attributes:true,attributeFilter:['data-app-phase','data-app-sky']});
transitionSky();
function pause(){
 if(document.hidden||motion.matches)fade?.cancel();
 sky.classList.toggle('at-rest',document.hidden||motion.matches)}
document.addEventListener('visibilitychange',pause);
motion.addEventListener('change',pause);
pause();
})();
