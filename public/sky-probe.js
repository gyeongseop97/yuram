// Linear equirectangular HDR radiance. Use only the glossy materials,
 // never force every building and blade of grass into an IBL shader.
export const hdrSky={value:null};
export function skyProbe(T){
 let map,signature;
 const n=64,w=n*2;
 return (high,night,dusk)=>{
   if(!high)return;
   const state=night>.64?2:dusk>.32?1:0;
   if(map&&signature===state)return;
   const data=new Uint16Array(w*n*4),h=T.DataUtils.toHalfFloat;
   const tint=[[.24,.47,.92],[.46,.34,.57],[.04,.086,.22]][state];
   const rim=[[1.13,1.32,1.52],[2.65,1.01,.4],[.25,.27,.39]][state];
   const elevation=[.76,.14,.51][state],intensity=[31,15,2.4][state];
   for(let y=0;y<n;y++){
     const lat=Math.PI*((y+.5)/n-.5),up=Math.sin(lat);
     for(let x=0;x<w;x++){
       const lon=((x+.5)/w-.5)*2*Math.PI;
       const d=Math.cos(lat)*Math.cos(lon)*Math.cos(elevation)+up*Math.sin(elevation);
       const glint=intensity*Math.pow(Math.max(0,d),570);
       const band=Math.exp(-Math.abs(up)*3.8);
       const i=(y*w+x)*4;
       for(let c=0;c<3;c++){
         const sky=tint[c]*(1-band)+rim[c]*band;
         data[i+c]=h(up<0?sky*.19:sky+glint*(1-c*.16));
       }
       data[i+3]=h(1);
     }
   }
   const next=new T.DataTexture(data,w,n,T.RGBAFormat,T.HalfFloatType);
   next.wrapS=T.RepeatWrapping;next.colorSpace=T.LinearSRGBColorSpace;
   next.magFilter=next.minFilter=T.LinearFilter;next.needsUpdate=true;
   hdrSky.value=next;map?.dispose();map=next;signature=state;
 };
}

// Wrap the diffuse terminator and add warm transmission at thin, backlit edges.
// Uses the existing shadowed light in view space, without a second skin pass.
export function softTissue(material,thin=false){
 material.customProgramCacheKey=()=>thin?"ear-scatter":"skin-scatter";
 material.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
     #if NUM_DIR_LIGHTS > 0
       vec3 lightDir=directionalLights[0].direction;
       float edge=1.-max(0.,dot(normal,geometryViewDir));
       float through=smoothstep(.05,.86,-dot(normal,lightDir));
       float wrap=max(0.,.36-abs(dot(normal,lightDir)));
       reflectedLight.indirectDiffuse+=diffuseColor.rgb*directionalLights[0].color*
         vec3(.118,.043,.024)*(wrap*.43+through*edge*${thin?"1.":"0.36"});
     #endif`);
 };
 return material;
}