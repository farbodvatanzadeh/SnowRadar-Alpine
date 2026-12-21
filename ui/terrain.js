// Decode only the selected site. The original procedural pass handles missing
// tiles, custom coordinates, older browsers and decoding failures.
const terrainTiles='/*TILES*/';
async function decodeTerrain(tile){
 const {width}=terrainTiles,{height}=tile;
 const compressed=Uint8Array.from(atob(tile.bytes),c=>c.charCodeAt(0));
 const input=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate'));
 const bytes=new Uint8Array(await new Response(input).arrayBuffer());
 const samples=new Int16Array(width*height),rgba=new Uint8Array(samples.length*4);
 let k=0;
 for(let j=0;j<samples.length;j++){
  const left=j%width!==0,above=j>=width;
  const pred=left&&above?samples[j-1]+samples[j-width]-samples[j-width-1]:left?samples[j-1]:above?samples[j-width]:0;
  let v=0,shift=0,b;
  do{
   if(k>=bytes.length||shift>14)throw Error('Invalid terrain');
   b=bytes[k++];v|=(b&127)<<shift;shift+=7;
  }while(b&128);
  const meters=2*(pred+((v>>>1)^-(v&1)));
  if(meters<1000||meters>5200)throw Error('Terrain outside regional bounds');
  samples[j]=meters/2;
  const h=((meters-tile.eye)*1.32/1800+2)*64;
  rgba[4*j]=Math.floor(h);rgba[4*j+1]=Math.round(255*(h-Math.floor(h)));
 }
 if(k!==bytes.length)throw Error('Unexpected terrain length');
 return {...tile,width,height,rgba};
}
