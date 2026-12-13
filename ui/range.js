// Shared material library for the native SVG icons and chart strokes.
(()=>{
 const sky=document.getElementById('appSky');
 const defs=document.createElementNS(document.querySelector('header svg').namespaceURI,'svg');
 defs.setAttribute('width','0');
 defs.setAttribute('height','0');
 defs.innerHTML=`<defs>
 <radialGradient id="ice-cap" cx=".29" cy=".15" r=".86">
 <stop stop-color="#fff"/><stop offset=".42" stop-color="#f2fcff"/><stop offset=".74" stop-color="#b3dcfa"/><stop offset=".94" stop-color="#6992c0"/><stop offset="1" stop-color="#beddff"/>
 </radialGradient>
 <radialGradient id="solar" cx=".33" cy=".22" r=".82">
 <stop stop-color="#fffef6"/><stop offset=".4" stop-color="#ffe681"/><stop offset=".8" stop-color="#ffb01d"/><stop offset="1" stop-color="#ed6c0b"/>
 </radialGradient>
 <linearGradient id="polar-line"><stop stop-color="#3296eb"/><stop offset="1" stop-color="#11b3a5"/></linearGradient>
 </defs>`;
 sky.append(defs);
 const terrain=document.createElement('div');
 terrain.className='relief';
 sky.append(terrain);
 // Only a transform changes. No scroll listeners, canvas redraws or sensor access.
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const stage=document.getElementById('tlStage');
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries)entry.target.classList.toggle('at-rest',!entry.isIntersecting);
 });
 observer.observe(stage);
 function pause(){sky.classList.toggle('at-rest',document.hidden||motion.matches)}
 document.addEventListener('visibilitychange',pause);
 motion.addEventListener('change',pause);
 pause();
})();
