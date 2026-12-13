// Shared material library for the native SVG icons and chart strokes.
(()=>{
 const sky=document.getElementById('appSky');
 const defs=document.createElementNS(document.querySelector('header svg').namespaceURI,'svg');
 defs.setAttribute('width','0');
 defs.setAttribute('height','0');
 defs.innerHTML=`<defs>
 <radialGradient id="ice-cap" cx=".35" cy=".2" r=".83">
 <stop stop-color="#fff"/><stop offset=".42" stop-color="#f2fcff"/><stop offset=".74" stop-color="#b6d6ef"/><stop offset=".94" stop-color="#719ac4"/><stop offset="1" stop-color="#9fc8ee"/>
 </radialGradient>
 <radialGradient id="solar" cx=".33" cy=".22" r=".82">
 <stop stop-color="#fffddd"/><stop offset=".4" stop-color="#ffe681"/><stop offset=".8" stop-color="#ffb01d"/><stop offset="1" stop-color="#f57920"/>
 </radialGradient>
 <linearGradient id="polar-line"><stop stop-color="#299ad8"/><stop offset="1" stop-color="#11b39e"/></linearGradient>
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
