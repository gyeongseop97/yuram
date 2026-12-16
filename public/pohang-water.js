import * as T from "three";
import {spectrum,swellScale} from "./pohang-layout.js";
import {createOceanGrid} from "./pohang-ocean-grid.js";
import {surfVertexShader} from "./pohang-surf-waves.js";
import {cloudMap,cloudShader} from "./travel-sky.js";
let grid;
// Use the same triangles for swimmers, surfboards and the visible surface.
export function oceanSurface(x,z,t){
 grid??=createOceanGrid();return grid.height(x,z,t);
}

// One tileable texture for the colour and depth passes. RG carries the
// slope of a wind ripple, B its height, A unfiltered random foam seeds.
function rippleTexture(){
 const size=256,mask=size-1,texels=size*size;
 const data=new Uint8Array(texels*4),height=new Float32Array(texels);
 let seed=10937;
 for(let i=0;i<texels;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  data[i*4+3]=seed>>>24;
 }
 const index=(x,y)=>(y&mask)*size+(x&mask);
 const noise=(x,y)=>data[index(x,y)*4+3]/255;
 const ease=t=>t*t*(3-2*t);
 const mix=(a,b,t)=>a+(b-a)*t;
 for(const [step,weight] of [[16,.38],[8,.36],[4,.20],[2,.06]]){
  const blend=Array.from({length:step},(_,i)=>ease(i/step));
  let i=0;
  for(let y=0;y<size;y++){
   const b=y-y%step,v=blend[y%step];
   let left=mix(noise(0,b),noise(0,b+step),v);
   for(let x=step;x<=size;x+=step){
    const right=mix(noise(x,b),noise(x,b+step),v);
    for(let dx=0;dx<step;dx++)height[i++]+=weight*mix(left,right,blend[dx]);
    left=right;
   }
  }
 }
 const pack=slope=>Math.round(255*Math.max(0,Math.min(1,.5+slope*2.3)));
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=index(x,y);
  data[i*4]=pack(height[index(x-1,y)]-height[index(x+1,y)]);
  data[i*4+1]=pack(height[index(x,y-1)]-height[index(x,y+1)]);
  data[i*4+2]=Math.round(height[i]*255);
 }
 const map=new T.DataTexture(data,size,size,T.RGBAFormat);
 map.wrapS=map.wrapT=T.RepeatWrapping;
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;
 map.magFilter=T.LinearFilter;map.needsUpdate=true;
 return map;
}
export function ocean(scene){
 grid??=createOceanGrid();
 const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(grid.positions,3));g.setAttribute("uv",new T.Float32BufferAttribute(grid.uv,2));g.setIndex(grid.indices);
 g.setAttribute("surfField",new T.Float32BufferAttribute(grid.fields,4));
 const scaleAttribute=new Float32Array(grid.positions.length/3);
 for(let i=0;i<scaleAttribute.length;i++)scaleAttribute[i]=swellScale(grid.positions[i*3],grid.positions[i*3+2]);
 g.setAttribute("swellScale",new T.BufferAttribute(scaleAttribute,1));
 const noiseMap=rippleTexture();
 const uniforms={cloudMap:{value:cloudMap()},skyReflection:{value:true},noiseMap:{value:noiseMap},reducedDetail:{value:false},storm:{value:0},uTime:{value:0},night:{value:0},glow:{value:0},
  burst:{value:Array.from({length:3},()=>new T.Color(0))},
  lightSite:{value:Array.from({length:3},()=>new T.Vector2())},
  wake:{value:new T.Vector3()},speed:{value:0},turn:{value:0}};
 // Compute large-scale slopes alongside displacement once per vertex.
 const swell=spectrum.map(([a,kx,kz,s,p])=>`
   phase=dot(w.xz,vec2(${kx},${kz}))+uTime*${s}+${p};
   q=sin(phase);
   wave+=${a}*(q+.17*(2.*q*q-1.));
   slope+=vec2(${kx},${kz})*${a}*cos(phase)*(1.+.68*q);
 `).join("\n");
 const vertexShader=`
 invariant gl_Position;
 varying vec3 w,breaker; varying float depth; uniform float uTime; attribute vec4 surfField; attribute float swellScale;
 void main(){w=position;depth=uv.x;
 float wave=0.,q=0.,phase;vec2 slope=vec2(0.);
 ${swell}
 float amplitude=swellScale*smoothstep(-5.,10.,depth);
 w.y=wave*amplitude;breaker=vec3(0.);
 ${surfVertexShader}
 breaker.xy+=slope*amplitude;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(w,1.);}
 `;
 const waterNoise=`
 uniform sampler2D noiseMap; uniform bool reducedDetail;
 float noise2(vec2 p){
  vec2 f=fract(p);
  return textureLod(noiseMap,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.).a;
 }
 float shoreline(vec2 p){
  float tide=sin(uTime*.89+p.y*.038+2.*noise2(p*.026));
  return depth+2.55*tide+1.36*(noise2(p*.47+vec2(uTime*.24,0.))-.5);
 }
 `;
 const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,depthFunc:T.EqualDepth,side:T.DoubleSide,forceSinglePass:true,vertexShader,fragmentShader:`
 varying vec3 w,breaker; varying float depth; uniform float uTime,night,glow,speed,turn,storm;
 uniform vec3 burst[3],wake; uniform vec2 lightSite[3];
 uniform bool skyReflection;
 ${cloudShader}
 ${waterNoise}

 void main(){
 vec2 p=w.xz;
 float distanceToEye=length(cameraPosition-w);
 vec3 eye=(cameraPosition-w)/max(.0001,distanceToEye);
 // Cross two directions of wind, with the second train refracted by the
 // first. Mip filtering prevents fine highlights flickering at the horizon.
 vec3 ripple=texture2D(noiseMap,p*vec2(.011,.006)+uTime*vec2(.0042,-.001)).rgb-.5;
 if(!reducedDetail){
  mat2 turnWave=mat2(.80,.60,-.60,.80);
  vec3 small=texture2D(noiseMap,turnWave*p*vec2(.031,.014)+ripple.rg*.009+uTime*vec2(.009,.003)).rgb-.5;
  ripple.rg+=.57*(small.rg*turnWave);
  ripple.b+=.40*small.b;
 }
 float r=ripple.b*6.;
 vec2 slope=breaker.xy-ripple.rg*vec2(.32,.21)*(1.+storm*.48);
 vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
 float grazing=clamp(1.-dot(eye,normal),0.,1.);
 float fres=grazing*grazing*grazing;
 float sandbar=smoothstep(-3.,27.,depth+.46*r);
 vec3 base=mix(vec3(.090,.55,.494),vec3(.008,.29,.372),sandbar);
 base=mix(base,vec3(.006,.086,.20),smoothstep(17.,128.,depth));
 base*=clamp(1.+.10*r+.20*w.y,.59,1.51);
 vec3 reflected=reflect(-eye,normal);
 vec3 skyColor=mix(vec3(.39,.68,.86),vec3(.09,.32,.61),clamp(reflected.y*1.8,0.,1.));
 if(skyReflection){
  skyColor=cloudscape(skyColor,reflected,uTime/14400.,(1.-night)*(1.-storm)*.81,0.);
 }
 base=mix(base,skyColor,.045+fres*.49);
 vec2 dp=p-wake.xy;
 float wakeLine=0.;
 // Beyond 50 m the hull shadow, displaced reflection and foam all have zero influence.
 if(dot(dp,dp)<2500.){
  vec2 dir=vec2(sin(wake.z),cos(wake.z)),across=vec2(dir.y,-dir.x);
  float lateral=dot(dp,across),along=dot(dp,dir);
  vec2 hullP=vec2(lateral/6.89,along/24.57);
  vec2 rp=dp+reflected.xz*(3.7/max(.14,abs(reflected.y)));
  float hullMirror=1.-smoothstep(.82,1.14,length(vec2(dot(rp,across)/4.95,dot(rp,dir)/16.7)));
  base=mix(base,vec3(.026,.081,.099),hullMirror*(.38+.26*fres));
  base*=.76+.24*smoothstep(.8,1.37,length(hullP));
  float fore=along*(speed<0.?-1.:1.);
  float back=(speed<0.?22.8:26.)-fore;
  if(abs(speed)>.001 && abs(lateral)<20. && back>-.8 && back<49.){
   float shoulder=(speed<0.?4.35:.35)+min(1.,max(back,0.)/15.)*(speed<0.?2.:5.95);
   float edge=abs(abs(lateral)-shoulder),chop=noise2(p*1.12+vec2(uTime*.41,-uTime*.25));
   float bow=exp(-edge*(1.0-.28*abs(speed)))*smoothstep(-.8,1.2,back)*(1.-smoothstep(17.,29.,back));
   float hullFoam=.38*exp(-abs(abs(lateral)-6.22)*1.6)*smoothstep(14.,23.,back)*(1.-smoothstep(40.,49.,back));
   wakeLine=(bow+hullFoam)*abs(speed)*(.54+.59*chop)*(1.+.35*turn*sign(lateral));
  }
 }
 base=mix(base,mix(vec3(.003,.016,.027),vec3(.023,.05,.085),fres),night);
 float align=clamp(dot(reflected,normalize(vec3(.56,.32,-.6))),0.,1.);
 float spec=pow(align,245.)*1.9+pow(align,22.)*.23;
 base+=mix(vec3(1.,.89,.63),vec3(.32,.52,.75),night)*spec;
 float foam=0.,lace=0.;
 if(depth<13. || w.y>.59 || breaker.z>.005){
  lace=noise2(p*3.1+vec2(uTime*.7,-uTime*.33))*.38+noise2(p*.92+r*.27)*.62;
  if(depth<13.){
   float front=shoreline(p)+2.;
   float ridge=front+.24*r;
   float lip=1.-smoothstep(.04,.42,abs(ridge-.39));
   float threads=1.-smoothstep(.008,.10,abs(lace-.5));
   float wash=(1.-smoothstep(.30,3.45,ridge))*smoothstep(.31,.77,lace);
   foam=.88*lip+wash*(.65+.55*threads);
   foam+=.53*(1.-smoothstep(.08,1.30,abs(front-4.8-r)))*smoothstep(.28,.65,lace);
   base+=vec3(.10,.14,.09)*threads*(1.-smoothstep(6.,13.,depth))*(1.-night)*.63;
  }
  foam+=.32*smoothstep(.59,.87,w.y)*smoothstep(.54,.74,lace)*(1.-smoothstep(82.,325.,distanceToEye));
 }
 // A bright spilling lip throws off streaky foam down the shore-facing slope.
 if(breaker.z>.005){
  float streak=noise2(vec2(p.x*.68+uTime*.72,p.y*.15)+vec2(r*.2,0.));
  float whitecap=smoothstep(.18,.83,breaker.z+.40*(streak-.50)+.32*(lace-.50));
  foam+=whitecap*(.55+.51*lace);
  base=mix(base,mix(vec3(.10,.46,.44),vec3(.04,.12,.15),night),breaker.z*(1.-whitecap)*.44);
 }
 if(glow>.5){
  vec2 toWater=w.xz-cameraPosition.xz;
  float glints=pow(clamp(.50+.28*r,0.,1.),3.)*.90;
  for(int i=0;i<3;i++){
   vec2 ray=lightSite[i]-cameraPosition.xz;
   float u=clamp(dot(toWater,ray)/max(1.,dot(ray,ray)),0.,1.);
   float streak=exp(-length(toWater-u*ray)/mix(3.,32.,u));
   base+=burst[i]*streak*glints*smoothstep(4.,25.,length(toWater));
  }
 }
 base=mix(base,mix(vec3(.85,.97,.94),vec3(.39,.57,.65),night),clamp(foam+wakeLine,0.,.9));
 base=mix(base,base*vec3(.44,.56,.63)+vec3(.025,.033,.04),storm*.9);
 float offshore=smoothstep(-2.,57.,depth);
 float transmission=mix(.35,.86,offshore)+.12*fres;
 base=mix(base,mix(vec3(.39,.67,.84),vec3(.022,.038,.064),night),smoothstep(220.,1500.,distanceToEye)*.53*(1.-storm));
 float alpha=mix(transmission,.94,clamp(foam+wakeLine,0.,1.));
 gl_FragColor=vec4(base,alpha);
 #include <colorspace_fragment>
 }`});
 // Record the nearest wave over the sand and swimmers. EqualDepth lets the colour pass
 // reuse that silhouette, including the moving shore edge, without discarding fragments again.
 const depthOptions={uniforms,transparent:true,colorWrite:false,depthWrite:true,side:T.DoubleSide,forceSinglePass:true,vertexShader};
 const offshoreDepth=new T.ShaderMaterial({...depthOptions,fragmentShader:"void main(){gl_FragColor=vec4(0.);}"});
 const beachDepth=new T.ShaderMaterial({...depthOptions,fragmentShader:`
   varying vec3 w; varying float depth; uniform float uTime;
   ${waterNoise}
   void main(){if(depth<5. && shoreline(w.xz)< -2.)discard;gl_FragColor=vec4(0.);}
  `});
 const patches=[];
 // At maximum storm strength the swell is below 3.53 m; the breaking surf adds
 // at most 2.71 m. Both passes must keep even crests that cross the frame edge.
 const waveEnvelope=7;
 for(const tile of grid.tiles){
  const geometry=new T.BufferGeometry();
  for(const [name,attribute] of Object.entries(g.attributes))geometry.setAttribute(name,attribute);
  geometry.setIndex(g.index);geometry.setDrawRange(tile.start,tile.count);
  const bounds=new T.Box3(new T.Vector3(tile.minX,-waveEnvelope,tile.minZ),new T.Vector3(tile.maxX,waveEnvelope,tile.maxZ));
  geometry.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
  const depth=new T.Mesh(geometry,tile.minDepth<5?beachDepth:offshoreDepth),water=new T.Mesh(geometry,material);
  depth.renderOrder=-8;water.renderOrder=-7;scene.add(depth,water);
  patches.push({bounds,depth,water});
 }
 const frustum=new T.Frustum(),clip=new T.Matrix4(),lastClip=new T.Matrix4();
 let hasView=false;
 function updateVisibility(camera){
  camera.updateWorldMatrix(true,false);
  scene.updateWorldMatrix(true,false);
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(scene.matrixWorld);
  if(hasView&&lastClip.equals(clip))return;
  frustum.setFromProjectionMatrix(clip);lastClip.copy(clip);hasView=true;
  for(const {bounds,depth,water} of patches){
   const visible=frustum.intersectsBox(bounds);
   depth.visible=water.visible=visible;
  }
 }
 return {...uniforms,updateVisibility};
}
export function skyDome(scene){
 const uniforms={night:{value:0},storm:{value:0},clock:{value:0},cloudMap:{value:cloudMap()}};
 const mat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms,vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 dir;uniform float night,storm,clock;
 ${cloudShader}
 void main(){vec3 d=normalize(dir);float h=max(d.y,0.);
 vec3 day=mix(vec3(.71,.9,1.),vec3(.026,.27,.78),smoothstep(-.11,.59,h));
 vec3 dark=mix(vec3(.026,.039,.067),vec3(.0018,.0045,.018),pow(h,.46));
 float sun=dot(d,normalize(vec3(.56,.32,-.60)));vec3 c=mix(day,dark,night);
 c+=mix(vec3(1.,.78,.39),vec3(.64,.76,.87),night)*(smoothstep(.9996,.99995,sun)+.17*pow(max(sun,0.),130.));
 vec2 st=floor(d.xz/(h+.08)*280.);float star=fract(sin(dot(st,vec2(12.9898,78.233)))*43758.5453);
 c+=night*step(.997,star)*smoothstep(.03,.32,h)*.45;
 c=cloudscape(c,d,clock/14400.,(1.-night)*(1.-storm),0.);
 if(storm>.001){
  vec2 p=d.xz/(.22+h);float cloud=.5+.25*sin(p.x*3.1+p.y*1.7+clock*.09)+.20*sin(p.y*5.3+sin(p.x*4.)-clock*.12);
  vec3 overcast=mix(vec3(.083,.108,.15),vec3(.31,.36,.40),clamp(cloud*.64+(1.-h)*.28,0.,1.));
  c=mix(c,overcast*(1.-.42*night),storm);
 }gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`});
 const sky=new T.Mesh(new T.SphereGeometry(3000,40,24),mat);sky.renderOrder=90;scene.add(sky);return {sky,uniforms};
}
