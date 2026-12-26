// The terrain, atmosphere and particles share one WebGL 2 context.
// Render the expensive passes into separate targets so snowfall never rebuilds the range.
function alpineRenderer(canvas){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false});
 if(!gl)return null;
 const resources=[];
 function track(type){
  const obj=gl['create'+type]();
  resources.push(()=>gl['delete'+type](obj));return obj;
 }
 function dispose(){for(const free of resources.reverse())free();resources.length=0}
 const header=`#version 300 es
 precision highp float;
 precision highp int;
 uniform vec2 size;
 uniform vec4 solarData, weatherData, camera, reliefData;
 #define surveyed reliefData.x
 #define blanket reliefData.y
 #define gustAxis reliefData.z
 #define pan reliefData.w
 uniform float clock, travel, drift, lod;
 uniform vec4 material,packData,levels,degreesC;uniform vec3 realSun;
 uniform vec4 frostZ,frostT;uniform vec2 frost;
 uniform sampler2D lightMasks;uniform vec2 lightBlend;
 uniform vec4 mapPose;uniform vec2 mapSlide;uniform float apron;
 uniform sampler2D randomMap, heights, mountains, atmosphere;
 #define phase solarData.x
 #define bearing solarData.y
 #define cover weatherData.x
 #define fog weatherData.y
 #define wind weatherData.z
 #define day solarData.z
 #define warmth solarData.w
 #define aspect (size.x/size.y)
 float sat(float a){return clamp(a,0.,1.);}
 float hash(float a){uint bits=floatBitsToUint(a);bits^=bits>>16;bits*=0x7feb352du;bits^=bits>>15;bits*=0x846ca68bu;bits^=bits>>16;return float(bits)/4294967296.;}
 float noise(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return textureLod(randomMap,(i+f+.5)/256.,0.).r;
 }
 float volume(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  vec2 n=textureLod(randomMap,(i.xy+vec2(37.,17.)*i.z+f.xy+.5)/256.,0.).rg;
  return mix(n.r,n.g,f.z);
 }
 float heightAt(vec2 xz){
  vec2 rg=textureLod(heights,(xz+vec2(0.,apron))/vec2(8.+4.*surveyed,6.+apron)+vec2(.5,0.),0.).rg;
  return dot(rg,vec2(255.,1.))*(4./256.)-2.;
 }
 vec3 sunVector(){
  float side=cos(bearing*3.14159265)*.82-.36;
  return normalize(vec3(side*1.23,.11+max(0.,phase)*.93+.35*(1.-day),mix(-.58,.46,step(.5,apron))));
 }
 vec3 sunColor(){
  return mix(vec3(.057,.082,.14),mix(vec3(1.,.945,.84),vec3(1.34,.34,.088),warmth),day);
 }
 `;
 const quad=`
 out vec2 uv;
 void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(uv*2.-1.,0.,1.);
 }`;
 function program(vertex,fragment){
  const p=track('Program');
  for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
   const shader=gl.createShader(type);
   gl.shaderSource(shader,header+src);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){
    const message=gl.getShaderInfoLog(shader);gl.deleteShader(shader);throw Error(message)
   }
   gl.attachShader(p,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  const loc={};
  gl.useProgram(p);
  for(const [i,name] of ['randomMap','heights','mountains','atmosphere'].entries())
   gl.uniform1i(gl.getUniformLocation(p,name),i);
  gl.uniform1i(gl.getUniformLocation(p,'lightMasks'),5);
  for(const k of ['material','packData','levels','degreesC','realSun','frost','frostZ','frostT','lightBlend','size','solarData','weatherData','camera','clock','travel','drift','lod','reliefData','mapPose','mapSlide','apron'])loc[k]=gl.getUniformLocation(p,k);
  return {p,...loc}
 }
 // Fractured ridges with domain warping. Smaller scales follow the larger folds.
 const elevation=`
 in vec2 uv;out vec4 color;
 float summit(vec2 p,vec2 center,float h,vec2 slope){
  vec2 v=(p-center)*slope;
  return h-length(v)*.48-.52*max(abs(v.x+.43*v.y),abs(v.y-.21*v.x));
 }
 void main(){
  vec2 p=(uv-vec2(.5,0.))*vec2(8.,6.);
  vec2 q=p+vec2(noise(p*2.7),noise(p*2.7+39.))*.12-.06;
  float m=summit(q,vec2(-.52,3.04),.895,vec2(.94,.88));
  m=max(m,summit(q,vec2(-1.36,3.25),.8,vec2(.86,1.05)));
  m=max(m,summit(q,vec2(.28,3.47),.82,vec2(.94,.91)));
  m=max(m,summit(q,vec2(1.63,2.52),.76,vec2(.85,.96)));
  m=max(m,summit(q,vec2(-1.47,1.36),.48,vec2(.83,.88)));
  m=max(m,summit(q,vec2(.99,1.63),.19,vec2(.62,.85)));
  m=max(m,-.83+.47*abs(q.x)-.27*q.y);
  m=max(m,.44+.27*noise(q*3.1)-1.13*abs(q.y-4.9+.38*sin(q.x*4.)));
  vec2 v=p*3.3;
  float amplitude=.119,weight=1.;
  mat2 rot=mat2(.8,.6,-.6,.8);
  for(int j=0;j<9;j++){
   float ridge=1.-abs(noise(v)*2.-1.);
   ridge*=ridge;
   m+=(ridge-.46)*amplitude*weight;
   weight=.48+.52*sat(ridge*1.65);
   v=rot*v*2.04+ridge*.074+4.3;
   amplitude*=.476;
  }
  float h=clamp((m+2.)*64.,0.,255.99);
  color=vec4(floor(h)/255.,fract(h),0.,1.);
 }`;
 // Grid strips use a logarithmic depth distribution for near-field resolution.
 const grid=`
 out vec3 world;
 void main(){
  float columns=camera.z;
  float x=floor(float(gl_VertexID)*.5)/columns;
  float row=(float(gl_InstanceID)+float(gl_VertexID&1))/camera.w;
  float z=surveyed>.5?.105*pow(54.85,row):.48*pow(12.,row);
  float sx=(x-.5)*min(2.6,aspect);
  vec2 pos=vec2(camera.x+sx*z*.82,z);
  float h=heightAt(pos);
  if(surveyed>.5)h+=.007*(noise(pos*48.)-.5)+.003*(noise(pos*103.)-.5);
  world=vec3(pos.x,h,pos.y);
  gl_Position=vec4((2.*x-1.)*z,2.*(h-camera.y)/.82-.14*z,z-mix(.85,.19,surveyed),z);
 }`;
 // Orthographic orbit over the same georeferenced height texture.
 const atlasGrid=`
 out vec3 world;
 void main(){
  float x=floor(float(gl_VertexID)*.5)/camera.z;
  float y=(float(gl_InstanceID)+float(gl_VertexID&1))/camera.w;
  vec2 p=vec2((x-.5)*9.,y*(5.95+apron)+.02-apron);
  float h=frost.x<0.?frost.y:heightAt(p);
  world=vec3(p.x,h,p.y);
  vec2 d=p-vec2(0.,1.35);
  vec2 xy=vec2(dot(d,mapPose.xy),dot(d,vec2(-mapPose.y,mapPose.x)));
  gl_Position=vec4((vec2(xy.x,xy.y*.76+h*.65)+mapSlide)*mapPose.zw,(xy.y*.65-h*.76)*.18,1.);
 }`;
 const surface=`
 in vec3 world;out vec4 color;
 float sq(float x){return x*x;}
 // Trowbridge-Reitz distribution with Schlick Fresnel and Smith masking.
 float specular(vec3 n,vec3 l,vec3 v,float rough,float f0){
  vec3 h=normalize(l+v);
  float a2=pow(rough,4.);
  float D=a2/(3.14159*sq(1.+sq(sat(dot(n,h)))*(a2-1.)));
  float k=sq(rough+1.)*.125;
  float F=f0+(1.-f0)*pow(1.-sat(dot(v,h)),5.);
  return D*F/(4.*mix(k,1.,sat(dot(n,v)))*mix(k,1.,sat(dot(n,l))));
 }
 void main(){
  // Depth-tested horizontal surface. Fade it away from the terrain intersection.
  if(frost.x<0.){
   float gap=world.y-heightAt(world.xz);
   float veil=1.-smoothstep(.0,.105,abs(gap));
   color=vec4(.82,.98,1.,veil*(.19+.48*(1.-smoothstep(.0,.009,abs(gap)))));
   return;
  }
  vec2 p=world.xz;float eps=surveyed>.5?.0125:(camera.w>700.?.002:.0038);
  float h=heightAt(p);
  vec2 e=vec2(eps,0.);
  vec2 lo=vec2(heightAt(p-e),heightAt(p-e.yx));
  vec2 hi=vec2(heightAt(p+e),heightAt(p+e.yx));
  vec3 N=normalize(vec3(lo.x-hi.x,2.*eps,lo.y-hi.y));
  vec3 V=normalize(vec3(camera.xy,0.)-world),L=sunVector();
  if(surveyed>.5){
   vec3 physical=realSun*vec3(1.,1.32,1.);
   L=normalize(mix(L,physical,smoothstep(-.035,.10,realSun.y)));
   if(mapPose.z>0.)V=vec3(mapPose.y*.65,.76,-mapPose.x*.65);
  }
  float shadow=1.,ao=0.;
  float t=.006;
  for(int i=0;i<32;i++){
   if(float(i)>=mix(10.,32.,lod))break;
   float gap=h+t*L.y-heightAt(p+t*L.xz);
   shadow=min(shadow,sat(1.+(gap+.002)*15./t));
   t*=mix(1.62,1.2,lod);
   if(t>2.||shadow<.001)break;
  }
  // Coarse far horizon beyond the local contact-shadow ray, bounded by
  // the available tile. Never extend the edge texel as a fictitious ridge.
  if(surveyed>.5&&realSun.y>0.&&realSun.y<.72&&shadow>.01){
   for(int i=0;i<4;i++){
    float d=1.1+float(i)*(.78+.14*float(i));
    vec2 sampleAt=p+d*realSun.xz;
    if(abs(sampleAt.x)>6.||sampleAt.y< -apron||sampleAt.y>6.)break;
    float clearance=h+1.32*d*realSun.y-heightAt(sampleAt);
    shadow=min(shadow,smoothstep(-.018,.024,clearance/d));
   }
  }
  for(int i=0;i<6;i++){
   vec2 r=vec2(cos(float(i)*2.4),sin(float(i)*2.4))*(.012+float(i)*.026);
   ao+=sat((heightAt(p+r)-h)/length(r)-.14);
  }
  ao=1.-ao*.115;
  vec3 q=world*vec3(78.,155.,85.);
  float grit=volume(q)*.48+volume(q*2.11)*.29+volume(q*4.3)*.16+volume(q*10.1)*.07;
  float strata=noise(vec2(world.x*18.,(world.y+.29*world.x+grit*.045)*128.));
  // Sastrugi follow the selected wind. Sheltered facets retain more snow.
  vec2 axis=vec2(cos(gustAxis),sin(gustAxis));
  vec2 streak=vec2(dot(p,axis)*15.,dot(p,vec2(-axis.y,axis.x))*136.);
  float ripples=noise(streak+grit*.6)-.5;
  float shelter=-dot(N.xz,axis)*min(abs(wind)*.12,.14);
  float fracture=abs(noise(p*24.+grit*.38)-.5);
  float mask=N.y+.16*h+.52*(grit-.5)+.27*(strata-.5)+shelter+.11*ripples-.21*fracture;
  float edge=mix(1.38,.575,blanket);
  float snow=smoothstep(edge-.10,edge+.09,mask);
  // Snow appearance on the decoded DEM. The artistic mesh exaggeration
  // is removed for elevation, solar incidence and wind-facing slope.
  float wet=0.,powder=0.,crust=0.,scour=0.,grain=grit;
  if(surveyed>.5){
   float metres=packData.z+h*(1800./1.32);
   float temp=material.x,confidence=material.y;
   for(int i=1;i<4;i++){
    float span=levels[i]-levels[i-1];
    if(span<.5||metres<levels[i-1]||metres>levels[i])continue;
    float local=mix(degreesC[i-1],degreesC[i],(metres-levels[i-1])/span);
    temp=mix(temp,local,packData.w);
    confidence=max(confidence,packData.w);
    break;
   }
   vec3 facet=normalize(N*vec3(1.,1.32,1.));
   float beam=shadow*sat(dot(facet,realSun))*smoothstep(.0,.14,realSun.y)*(1.-cover);
   float facing=dot(facet.xz,axis);
   float windward=sat(.5+.78*facing);
   if(material.w>.001){
    float wall=(heightAt(p-axis*.18)-h)/.2376;
    windward=sat(windward+.22*(1.-ao)-.62*sat(wall));
   }
   float loose=material.z;
   wet=confidence*smoothstep(-.8,3.8,temp+beam*1.35+packData.x*.7);
   powder=loose*(1.-wet)*mix(.65,1.-smoothstep(-2.,1.8,temp),confidence);
   crust=confidence*(1.-loose)*(1.-wet)*(1.-smoothstep(-9.,-.6,temp+beam));
   scour=material.w*windward*(1.-wet);
   powder*=1.-.78*scour;
   // Fractional cover and wind redistribution. All breakup is world-locked.
   float base=mix(1.48,.57,packData.y);
   float deposit=(.46-windward)*material.w*.36;
   float localMask=mask-shelter+deposit+scour*ripples*.24+.065*powder-.07*wet*beam;
   snow=smoothstep(base-.108,base+.095,localMask)*smoothstep(.0,.055,packData.y);
   grain+=scour*ripples*.92+crust*(strata-.5)*.24;
  }
  float textureGain=.27+.11*powder-.13*crust-.105*wet;
  N=normalize(N+vec3(grain-.5,ripples*(.24+.52*scour),strata-.5)*mix(.65,textureGain,snow));
  vec3 rock=mix(vec3(.035,.031,.028),vec3(.16,.15,.142),grit*strata+.15);
  vec3 iceTone=vec3(.88,.923,.96)+powder*vec3(.113,.087,.07)-crust*vec3(.23,.135,.062);
  iceTone=mix(iceTone,vec3(.54,.65,.71),wet);
  iceTone+=scour*(ripples*.42-.072);
  vec3 albedo=mix(rock,iceTone*(.84+.23*grain),snow);
  N=normalize(N+vec3(grit-.5,0.,strata-.5)*mix(.48,.085,snow));
  float diffuse=max(0.,dot(N,L));
  float skyLight=(.52+.48*N.y)*ao;
  vec3 ambient=mix(vec3(.012,.021,.044),vec3(.095,.147,.225),day);
  ambient=mix(ambient,vec3(.24,.294,.36)*(.2+.8*day),cover*cover*.85);
  vec3 direct=sunColor()*shadow*(1.-.94*cover);
  vec3 lit=albedo*(ambient*skyLight+direct*diffuse*1.37);
  // Packed baseline, broad powder response and narrow wet/frozen highlights.
  float rough=clamp(.48-.13*blanket+.065*ripples+.33*powder-.14*crust-.175*wet+.08*scour,.19,.85);
  float reflection=specular(N,L,V,mix(.77,rough,snow),mix(.04,.018+.022*wet+.012*crust,snow));
  lit+=direct*diffuse*min(reflection,1.45);
  // Sparse stationary grain glints. No time-varying noise or extra render pass.
  float flecks=smoothstep(.71,.81,grit)*smoothstep(.46,.79,strata);
  lit+=direct*diffuse*snow*flecks*(powder+.31*crust)*(1.-wet)*day*.64;
  lit+=snow*direct*.06*sat(dot(-V,L))*ao;
  if(mapPose.z>0.){
   float band=noise(world.xz*1.6-vec2(drift*.08,0.));
   lit*=1.-.33*smoothstep(.35,.68,band)*sin(cover*3.14159);
   float haze=sat(fog*(.41+.38*band-.25*h));
   lit=mix(lit,vec3(.46,.59,.78)*(.17+.83*day),haze);
   lit=mix(lit,vec3(.085,.18,.31)*(.19+.81*day),.09);
   float rim=smoothstep(.86,2.4,length(vec2(p.x,(p.y-1.35)*.7)));
   color=vec4(pow(lit/(lit+.38),vec3(.4545))*(1.-.24*rim),1.);
   if(lightBlend.y>0.){
    vec2 st=(world.xz+vec2(0.,apron)-.0125)/vec2(12.,6.+apron)+vec2(.5,0.);
    vec2 pair=texture(lightMasks,st).rg;
    float beam=mix(pair.r,pair.g,lightBlend.x);
    vec3 tint=mix(vec3(.10,.33,.61),vec3(1.,.65,.18),beam);
    // Negative blend selects the relative terrain wind mask on the same unit.
    if(lightBlend.x<0.){
     tint=mix(vec3(.055,.51,.53),vec3(.52,.64,.81),smoothstep(.24,.46,pair.r));
     tint=mix(tint,vec3(1.,.30,.21),smoothstep(.54,.76,pair.r));
    }
    color.rgb=mix(color.rgb,tint*(.56+.58*dot(color.rgb,vec3(.299,.587,.114))),lightBlend.y);
   }
   if(frost.x>1.){
    for(int i=1;i<4;i++){
     if(float(i)>=frost.x)break;
     if(h<frostZ[i-1]||h>frostZ[i])continue;
     float t=mix(frostT[i-1],frostT[i],(h-frostZ[i-1])/(frostZ[i]-frostZ[i-1]));
     vec3 zone=mix(vec3(.066,.42,.96),vec3(1.,.47,.105),smoothstep(-.14,.14,t));
     zone=mix(zone,vec3(.86,.99,1.),1.-smoothstep(.012,.105,abs(t)));
     color.rgb=mix(color.rgb,zone*(.52+.6*dot(color.rgb,vec3(.299,.587,.114))),.71);
     break;
    }
   }
  }else color=vec4(sqrt(clamp(lit*.56,0.,1.)),world.z/6.);
 }`;

 const air=`
 in vec2 uv;out vec4 color;
 float cloudField(vec3 p){
  p*=vec3(1.82,2.9,1.96);
  p+=.29*volume(p*1.95)+.13*volume(p*6.73);
  float billows=volume(p)*.48+volume(p*2.08)*.30+volume(p*4.25)*.22;
  if(lod>.49)billows+=(volume(p*8.6)-.5)*.126;
  if(lod>.85)billows+=(volume(p*17.4)-.5)*.079;
  return billows;
 }
 float mass(vec3 p,float h){
  float envelope=abs(h-.5);
  return max(0.,cloudField(p)-.745+.38*cover-.94*envelope*envelope);
 }
 void main(){
  vec2 slope=vec2((uv.x-.5)*aspect,uv.y-.43)*.82;
  vec3 ray=normalize(vec3(slope,1.));
  float moon=1.-smoothstep(-.15,-.045,phase);
  float x=.06+.88*bearing;
  if(aspect<.85)x=mix(.068+.15*bearing,.082,moon);
  vec2 sun=vec2(x,min(.95,.626+.42*max(0.,phase)+moon*.215));
  vec2 d=(uv-sun)*vec2(aspect,1.);
  float r=length(d),mu=dot(ray,normalize(vec3((sun-vec2(.5,.43))*vec2(aspect,1.)*.82,1.)));
  // Optical depth increases toward the horizon. Single scattering with a
  // Henyey-Greenstein forward lobe and wavelength-dependent extinction.
  vec3 beta=vec3(.058,.136,.303);
  float path=1./max(.052,ray.y+.026);
  vec3 extinct=exp(-beta*path);
  float g=.82;
  float mie=(1.-g*g)/pow(max(.002,1.+g*g-2.*g*mu),1.5);
  vec3 sky=(1.-extinct)*vec3(.064,.207,.403)*(.74+.26*mu*mu);
  sky=mix(sky,vec3(.39,.485,.585),exp(-max(.0,ray.y)*8.)*.56);
  vec3 dusk=mix(vec3(1.23,.38,.085),vec3(.081,.098,.25),smoothstep(.07,.48,ray.y));
  sky=mix(sky,dusk,warmth);
  vec3 night=mix(vec3(.015,.028,.075),vec3(.002,.003,.012),smoothstep(.04,.44,ray.y));
  sky=mix(night,sky,day);
  vec2 stars=uv*vec2(aspect,1.)*165.;
  float st=noise(floor(stars));
  sky+=moon*smoothstep(.979,1.,st)*(1.-smoothstep(.01,.22,length(fract(stars)-.5)))*.55;
  vec3 lamp=mix(vec3(.61,.74,.98),mix(vec3(1.,.89,.65),vec3(1.,.48,.2),warmth),day);
  float disc=mix(.011,.019,moon)*min(1.,aspect*1.12);
  float sunlit=smoothstep(-.055,.035,phase);
  float glow=(.003*mie+.22*exp(-r*20.)+1.65*exp(-r*108.)+warmth*1.35*exp(-r*9.))*(sunlit+.13*moon);
  // Diffraction around the brightest part of the solar disc.
  float blades=pow(abs(cos(6.*atan(d.y,d.x+.00001))),26.);
  glow+=sunlit*blades*.35*exp(-r*26.);
  glow+=(1.-smoothstep(disc-.001,disc,r))*(sunlit*8.+moon*(.29+.78*volume(vec3(d*184.,9.))+.16*volume(vec3(d*510.,2.))));
  sky+=lamp*glow*(1.-smoothstep(.55,.99,cover));
  if(cover>.04&&ray.y>.008){
   float steps=mix(13.,48.,lod);
   float jitter=.5+(noise(gl_FragCoord.xy)-.5)*.91;
   vec3 acc=vec3(0.);
   float tr=1.;
   vec3 offset=vec3(camera.x*2.-drift*.045,0.,.76+camera.y);
   vec3 l=normalize(vec3((x-.5)*2.,.58,1.));
   vec3 ambient=mix(vec3(.012,.022,.054),vec3(.155,.206,.295),day);
   for(int i=0;i<48;i++){
    if(float(i)>=steps||tr<.007)break;
    float h=(float(i)+jitter)/steps;
    vec3 p=offset+ray*(.66+h*.43)/max(.082,ray.y);
    p.y+=.21*noise(p.xz*.87);
    p.xz+=.18*volume(p*2.83);
    float rho=mass(p,h);
    if(rho<.001)continue;
    float occlusion=mass(p+l*.08,h+.07)*5.;
    if(lod>.35)occlusion+=mass(p+l*.17,h+.16)*5.;
    if(lod>.84)occlusion+=mass(p+l*.38,h+.3)*4.;
    float light=exp(-occlusion*1.12);
    float opacity=1.-exp(-rho*67./steps);
    vec3 scattering=ambient*(.36+.7*h)+sunColor()*light*(.76+mie*.022)*(1.-.79*cover);
    scattering+=lamp*.13*exp(-r*6.)*day;
    acc+=tr*opacity*scattering;tr*=1.-opacity;
   }
   sky=mix(sky,acc+tr*sky,smoothstep(.04,.25,cover)*smoothstep(.012,.082,ray.y));
  }
  color=vec4(sqrt(clamp(sky*.38,0.,1.)),1.);
 }`;
 const finish=`
 in vec2 uv;out vec4 color;
 vec3 film(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
 void main(){
  vec2 sampleUV=uv+vec2(pan*(.52-uv.y),pan*.21);
  vec4 ground=texture(mountains,sampleUV);
  vec3 c=texture(atmosphere,uv+vec2(pan*.04,0.)).rgb;
  c=c*c/.38;
  float distance=ground.a*6.;
  vec3 aerial=mix(vec3(.023,.037,.078),vec3(.44,.55,.68),day);
  aerial=mix(aerial,vec3(1.,.345,.115),warmth*.68);
  if(distance>.001){
   vec3 stone=ground.rgb*ground.rgb/.56;
   float haze=max(0.,distance-1.)*(.019+cover*.029);
   // Reconstruct metres-relative relief along the actual camera ray.
   vec2 slope=(sampleUV-vec2(.5,.43))*vec2(min(2.6,aspect),1.)*.82;
   vec2 xz=vec2(camera.x+slope.x*distance,distance);
   float altitude=camera.y+slope.y*distance;
   vec3 light=sunVector();
   vec2 projected=xz+light.xz*max(.12,1.18-altitude)/max(.4,light.y);
   vec2 advect=projected*1.82-vec2(drift*.082,0.);
   float shade=.74*noise(advect)+.26*noise(advect*2.7+12.);
   float shadow=smoothstep(.75-.48*cover,.91-.48*cover,shade);
   stone*=mix(vec3(1.),vec3(.43,.56,.73),shadow*sin(cover*3.14159)*day);
   float vapor=smoothstep(.28,.99,cover)*.45+fog;
   if(vapor>.015){
    // Integrate an advected valley inversion up to the visible surface.
    float layers=3.+floor(4.*lod);
    float density=0.;
    for(int j=0;j<7;j++){
     if(float(j)>=layers)break;
     float t=distance*(float(j)+.5)/layers;
     vec3 q=vec3(camera.x+t*slope.x,camera.y+t*slope.y,t);
     float field=volume(q*vec3(1.6,5.1,1.55)-vec3(drift*.073,0.,0.));
     float bank=1.-smoothstep(-.36,.18,q.y+.46*(field-.5)-fog*.49);
     density+=bank*(.32+.94*field);
    }
    haze+=distance*vapor*density/layers*(.16+fog*.87);
   }
   c=mix(stone,aerial,1.-exp(-haze));
  }
  // Low cloud veil straddles the skyline, with no synthetic visibility reading.
  if(cover>.48||fog>.01){
   float belt=exp(-abs(uv.y-.60)*13.);
   vec3 coord=vec3(uv*vec2(5.*aspect,18.)-vec2(drift*.062,0.),2.1);
   float vapor=smoothstep(.39,.72,volume(coord)*.73+.27*volume(coord*2.21));
   c=mix(c,aerial,belt*vapor*max(fog,.69*smoothstep(.48,.97,cover)));
  }
  if(fog>.01){
   vec3 st=vec3(uv*vec2(aspect*3.4,6.)-vec2(drift*.039,0.),1.);
   float wisp=volume(st)*.7+volume(st*2.7)*.3;
   c=mix(c,aerial,1.-exp(-fog*(.23+1.46*wisp)*(distance>.001?distance*.51:2.)));
  }
  float vignette=1.-.63*dot(uv-.5,uv-.5);
  c*=vignette;
  c=film(c*1.13);
  c=pow(c,vec3(.4545));
  c+=(noise(gl_FragCoord.xy)-.5)/255.;
  color=vec4(c,1.);
 }`;
 const particleVS=`
 out float alpha;out vec2 axis;out float stretch;out float isRain;
 void main(){
  float i=float(gl_VertexID)+1.;
  float z=hash(i*7.23);
  float depth=.2+z*z*1.65;
  isRain=mod(i,2.);
  float rate=mix(weatherData.w,camera.z,isRain);
  float gust=sin(clock*.91+z*4.)*.2;
  float dx=(drift*115.+sin(clock*1.35+i)*13.*(1.-isRain))*depth;
  float dy=travel*mix(63.,615.,isRain)*depth;
  vec2 uv=fract(vec2(hash(i*1.37),hash(i*5.963))+vec2(dx,-dy)/size);
  alpha=smoothstep(0.,.05,rate-hash(i*4.42))*(.2+.67*z);
  axis=normalize(vec2(wind*115.+gust*40.,mix(63.,615.,isRain)));
  stretch=mix(1.+min(2.,abs(wind)*.5),9.,isRain);
  float px=mix(1.4+depth*3.1,1.2+depth,isRain)*stretch;
  gl_PointSize=alpha<.001?1.:px;
  gl_Position=vec4(uv*2.-1.,0.,1.);
 }`;
 const particleFS=`
 in float alpha;in vec2 axis;in float stretch;in float isRain;
 out vec4 color;
 void main(){
  vec2 v=gl_PointCoord-.5;
  float r=length(vec2(dot(v,axis),dot(v,vec2(-axis.y,axis.x))*stretch));
  color=vec4(mix(vec3(.98,.99,1.),vec3(.78,.86,.93),isRain),alpha*(1.-smoothstep(.16,.5,r))*(1.-.43*isRain));
 }`;
 function texture(unit,repeat=false){
  const tex=track('Texture');
  gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);
  for(const param of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(gl.TEXTURE_2D,param,gl.LINEAR);
  if(!repeat)for(const param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,param,gl.CLAMP_TO_EDGE);
  return tex;
 }
 function target(unit,depth=false){
  const tex=texture(unit),fb=track('Framebuffer'),rb=depth?track('Renderbuffer'):null;
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
  let width=0,height=0;
  return (w,h)=>{
   gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,w,h);
   if(w===width&&h===height)return;
   gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   if(rb){
    gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb)
   }
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Weather target allocation failed');
   width=w;height=h;
  }
 }
 try{
  gl.disable(gl.DITHER);
  const limit=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
  let build;
  const terrain=program(grid,surface),sky=program(quad,air);
  const post=program(quad,finish),flakes=program(particleVS,particleFS);
  texture(5);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,1,1,0,gl.RG,gl.UNSIGNED_BYTE,null);
  let lastMask,lastFrom;
  texture(0,true);
  const bytes=new Uint8Array(256*256*2);
  let seed=217;
  for(let i=0;i<bytes.length;i+=2){seed=Math.imul(seed,1664525)+1013904223|0;bytes[i]=seed>>>24}
  for(let i=0;i<65536;i++)bytes[2*i+1]=bytes[2*((((i>>8)+17)&255)*256+((i+37)&255))];
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,256,256,0,gl.RG,gl.UNSIGNED_BYTE,bytes);
  const heightTarget=target(1),terrainTarget=target(2,true),skyTarget=target(3);
  const triangle=()=>gl.drawArrays(gl.TRIANGLES,0,3);
  let atlas,atlasTarget,lastTile,previous='',mapSize=0,lastAir=-1000;
  function paint(s,quality,scale,now,clock,drift,force,tile,pan){
   const ultra=quality==='ultra',full=quality==='full';
   const level=ultra?1:full?.68:Math.min(.56,scale*.54);
   const maxPixels=ultra?6600000:full?3400000:1600000;
   const factor=ultra?Math.min(devicePixelRatio*1.35,2):full?Math.min(devicePixelRatio,1.5):scale;
   const ratio=Math.min(factor,Math.sqrt(maxPixels/(innerWidth*innerHeight)),limit/Math.max(innerWidth,innerHeight));
   const w=Math.max(2,Math.round(innerWidth*ratio)),h=Math.max(2,Math.round(innerHeight*ratio));
   const resized=canvas.width!==w||canvas.height!==h;
   if(resized){canvas.width=w;canvas.height=h}
   const map=tile?tile.width:Math.min(limit,ultra?3072:full?2048:1536);
   if(map!==mapSize||tile!==lastTile){
    if(tile){
     heightTarget(map,tile.height);gl.activeTexture(gl.TEXTURE1);
     gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,map,tile.height,gl.RGBA,gl.UNSIGNED_BYTE,tile.rgba);
    }else{
    build??=program(quad,elevation);
    heightTarget(map,map*.75);gl.useProgram(build.p);triangle();
    }
    lastTile=tile;mapSize=map;previous='';
    canvas.dataset.terrain=tile?.id||'procedural';
   }
   const rows=tile?(ultra?590:full?420:Math.round(240+115*scale)):(ultra?1250:full?840:Math.round(590*scale));
   const cols=Math.floor(rows*Math.min(2.2,w/h)*.93);
   const day=Math.max(0,Math.min(1,(s.phase+.16)/.27));
   const warmth=Math.exp(-Math.abs(s.phase)*5.5);
   function use(p){
    gl.useProgram(p.p);gl.uniform2f(p.size,w,h);
    gl.uniform4f(p.solarData,s.phase,s.bearing,day,warmth);
    if(p.material){
     gl.uniform4f(p.material,s.snowTemp,s.thermal,s.fresh,s.transport);
     gl.uniform4f(p.packData,s.soaking,s.coverage,tile?.eye??0,s.layered);
     gl.uniform3f(p.realSun,s.lightX,s.lightY,s.lightZ);
     gl.uniform4f(p.levels,s.layerZ0,s.layerZ1,s.layerZ2,s.layerZ3);
     gl.uniform4f(p.degreesC,s.layerT0,s.layerT1,s.layerT2,s.layerT3);
    }
    gl.uniform4f(p.weatherData,s.cloud,s.mist,s.wind,s.snow);
    gl.uniform1f(p.apron,(tile?.extra||0)/40);
    gl.uniform4f(p.reliefData,tile?1:0,s.blanket,s.axis,pan);
    gl.uniform4f(p.camera,tile?0:(w/h<.9?-.29:0)+s.shift,tile?s.eye*.27:s.eye+(w/h<.9?.103:0.),p===flakes?s.rain:cols,rows);
    gl.uniform1f(p.lod,level);gl.uniform1f(p.clock,clock);gl.uniform1f(p.drift,drift);gl.uniform1f(p.travel,clock);
   }
   const key=[w,h,map,s.phase,s.bearing,s.cloud,s.shift,s.eye,s.blanket,s.axis,s.wind,tile?snowSignature(s):0].join('/');
   if(key!==previous){
    terrainTarget(w,h);use(terrain);
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,(cols+1)*2,rows);
    gl.disable(gl.DEPTH_TEST);previous=key;force=true;
   }
   if(force||resized||now-lastAir>(ultra?41:full?70:166)){
    const f=ultra?.8:full?.72:.68;
    skyTarget(Math.ceil(w*f),Math.ceil(h*f));use(sky);triangle();lastAir=now;
   }
   // Copy the optional resort view before presenting the main scene.
   const view=resortMap.frame(tile,s,quality,w,h,clock,drift);
   if(view){
    atlas??=program(atlasGrid,surface);
    atlasTarget??=target(4,true);
    const {width:mw,height:mh,ctx,pose,slide}=view;
    atlasTarget(mw,mh);use(atlas);
    const sun=view.sun;
    if(sun&&(lastMask!==sun.active||lastFrom!==sun.from)){
     const bytes=new Uint8Array(sun.active.length*2);
     for(let i=0;i<sun.active.length;i++){bytes[2*i]=sun.from[i];bytes[2*i+1]=sun.active[i]}
     gl.activeTexture(gl.TEXTURE5);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,tile.width/2,tile.height/2,0,gl.RG,gl.UNSIGNED_BYTE,bytes);
     lastMask=sun.active;lastFrom=sun.from;
    }
    gl.uniform2f(atlas.lightBlend,sun?.mix??0,sun?.strength??0);
    const profile=view.profile;
    const normalizeHeight=z=>(z-tile.eye)*1.32/1800;
    gl.uniform2f(atlas.frost,profile?.points.length||0,0);
    if(profile){
     const heights=new Float32Array(4),temps=new Float32Array(4);
     profile.points.forEach(({z,t},i)=>{heights[i]=normalizeHeight(z);temps[i]=t});
     gl.uniform4fv(atlas.frostZ,heights);gl.uniform4fv(atlas.frostT,temps);
    }
    const n=ultra?435:full?345:265;
    gl.uniform4f(atlas.camera,0.,1.,n,n);
    gl.uniform4fv(atlas.mapPose,pose);gl.uniform2fv(atlas.mapSlide,slide);
    if(sun?.strength)gl.clearColor(.18,.19,.21,1);else gl.clearColor(.21,.35,.47,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,(n+1)*2,n);
    if(profile?.bands.length){
     gl.depthMask(false);gl.enable(gl.BLEND);
     gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
     gl.uniform4f(atlas.camera,0,1,1,1);
     for(const [low,high] of profile.bands){
      if(low!==high)continue;
      gl.uniform2f(atlas.frost,-1,normalizeHeight(low));
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,1);
     }
     gl.disable(gl.BLEND);gl.depthMask(true);
    }
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);
    gl.blitFramebuffer(0,0,mw,mh,0,0,mw,mh,gl.COLOR_BUFFER_BIT,gl.NEAREST);
    ctx.drawImage(canvas,0,h-mh,mw,mh,0,0,mw,mh);
   }
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);
   use(post);triangle();
   if(s.snow+s.rain>.01){
    use(flakes);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    const count=Math.floor(Math.min(11000,w*h*(ultra?.00175:.00155)));
    gl.drawArrays(gl.POINTS,0,count);gl.disable(gl.BLEND);
   }
  }
  return {paint,dispose};
 }catch(err){dispose();throw err}
}
