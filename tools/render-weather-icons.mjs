import fs from 'node:fs';
import zlib from 'node:zlib';
// Orthographic CPU ray tracing of spheres, ellipsoids and cylindrical capsules.
const S=144, SS=2;
function crc(b){let c=~0;for(const x of b){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return ~c>>>0}
function chunk(t,b){const n=Buffer.from(t),l=Buffer.alloc(4),c=Buffer.alloc(4);l.writeUInt32BE(b.length);c.writeUInt32BE(crc(Buffer.concat([n,b])));return Buffer.concat([l,n,b,c])}
function png(p){let h=Buffer.alloc(13);h.writeUInt32BE(S,0);h.writeUInt32BE(S,4);h[8]=8;h[9]=6;let rows=[];for(let y=0;y<S;y++)rows.push(Buffer.from([0]),p.subarray(y*S*4,(y+1)*S*4));return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',h),chunk('IDAT',zlib.deflateSync(Buffer.concat(rows))),chunk('IEND',Buffer.alloc(0))])}
// Sample a participating medium in object space. Its extinction is reused for
// camera rays and directional shadow rays. The PNG only stores the integral.
const sat=x=>Math.min(1,Math.max(0,x));
let seed=9203;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const samples=Float32Array.from({length:64**3},rand);
const at=(x,y,z)=>samples[(x&63)+64*(y&63)+4096*(z&63)];
function noise(x,y,z){
 const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z);
 x-=a;y-=b;z-=c;
 x*=x*(3-2*x);y*=y*(3-2*y);z*=z*(3-2*z);
 const row=(i,j)=>at(a,i,j)*(1-x)+at(a+1,i,j)*x;
 return (row(b,c)*(1-y)+row(b+1,c)*y)*(1-z)+(row(b,c+1)*(1-y)+row(b+1,c+1)*y)*z;
}
function billow(x,y,z){
 let n=0,f=.112,a=.56;
 for(let j=0;j<5;j++){n+=a*(noise(x*f,y*f,z*f)-.5);f*=2.09;a*=.55}
 return n;
}
function cloud(){
 const field=new Float32Array(S*S*S);
 const lobes=[[18,60,48,13],[27,51,46,16],[39,39,48,14],[51,39,44,21],[59,29,44,10],[68,47,45,17],[81,58,50,13],[74,61,61,12],[50,54,60,17],[32,61,58,13],[55,62,54,15]];
 const idx=(x,y,z)=>x+S*(y+S*z);
 for(let z=20;z<S*.78;z++)for(let y=10;y<S*.86;y++)for(let x=3;x<S-3;x++){
  const X=x*100/S,Y=y*100/S,Z=z*100/S;
  let d=-100;
  for(const [a,b,c,r] of lobes){
   const f=r-Math.sqrt((X-a)**2+(Y-b)**2+(Z-c)**2);
   d=Math.max(d,f)+Math.max(0,4-Math.abs(d-f))**2/16;
  }
  if(d< -7)continue;
  const n=billow(X*.93,Y*.93,Z*.93);
  field[idx(x,y,z)]=sat((d+10*n+1.5)*.24)*(.38+n*.46);
 }
 const pixels=Buffer.alloc(S*S*4);
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){
  let a=0,light=0;
  for(let z=S-1;z>=0&&a<.995;z--){
   const rho=field[idx(x,y,z)];if(!rho)continue;
   let tau=0;
   for(let j=1;j<=44&&y>=j&&x>=j*.64;j++){
    tau+=field[idx(x-Math.round(.64*j),y-j,z+Math.round(.33*j))]||0;
    if(tau>7)break;
   }
   const w=(1-a)*rho;
   light+=w*(.12+.72*Math.exp(-tau*.49)+.37*(.65-y/S)+.22*(z/S-.42));a+=w;
  }
  if(a<.005)continue;
  const i=4*(x+y*S),v=sat(light/a);
  pixels[i]=Math.min(255,84+192*v);
  pixels[i+1]=Math.min(255,111+164*v);
  pixels[i+2]=Math.min(255,155+114*v);
  pixels[i+3]=255*a;
 }
 return png(pixels);
}
function orb(moon){
 const pixels=Buffer.alloc(S*S*4);
 const craters=Array.from({length:62},()=>[rand()*2-1,rand()*2-1,.018+.112*rand()**3]);
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){
  const u=(x+.5-S/2)/(S*(moon?.39:.303)),v=(y+.5-S/2)/(S*(moon?.39:.303));
  const i=4*(x+y*S),r=Math.hypot(u,v),n=billow(34*u,34*v,18);
  if(r>1){
   const angle=Math.atan2(u,v),burst=Math.pow(Math.abs(Math.cos(angle*6)),24);
   const haze=Math.exp(-5*(r-1));
   pixels[i]=moon?188:255;pixels[i+1]=moon?215:181;pixels[i+2]=moon?255:53;
   pixels[i+3]=255*sat((moon?.24:.81)*haze+(moon?0:burst*sat((1.57-r)*1.84)*.49));
   continue
  }
  const z=Math.sqrt(1-r*r);
  if(moon){
   const cosine=-.84*u-.39*v-.36*z;
   let l=.13+.87*sat(cosine*3)**.5;
   for(const [a,b,rad] of craters){
    const t=Math.hypot(u-a,v-b)/rad;
    if(t<1.19)l*=t>1?.99-(u-a)*1.4:.82+1.2*(u-a);
   }
   l*=1+.23*n;
   pixels[i]=Math.min(255,228*l);pixels[i+1]=Math.min(255,238*l);pixels[i+2]=Math.min(255,253*l+6);
   pixels[i+3]=255*(.24+.76*sat(cosine*8+.6));
  }else{
   const intensity=sat(.28+.75*z-.22*v+.25*n);
   pixels[i]=255;pixels[i+1]=139+114*intensity;pixels[i+2]=26+170*intensity**2;pixels[i+3]=255;
  }
 }
 return png(pixels);
}
function render(kind){
 if(kind==='cloud')return cloud();
 if(kind==='night'||kind==='clear')return orb(kind==='night');
 let shapes=[];
 const ball=(x,y,z,a,b,c,col,moon=false)=>shapes.push({x,y,z,a,b,c,col,moon});
 const line=(x,y,z,X,Y,Z,r,col)=>{const n=Math.ceil(Math.hypot(X-x,Y-y,Z-z)/Math.max(r*.65,.6));for(let i=0;i<=n;i++){let t=i/n;ball(x+(X-x)*t,y+(Y-y)*t,z+(Z-z)*t,r,r,r,col)}};
 const gold=[255,184,64],blue=[72,194,255],snow=[176,231,255],luna=[200,218,244];
 if(kind==='unknown')line(34,50,0,66,50,0,3,luna);
 else {
 if(kind==='snow'||kind==='heavy'||kind==='mixed')for(let j=0;j<(kind==='heavy'?4:3);j++){
 let x=25+j*(kind==='heavy'?17:24),Y=75+(j%2)*9;
 if(kind==='mixed'&&j===1){line(x+3,Y-3,0,x-2,Y+7,0,2,blue);continue}
 for(let k=0;k<6;k++){let a=k*Math.PI/3,dx=Math.cos(a),dy=Math.sin(a);line(x,Y,4,x+8*dx,Y+8*dy,4,1.3,snow);for(let q of [-1,1])line(x+4*dx,Y+4*dy,4,x+5.8*dx+q*2*dy,Y+5.8*dy-q*2*dx,4,.91,snow)}
 }
 if(kind==='rain')for(let j=0;j<3;j++)for(let i=1;i<=16;i++){
  const t=i/16,r=.25+3.17*t;
  ball(31+j*21-5*t,66+(j%2)*6+13*t,3,r,r*1.35,r,blue);
 }
 if(kind==='fog')for(let j=0;j<3;j++)line(22+j*5,65+j*8,20,74+j*4,65+j*8,20,2,[170,204,226]);
 if(kind==='wind')for(let j=0;j<3;j++)for(let i=0;i<60;i++){let x=i+15+j*6;ball(x,70+j*8+2*Math.sin(x*.1+j),0,1.8,1.8,2,snow)}
 if(kind==='storm'){for(const [x,Y,X,Y2] of [[55,59,43,76],[43,76,56,74],[56,74,45,92]])line(x,Y,16,X,Y2,16,2.8,gold)}
 }
 const pixels=Buffer.alloc(S*S*4),L=[-.43,-.65,.63];
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){let rgba=[0,0,0,0];
 for(let sy=0;sy<SS;sy++)for(let sx=0;sx<SS;sx++){
 let X=(x+(sx+.5)/SS)*100/S,Y=(y+(sy+.5)/SS)*100/S,best=-Infinity,hit=null;
 for(const s of shapes){let u=(X-s.x)/s.a,v=(Y-s.y)/s.b,d=1-u*u-v*v;if(d<=0)continue;let w=Math.sqrt(d),z=s.z+s.c*w;if(z>best){best=z;hit=[s,u,v,w]}}
 if(!hit)continue;let [s,u,v,w]=hit;
 let nx=u/s.a,ny=v/s.b,nz=w/s.c,len=Math.hypot(nx,ny,nz);nx/=len;ny/=len;nz/=len;
 let diffuse=Math.max(0,nx*L[0]+ny*L[1]+nz*L[2]),spec=Math.pow(Math.max(0,nx*-.22+ny*-.35+nz*.91),24)*.22;
 let shade=.65+.4*diffuse;
 if(s.col===blue){spec*=3.1;rgba[0]+=ny*37}
 if(s.col===gold){shade=.94+.24*diffuse;rgba[1]+=29-ny*35;rgba[2]+=26-ny*33}
 if(s.col===snow||s.col===blue)shade=.94+.30*diffuse;
 for(let k=0;k<3;k++)rgba[k]+=Math.min(255,s.col[k]*shade+255*spec);rgba[3]+=255;
 }
 let i=(y*S+x)*4;if(rgba[3]){for(let k=0;k<3;k++)pixels[i+k]=Math.min(255,Math.max(0,Math.round(rgba[k]*255/rgba[3])));pixels[i+3]=Math.round(rgba[3]/(SS*SS))}
 }
 return png(pixels);
}
const kinds=['unknown','clear','night','wind','cloud','fog','rain','snow','heavy','mixed','storm'];
const data={};for(const k of kinds)data[k]='data:image/png;base64,'+render(k).toString('base64');
fs.writeFileSync('ui/weather-icons.json',JSON.stringify(data));
console.log('Rendered',kinds.length,'icons');


