// Reused across species and seasons. A single wrapping intensity map
// gives the overlapping leaf clusters their lit and shaded sides.
const patterns=new WeakMap();
function foliagePattern(T){
  if(patterns.has(T))return patterns.get(T);
  const n=256,mask=n-1,data=new Uint8Array(n*n);
  data.fill(118);
  let state=351;
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<3700;i++){
    const x=Math.floor(rand()*n),y=Math.floor(rand()*n),a=rand()*Math.PI;
    const cs=Math.cos(a),sn=Math.sin(a),r=3+rand()*6,l=Math.ceil(r);
    const grey=61+rand()*128;
    for(let j=-l;j<=l;j++)for(let k=-l;k<=l;k++){
      const u=(k*cs+j*sn)/r,v=(j*cs-k*sn)/r;
      if(u*u+Math.abs(v)*1.92>1)continue;
      data[((j+y)&mask)*n+((k+x)&mask)]=Math.max(18,Math.min(245,grey+(v<0?22:-22)-j*2));
    }
  }
  const map=new T.DataTexture(data,n,n,T.RedFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;patterns.set(T,map);return map;
}

export function leafDetail(T,shader){
  shader.uniforms.leafPattern={value:foliagePattern(T)};
  shader.vertexShader="varying vec3 leafCoord;\n"+shader.vertexShader.replace("#include <project_vertex>",`
    #include <project_vertex>
    vec4 spot=vec4(transformed,1.);
    #ifdef USE_INSTANCING
      spot=instanceMatrix*spot;
    #endif
    spot=modelMatrix*spot;
    leafCoord=vec3(spot.xz*vec2(.57,.62)+spot.y*vec2(.362,-.57),-mvPosition.z);
  `);
  shader.fragmentShader="uniform sampler2D leafPattern;\nvarying vec3 leafCoord;\n"+shader.fragmentShader.replace(
    "#include <color_fragment>",`#include <color_fragment>
      float lightPatch=texture2D(leafPattern,leafCoord.xy).r-.49;
      diffuseColor.rgb*=1.+lightPatch*(1.-smoothstep(12.,50.,leafCoord.z))*.91;`);
}

export function shadeCrown(T,material){
  material.onBeforeCompile=shader=>leafDetail(T,shader);
  material.customProgramCacheKey=()=>"crown-pigment";
}
