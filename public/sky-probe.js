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

// Use the existing view vector and lit fabric, with a narrow view-dependent
// sheen on the fibres. It falls away at a distance and adds no texture reads.
export function fibresFinish(material,hair=false){
  material.customProgramCacheKey=()=>hair?"strand-sheen-v1":"thread-sheen-v1";
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
      {
        float closeUp=1.-smoothstep(4.,14.,vViewPosition.z);
        float edge=1.-clamp(dot(geometryViewDir,normal),0.,1.);
        vec3 fibreLight=reflectedLight.indirectDiffuse+reflectedLight.directDiffuse*.32;
        float velvet=edge*edge*(.65+.35*edge)*closeUp;
        ${hair?`
        // Broader band across the crown, with the original UV strand pattern.
        float band=1.-smoothstep(.018,.29,abs(dot(normal,viewMatrix[1].xyz)-.41));
        vec3 lustre=vec3(.097,.077,.066)*band*band*closeUp;
        reflectedLight.indirectSpecular+=sqrt(max(vec3(0.),fibreLight))*(lustre+vec3(.105,.117,.14)*velvet);
        `:`
        reflectedLight.indirectDiffuse+=(.24*fibreLight+.033*sqrt(max(fibreLight,vec3(0.))))*velvet;
        `}
      }`);
  };
  return material;
}

// Wrap the diffuse terminator and add warm transmission at thin, backlit edges.
// Uses the existing shadowed light in view space, without a second skin pass.
export function softTissue(material,thin=false){
 material.customProgramCacheKey=()=>thin?"ear-scatter":"skin-scatter";
 material.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader.replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
     #if NUM_DIR_LIGHTS > 0
       vec3 lightDir=directionalLights[0].direction;
       float edge=1.-clamp(dot(normal,geometryViewDir),0.,1.);
       // A cool skylight fill keeps backlit skin readable below the hairline.
       float fresnel=edge*edge*(1.-smoothstep(4.,12.,vViewPosition.z));
       reflectedLight.indirectDiffuse+=reflectedLight.indirectDiffuse*vec3(.135,.158,.19)*fresnel;
       float through=smoothstep(.05,.86,-dot(normal,lightDir));
       float wrap=max(0.,.36-abs(dot(normal,lightDir)));
       reflectedLight.indirectDiffuse+=diffuseColor.rgb*directionalLights[0].color*
         vec3(.118,.043,.024)*(wrap*.43+through*edge*${thin?"1.":"0.36"});
     #endif`);
 };
 return material;
}