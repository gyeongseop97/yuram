import * as T from "three";
import {waterLight} from "./water-shader.js";

// One seamless, mipmapped height field for all regions. R is wind-packed
// snow, G is the fine crust, and BA is the horizontal normal perturbation.
const layer={value:null};
export function snowTexture(){
  if(layer.value)return layer.value;
  const size=256,n=size*size,depth=new Float32Array(n),grain=new Float32Array(n);
  let seed=52691;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5;
  const ease=t=>t*t*(3-2*t);
  for(let f=4;f<=128;f*=2){
    const grid=Float32Array.from({length:f*f},random);
    const bias=.66*Math.pow(4/f,.57);
    for(let y=0;y<size;y++){
      const fy=y*f/size,j=Math.floor(fy),v=ease(fy-j);
      const r=j*f,s=(j+1)%f*f;
      for(let x=0;x<size;x++){
        const fx=x*f/size,i=Math.floor(fx),u=ease(fx-i),k=(i+1)%f;
        const a=grid[r+i]*(1-u)+grid[r+k]*u,b=grid[s+i]*(1-u)+grid[s+k]*u;
        const d=a+(b-a)*v;
        depth[x+y*size]+=d*bias;
        if(f>=32)grain[x+y*size]+=d*.56;
      }
    }
  }
  const data=new Uint8ClampedArray(n*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const k=x+y*size;
    data[k*4]=128+depth[k]*300;
    data[k*4+1]=128+grain[k]*224+random()*63;
    data[k*4+2]=128+570*(depth[y*size+(x+255)%size]-depth[y*size+(x+1)%size]);
    data[k*4+3]=128+570*(depth[x+(y+255)%size*size]-depth[x+(y+1)%size*size]);
  }
  const map=new T.DataTexture(new Uint8Array(data.buffer),size,size);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.needsUpdate=true;layer.value=map;
  return map;
}

// Attach after the original texture and joints. The material can have both
// grass and asphalt hooks, so install this only once per compiled program.
export function settleSnow(shader,position,retention){
  if(shader.uniforms.powderMap)return;
  const sky=waterLight(T);
  Object.assign(shader.uniforms,{powderMap:layer,powderAmount:sky.surfaceWeather,powderTier:sky.surfaceTier});
  shader.fragmentShader=`
    uniform sampler2D powderMap;
    uniform vec2 powderAmount;
    uniform float powderTier;
    `+shader.fragmentShader.replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
    if(powderAmount.y>.002){
      vec3 powderUp=viewMatrix[1].xyz;
      float top=smoothstep(.49,.87,dot(normal,powderUp));
      vec2 at=${position}.xz;
      vec4 clump=texture2D(powderMap,at*.148);
      float fine=clump.g-.5;
      float drift=clump.r-.5;
      if(powderTier>.5){
        vec2 field=mat2(.8,.6,-.6,.8)*at;
        drift+=.75*(texture2D(powderMap,field*vec2(.053,.036)).r-.5);
        if(powderTier>1.5)fine+=.64*(texture2D(powderMap,field*.627).g-.5);
      }
      float retained=clamp(${retention},.0,1.);
      float depth=powderAmount.y*retained+(.67*drift+.27*fine)*smoothstep(.0,.23,powderAmount.y);
      float coat=top*smoothstep(.19,.415,depth);
      float lip=smoothstep(.24,.46,depth);
      vec3 cold=mix(vec3(.332,.455,.578),vec3(.829,.886,.943),lip);
      float lightness=clamp(.908+.24*drift+.174*fine+.056*clump.b,.68,1.18);
      diffuseColor.rgb=mix(diffuseColor.rgb,cold*lightness,coat);
      roughnessFactor=mix(roughnessFactor,.935-.11*fine,coat);
      vec2 slope=(clump.ba-.5)*(.48+.67*(1.-lip));
      vec3 raised=normalize(mat3(viewMatrix)*vec3(slope.x,1.,slope.y));
      normal=normalize(mix(normal,raised,coat*.88));
    }`);
}
