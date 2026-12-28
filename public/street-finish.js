// Shared packed material tiles: albedo wear, roughness, bare metal. UVs
// stay in model space for moving cars and in street metres for masonry.
import * as T from "three";
import {waterLight} from "./water-shader.js";
const maps=new Map();
function tile(auto){
  if(maps.has(auto))return maps.get(auto);
  let seed=944;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const n=256,data=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const row=y>>5,u=(x+32*(row%2))%64;
    const seam=(y%32<2||u<2),i=(y*n+x)*4;
    const grain=rand(),pits=rand()<.02?34:0;
    const tone=auto?246+grain*8:seam?151:208+((row*7+Math.floor((x+32*(row%2))/64)*13)%33)+grain*13-pits;
    data.set([tone,auto?42+grain*28:seam?246:162+grain*62,0,255],i);
  }
  // Sparse clear coat scuffs or oxidised run-off at a joint.
  for(let j=0;j<32;j++){
    const x=rand()*256|0,y=rand()*256|0,count=3+rand()*29;
    for(let k=0;k<count;k++){
      const u=auto?(x+k)%256:x,v=auto?(y+Math.floor(k*.32))%256:(y+k)%256,i=(v*n+u)*4;
      data[i]=auto?199:163;data[i+1]=234;data[i+2]=auto?165:98;
    }
  }
  const map=new T.DataTexture(data,n,n);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=map.needsUpdate=true;maps.set(auto,map);return map;
}
export function weatherFinish(material,auto=true){
  const before=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+"-wear-"+auto;
  material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    Object.assign(shader.uniforms,{wearMap:{value:tile(auto)},wearTier:waterLight(T).surfaceTier});
    shader.vertexShader="varying vec3 wearPos;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nwearPos=position;");
    shader.fragmentShader="varying vec3 wearPos; uniform sampler2D wearMap; uniform float wearTier;\n"+shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
        float detail=step(.5,wearTier)*(1.-smoothstep(9.,32.,length(vViewPosition)));
        if(detail>0.){
          ${auto?"":"detail*=1.-smoothstep(.6,.92,abs((vec4(normalize(vNormal),0.)*viewMatrix).y));"}
          vec3 p=${auto?"wearPos":"(cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz)"};
          vec2 coord=vec2(p.x+p.z,p.y${auto?"+p.z*.25":""})*${auto?"1.24":".51"};
          vec3 patina=texture2D(wearMap,coord).rgb;
          vec3 oxide=vec3(.52,.22,.07);
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*patina.r+oxide*patina.b*.43,detail);
          roughnessFactor=mix(roughnessFactor,patina.g,.66*detail);
        }`);
  };
  return material;
}
