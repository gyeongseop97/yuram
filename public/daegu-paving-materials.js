import {settleSnow} from "./powder.js";
import * as T from "three";
import {roadReturn} from "./road-return.js";
import {waterLight} from "./water-shader.js";

// Keep wet patches fixed on the road when the camera or a vehicle moves.
// The terrain atlas marks asphalt separately from grass and painted lanes.
export function wetAsphalt(material,mask="1.",tireMask="0."){
  const before=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+"-rain-"+mask+"-"+tireMask;
  material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    const light=waterLight(T);
    roadReturn(shader);
    Object.assign(shader.uniforms,{streetTime:light.streetTime,streetMap:light.mirrorMap,streetMatrix:light.mirrorMatrix,streetPlane:light.mirrorPlane,roadTier:light.surfaceTier,roadSurface:light.surfaceWeather,roadRain:light.breeze,roadHorizon:light.skyLow,
      roadZenith:light.skyHigh,roadLight:light.sunDir,roadTint:light.sunTint});
    shader.fragmentShader=`
      uniform vec2 roadSurface;
      uniform vec4 roadRain;
      uniform sampler2D streetMap;
      uniform mat4 streetMatrix;
      uniform vec3 streetPlane;
      uniform float roadTier,streetTime;
      uniform vec3 roadHorizon,roadZenith,roadLight,roadTint;
      `+shader.fragmentShader.replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
      float roadMask=clamp(${mask},0.,1.);
      float damp=roadSurface.x*roadMask;
      float film=0.;
      vec3 groundPoint=cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz;
      damp*=1.-smoothstep(.03,.85,roadSurface.y);
      if(damp>.001&&roadTier<.5)diffuseColor.rgb*=1.-damp*.32;
      else if(damp>.001){
        vec2 street=groundPoint.xz;
        float grit=clamp((diffuseColor.g-.115)*4.,-.28,.28);
        float pools=sin(dot(street,vec2(.86,.47)))+.63*sin(dot(street,vec2(-1.28,1.41)))
          +.44*sin(dot(street,vec2(2.87,1.15)))+.26*sin(dot(street,vec2(4.7,-6.7)))-grit;
        film=damp*(.58+.59*smoothstep(.06,1.23,pools))*(1.-grit)*(1.-smoothstep(38.,132.,length(vViewPosition)));
        diffuseColor.rgb*=1.-damp*.32-film*.18;
        roughnessFactor=mix(roughnessFactor,.12,min(1.,film*1.23));
      }`).replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
      if(film>.001){
        vec3 ray=(vec4(reflect(-geometryViewDir,normal),0.)*viewMatrix).xyz;
        // Subtle expanding rings in nearby puddles, anchored in world space.
        if(roadRain.w>.03&&roadTier>1.5&&film>.22&&length(vViewPosition)<23.){
          vec2 tile=groundPoint.xz*2.6;
          vec2 seed=fract(sin(mod(floor(tile),173.)*vec2(31.7,21.9)+floor(tile.yx)*.17)*143.71);
          vec2 local=fract(tile)-.31-.38*seed;
          float age=fract(streetTime*1.83+seed.x+seed.y);
          float ring=1.-smoothstep(.008,.051,abs(length(local)-.29*age));
          float fall=ring*(1.-age)*smoothstep(.22,.65,film)*(1.-smoothstep(10.,23.,length(vViewPosition)));
          ray.xz+=local*fall*.84;
          reflectedLight.indirectSpecular+=vec3(.17,.21,.25)*fall;
        }
        float angle=1.-clamp(dot(geometryViewDir,normal),0.,1.);
        vec3 sky=mix(roadHorizon,roadZenith,smoothstep(.04,.67,ray.y));
        float highlight=pow(clamp(dot(ray,roadLight),0.,1.),72.);
        reflectedLight.indirectSpecular+=film*(sky*(.02+.25*angle*angle*angle)+roadTint*highlight*.83);
        float weight=streetPlane.y*(1.-smoothstep(.25,2.1,abs(groundPoint.y-streetPlane.x)));
        if(roadTier>1.5&&weight>.001){
          vec4 projected=streetMatrix*vec4(groundPoint,1.);
          vec2 uv=projected.xy/max(.001,projected.w);
          vec2 border=min(uv,1.-uv);
          weight*=smoothstep(0.,.045,min(border.x,border.y))*step(.01,projected.w);
          // Water gathers in the aggregate. Distort in street metres, not screen coordinates.
          vec2 ripple=sin(groundPoint.xz*34.+groundPoint.zx*14.)+sin(groundPoint.zx*47.);
          uv+=ripple*vec2(.00078,.00235);
          vec2 blur=vec2(.0011,.013);
          vec3 mirror=texture2D(streetMap,uv).rgb*.54+.23*(texture2D(streetMap,uv+blur).rgb+texture2D(streetMap,uv-blur).rgb);
          float coat=weight*smoothstep(.02,.55,film)*(.34+.63*angle);
          float streak=clamp(max(mirror.r,max(mirror.g,mirror.b))-.32,0.,1.);
          mirror*=1.+streak*.78;
          reflectedLight.indirectSpecular+=min(vec3(4.),mirror)*coat;
          reflectedLight.indirectDiffuse*=1.-coat*.62;
        }
      }`);
    settleSnow(shader,"groundPoint","1.-.32*roadMask-.35*"+tireMask);
  };
  return material;
}


