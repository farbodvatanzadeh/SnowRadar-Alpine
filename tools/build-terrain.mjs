import fs from 'node:fs';
import {gunzipSync,deflateSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import path from 'node:path';
// Run with the directory holding the two original Skadi tiles. See TERRAIN.md.
const tiles=[35,36].map((n,i)=>{
 const bytes=fs.readFileSync(path.join(process.argv[2],'N'+n+'E051.hgt.gz'));
 if(createHash('sha256').update(bytes).digest('hex')!==[
 '2c6af16ab787dcb3f6b57bd7679c135e7f0051cc4ac31ce479c2577507607fb8',
 'ad976bae25db498e0424fb8b1c51a0f65631cbbe3d413b6192fa5469bde38e3e'][i])throw Error('Tile digest mismatch');
 return gunzipSync(bytes);
});
function elevation(lat,lon){
 const n=Math.floor(lat),tile=tiles[n-35];
 const x=(lon-51)*3600,y=(n+1-lat)*3600;
 const col=Math.floor(x),row=Math.floor(y);
 const at=(i,j)=>{
  const v=tile.readInt16BE(2*((row+j)*3601+col+i));
  if(v<0||v>5700)throw Error('Invalid terrain sample');
  return v;
 };
 const edge=j=>at(0,j)*(1-x+col)+at(1,j)*(x-col);
 return edge(0)*(1-y+row)+edge(1)*(y-row);
}
const sites=[['tochal',35.89,51.41],['dizin',36.03,51.42],['darbandsar',36.021309,51.465815]];
// Distances in metres along a local tangent plane. Bearings clockwise from north.
const width=480,spacing=45;
const data=sites.map(([id,lat,lon],i)=>{
 const bearing=[0,180,0][i],range=[5400,2700,2070][i],eye=[3100,3120,3010][i];
 const extra=i===1?80:0,height=240+extra;
 const dir=bearing===0?1:-1;
 const grid=new Int16Array(width*height),packed=[];
 let min=Infinity,max=0;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const east=(x+.5-width/2)*spacing*dir,north=((y+.5-extra)*spacing-range)*dir;
  const h=elevation(lat+north/110960,lon+east/(111320*Math.cos(lat*Math.PI/180)));
  min=Math.min(min,h);max=Math.max(max,h);
  const j=y*width+x;
  grid[j]=Math.round(h/2);
  const pred=x&&y?grid[j-1]+grid[j-width]-grid[j-width-1]:x?grid[j-1]:y?grid[j-width]:0;
  let d=grid[j]-pred;
  d=d<0?-2*d-1:2*d;
  while(d>=128){packed.push((d&127)|128);d>>=7}
  packed.push(d);
 }
 console.log(id,Math.round(min),Math.round(max),Math.round(elevation(lat,lon)));
 return {id,lat,lon,bearing,range,eye,height,extra,bytes:deflateSync(Buffer.from(packed),{level:9}).toString('base64')};
});
fs.writeFileSync('ui/terrain.json',JSON.stringify({width,spacing,data})+'\n');
