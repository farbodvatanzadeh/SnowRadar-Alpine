// Static alpine relief. Render once at a bounded resolution without an animation loop.
(()=>{
 const canvas=document.createElement('canvas');
 canvas.width=1080;
 canvas.height=420;
 const ctx=canvas.getContext('2d');
 document.getElementById('appSky').prepend(canvas);
 let seed=2648;
 function random(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/4294967296;
 }
 function trace(a,b,amplitude,points){
  if(b[0]-a[0]<2){points.push(a);return}
  const middle=[(a[0]+b[0])/2,(a[1]+b[1])/2+(random()-.5)*amplitude];
  trace(a,middle,amplitude*.62,points);
  trace(middle,b,amplitude*.62,points);
 }
 function range(peaks,lit,shade,roughness){
  const edge=[];
  for(let i=1;i<peaks.length;i++)trace(peaks[i-1],peaks[i],roughness,edge);
  edge.push(peaks.at(-1));
  const base=ctx.createLinearGradient(0,90,0,420);
  base.addColorStop(0,lit);
  base.addColorStop(1,shade);
  ctx.fillStyle=base;
  ctx.beginPath();
  ctx.moveTo(0,420);
  for(const [x,y] of edge)ctx.lineTo(x,y);
  ctx.lineTo(1080,420);ctx.fill();
  ctx.save();ctx.clip();
  for(let i=0;i<edge.length-12;i+=3){
   const [x,y]=edge[i], [end,height]=edge[i+12];
   const dark=height>y;
   const length=(420-y)*(.4+random()*.85);
   const drift=80*Math.sin(x/70)+random()*50;
   const side=[];
   trace([0,0],[length,drift],24,side);
   ctx.beginPath();ctx.moveTo(x,y);
   for(const [down,shift] of side)ctx.lineTo(x+shift,y+down);
   ctx.lineTo(end+drift+22,height+length);
   ctx.lineTo(end,height);
   ctx.fillStyle=dark?'rgba(15,53,92,'+(.15+random()*.28)+')':'rgba(242,252,255,'+(.04+random()*.2)+')';
   ctx.fill();
  }
  ctx.restore();
 }
 range([[0,201],[110,142],[205,202],[445,126],[514,180],[677,111],[899,190],[1080,122]],'#bedbef','#679cb8',42);
 range([[0,278],[89,218],[125,221],[250,77],[278,110],[308,102],[395,203],[480,241],[516,223],[700,310],[1080,210]],'#f6ffff','#416789',36);
 range([[0,274],[122,311],[220,333],[360,291],[442,250],[510,278],[637,204],[1080,363]],'#80a8c2','#163754',18);
 const shadow=ctx.createLinearGradient(0,315,0,420);
 shadow.addColorStop(0,'#1d4564');shadow.addColorStop(1,'#0b263e');
 ctx.fillStyle=shadow;ctx.beginPath();ctx.moveTo(0,420);
 for(let x=0;x<=1080;x+=2){
  const y=347+33*Math.sin(x/100)-18*Math.cos(x/245);
  ctx.lineTo(x,y-random()*17);
 }
 ctx.lineTo(1080,420);ctx.fill();
})();