// A repeat is measured in metres. Keep the stone courses aligned to the
// path, and the asphalt stationary in the same coordinates as the terrain.
export const pavingMeters={walk:4.8,curb:1.2,street:12};
const size=512,samples=new Map();
function random(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
}

// Interpolate a periodic lattice. Opposite edges meet at every octave,
// including the slow weathering that spans several stone blocks.
function layer(field,step,amount,rand){
  const cells=size/step,stride=cells+1,grid=new Float32Array(stride*stride);
  for(let j=0;j<cells;j++){
    for(let i=0;i<cells;i++)grid[j*stride+i]=(rand()-.5)*amount;
    grid[j*stride+cells]=grid[j*stride];
  }
  grid.copyWithin(cells*stride,0,stride);
  const frac=new Float32Array(step);
  for(let i=0;i<step;i++){
    const t=(i+.5)/step;frac[i]=t*t*(3-2*t);
  }
  for(let y=0;y<size;y++){
    const row=Math.floor(y/step)*stride,t=frac[y%step];
    for(let i=0;i<cells;i++){
      const j=row+i,k=j+stride;
      const l=grid[j]+t*(grid[k]-grid[j]),r=grid[j+1]+t*(grid[k+1]-grid[j+1]);
      const start=y*size+i*step;
      for(let u=0;u<step;u++)field[start+u]+=l+(r-l)*frac[u];
    }
  }
}

function asphalt(data,field,rand){
  layer(field,128,11,rand);
  layer(field,32,7,rand);
  layer(field,8,6,rand);
  // Worn aggregate and a darker tar seam around old maintenance patches.
  // Stay well inside the repeat and feather both ends into the existing grain.
  for(const [cx,cy,w,h,slope] of [[108,361,52,17,-.13],[356,81,24,46,.08],[293,259,29,12,.23]]){
    for(let y=-h-6;y<=h+6;y++)for(let x=-w-13;x<=w+13;x++){
      const i=(cy+y)*size+cx+x;
      const edge=Math.min(w-Math.abs(x+slope*y),h-Math.abs(y-slope*x*.38))+field[i]*.32;
      const lip=Math.max(0,1-Math.abs(edge)/2.25);
      field[i]+=Math.max(0,Math.min(1,edge*.22))*(cy===81?5.4:-5.1)-lip*9;
    }
  }
  // Short tar repairs, rough at the aggregate scale. Wrap the ends and
  // soften the edges so the lines disappear cleanly in smaller mip levels.
  for(const [x,z,angle,length] of [[53,170,-.83,51],[410,302,2.35,39],[495,429,.4,66]]){
    let u=x,v=z,turn=angle;
    for(let i=0;i<length;i++){
      turn+=.22*(angle-turn)+.59*(rand()-.5);
      u+=Math.cos(turn)+rand()-.5;v+=Math.sin(turn)+rand()-.5;
      const strength=9+rand()*12;
      for(let j=Math.floor(v);j<=v+1;j++)for(let k=Math.floor(u);k<=u+1;k++){
        const index=((j+size)%size)*size+(k+size)%size;
        field[index]-=strength*(1-Math.abs(j-v))*(1-Math.abs(k-u));
      }
    }
  }
  for(let i=0;i<field.length;i++){
    const chip=rand(),fleck=chip<.05?-15:chip>.938?19:0;
    const gray=94+field[i]+(rand()-rand())*22+fleck;
    const tint=(rand()-.5)*5,p=i*4;
    data[p]=gray-6+tint;data[p+1]=gray;data[p+2]=gray+5-tint;data[p+3]=255;
  }
}

function stone(data,field,rand,curb){
  layer(field,64,9,rand);layer(field,16,6,rand);
  if(curb)layer(field,2,23,rand);
  const shade=new Float32Array(128),heat=new Float32Array(128);
  for(let i=0;i<128;i++){
    shade[i]=(rand()-.5)*21;heat[i]=(rand()-.5)*9;
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    // 600 x 300 mm, half-bonded. The granite kerb has only a vertical
    // joint, so wrapping a narrow strip over its nose leaves it continuous.
    const row=y>>5,u=curb?x:(x+(row&1)*32)&511;
    const slab=row*8+(u>>6),du=curb?u:u&63,dv=y&31;
    const near=curb?du:Math.min(du,dv),far=curb?511-du:Math.min(63-du,31-dv);
    const border=Math.min(near,far),joint=curb?4:1,bevel=curb?6:2;
    const mineral=rand(),i=y*size+x,p=i*4;
    let gray=(curb?180:195+shade[slab])+field[i]+(rand()-rand())*(curb?29:12);
    if(border<joint)gray-=(curb?107:49)+rand()*12;
    else if(border<joint+bevel)gray+=(near<far?23:-16)*(1-(border-joint)/bevel);
    else if(mineral<.04)gray-=curb?36:12;
    else if(mineral>.953)gray+=curb?31:9;
    const warmth=curb?-2:heat[slab]+7;
    data[p]=gray+warmth*.72;data[p+1]=gray;data[p+2]=gray-warmth*1.31;data[p+3]=255;
  }
}

// The top of the kerb atlas is a slotted cast-iron gutter inlet. Share
// the granite material for these details so they add no draw calls.
function grate(data){
  for(let y=4;y<164;y++)for(let x=4;x<508;x++){
    const i=(y*size+x)*4,noise=(data[i+1]-180)*.24;
    const inset=Math.min(y-8,159-y,x-8,503-x),bar=(x-16)%30;
    let gray=88+noise;
    if(inset<3)gray=35;
    else if(inset<7)gray=144;
    else if(inset>=16&&Math.abs(y-83)>6&&bar>=5&&bar<23)gray=26+noise;
    else if(bar<4||Math.abs(y-83)<3)gray=130+noise;
    data[i]=gray-4;data[i+1]=gray;data[i+2]=gray+3;
  }
}

export function pavingCanvas(kind){
  if(samples.has(kind))return samples.get(kind);
  const canvas=document.createElement("canvas");canvas.width=canvas.height=size;
  const g=canvas.getContext("2d"),image=g.createImageData(size,size);
  const field=new Float32Array(size*size),rand=random(11743);
  if(kind==="street")asphalt(image.data,field,rand);
  else stone(image.data,field,rand,kind==="curb");
  if(kind==="curb")grate(image.data);
  g.putImageData(image,0,0);samples.set(kind,canvas);
  return canvas;
}

// The coarse map still carries road colour and markings at every quality.
// Use integral repeats of each prefiltered sample per 144 m terrain tile.
export function pavingSwatch(kind){
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=kind==="street"?96:48;
  const g=canvas.getContext("2d");
  g.imageSmoothingQuality="high";
  g.drawImage(pavingCanvas(kind),0,0,canvas.width,canvas.height);
  return canvas;
}

let aggregate;
export function asphaltMap(){
  if(!aggregate){
    aggregate=new T.CanvasTexture(pavingCanvas("street"));
    aggregate.colorSpace=T.SRGBColorSpace;
    aggregate.wrapS=aggregate.wrapT=T.RepeatWrapping;
    aggregate.anisotropy=8;
    // 발소리를 고를 때 읽는 바닥 종류.
    aggregate.userData.feel="asphalt";
  }
  return aggregate;
}
export function roadGrain(material,tileSize){
  asphaltMap();
  const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
  const repeats=(tileSize/pavingMeters.street).toFixed(5);
  // Downtown has a separate joint shader. Keep its program cache key
  // distinct, and let subsequent markings cover our pavement tag.
  material.customProgramCacheKey=()=>key+"-daegu-asphalt-"+repeats;
  material.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer);
    shader.uniforms.dgAggregate={value:aggregate};
    shader.fragmentShader="uniform sampler2D dgAggregate;\n"+shader.fragmentShader.replace(
      "#include <map_fragment>",`#include <map_fragment>
      vec2 roadUV=vMapUv*${repeats};
      vec2 footprint=fwidth(roadUV);
      // 드러난 아스팔트는 알파 .75, 또렷한 차선이 지나는 자리는 그보다 7% 낮은 .70 이다. 둘 다 아스팔트다.
      float isAsphalt=1.-smoothstep(.05,.09,abs(diffuseColor.a-.72));
      float grain=isAsphalt*(1.-smoothstep(.004,.017,max(footprint.x,footprint.y)));
      vec3 aggregateColour=texture2D(dgAggregate,roadUV).rgb;
      // The baked road swatch averages about .112 linear green. Darker
      // wheel paths retain less fresh snow than the shoulder between them.
      float wheelPath=isAsphalt*(1.-smoothstep(.074,.104,diffuseColor.g));
      diffuseColor.rgb=mix(diffuseColor.rgb,aggregateColour*(1.-.19*wheelPath),grain*.8);
      // 그림에 구운 차선(알파 .62)에는 아스팔트의 골재 결이 비친다: 골 사이로 도료가 덜 묻어 어둡다.
      float isPaint=(1.-smoothstep(.02,.07,abs(diffuseColor.a-.62)))*(1.-smoothstep(.004,.017,max(footprint.x,footprint.y)))
        *smoothstep(.2,.34,dot(diffuseColor.rgb,vec3(.3333)));
      float pebble=dot(aggregateColour,vec3(.3333));
      diffuseColor.rgb*=mix(1.,clamp(.62+pebble*2.6,.66,1.1),isPaint);
    `);
  };
  wetAsphalt(material,"max(isAsphalt,.57*(1.-smoothstep(.028,.098,diffuseColor.g-max(diffuseColor.r,diffuseColor.b))))","wheelPath");
}
