import {cloudLighting} from "./travel-sky.js";
import {hdrSky} from "./sky-probe.js";
import * as T from "three";
import {waterLight} from "./water-shader.js";

// 차체·유리·금속처럼 매끈한 면의 공용 마감.
// 매끈한 면에는 그날의 하늘이 비친다. 물과 같은 하늘 값(waterLight)을 읽으므로 노을과 밤, 흐린 날이
// 그대로 따라온다. 하늘 색은 수식으로 구하고 고품질의 매끄러운 면만 공용 구름 텍스처를 더 읽는다.
//   sheen(material,options)   이미 만든 표준 재질에 하늘 비침을 더한다.
//   paint(color,options)      자동차·버스의 도장.
//   metal(color,options)      난간·기둥·휠 같은 금속.
//   glazing(material,options) 비쳐 보이는 유리: 속은 비치고, 하늘과 햇빛은 또렷하게 남는다.
//   pane(color,options)       건물 창유리: 속이 들여다보이지 않는 어두운 유리.
//   resheen(material,source)  재질을 복제했을 때 원본의 마감을 다시 입힌다(셰이더 고리는 복제되지 않는다).
const REFLECTION=`
  ${cloudLighting}
  uniform float coatTier;
  uniform sampler2D coatCloud;
  vec3 reflectedSky(vec3 sky,vec3 ray,float blur,float sunward,float drift,float dusk){
    if(coatTier>1.5&&ray.y>.0&&ray.y<.77&&blur<.46){
      vec2 uv=vec2(atan(ray.z,ray.x)*.15915494+drift,ray.y/.77);
      vec3 data=textureLod(coatCloud,uv,1.4+blur*5.).rgb;
      vec4 bank=bankLight(data,ray.y,sunward,dusk);
      sky=mix(sky,bank.rgb,bank.a*.84*(1.-smoothstep(.22,.46,blur)));
    }
    return sky;
  }`;
const SKY=`
  uniform vec3 skyLow,skyHigh,skyGlow,solar,skyState;
  uniform vec4 sheenLook;   // x: 세기, y: 정면에서 비치는 몫, z: 바깥 빛이 닿는 정도(실내 0), w: 유리판의 일렁임
  vec3 sheenSky(vec3 d,float blur){
    // 거친 면일수록 지평선이 넓게 번진다.
    float spread=.04+blur*.5;
    vec3 sky=mix(skyLow,skyHigh,smoothstep(-.06,.54+blur*.4,d.y));
    float sunward=max(0.,dot(d,solar));sunward*=sunward;
    float glow=(1.-smoothstep(.0,.35+blur*.3,abs(d.y)))*(.29+.71*sunward);
    sky=mix(sky,skyGlow,skyState.x*glow*.79);
    #ifdef YURAM_SKY_GLASS
      sky=reflectedSky(sky,d,blur,sunward,skyState.y,skyState.x);
    #endif
    // 지평선 아래에는 땅이 비친다: 하늘빛을 받은 길의 어두운 색.
    // 지평선 바로 위에는 건물과 나무가 서 있어, 하늘은 그 위에서부터 밝아진다.
    vec3 land=skyLow*vec3(.30,.29,.27);
    sky=mix(land*1.45,sky,smoothstep(.0,.2+blur*.3,d.y)*.62+.38);
    return mix(land,sky,smoothstep(-spread,spread,d.y));
  }`;
// A thin dielectric coat. Reflections depend on the viewing ray, never on the
// car's translation. Reuse the sky panorama instead of rendering six cube faces.
const COAT=`
  uniform vec3 coatSun,coatTint;
  uniform sampler2D coatPanorama;
  vec3 coatLight(vec3 ray, float facing,float rough){
    float polish=1.-smoothstep(.30,.69,rough);
    vec3 sky=sheenSky(ray,.035);
    float v=ray.y;
    if(coatTier>1.5){
      float az=atan(ray.z,ray.x)-atan(coatSun.z,coatSun.x);
      vec2 uv=vec2(az*.15915494+.5,asin(clamp(v,-1.,1.))*.31830989+.5);
      vec3 hdr=texture2D(coatPanorama,uv).rgb;
      sky=mix(sky,hdr,.24*polish);
    }
    float horizon=1.-smoothstep(.008,.11+rough*.12,abs(v-.055));
    sky*=1.-horizon*.57;
    float rim=pow(1.-facing,4.);
    float sun=pow(clamp(dot(ray,coatSun),0.,1.),95.);
    return polish*(sky*(.062+.29*rim)+coatTint*sun*.35);
  }`;
const SHINE=`#include <lights_fragment_end>
  {
    float sheenFacing=clamp(dot(normal,geometryViewDir),0.,1.);
    vec3 sheenRay=normalize((vec4(reflect(-geometryViewDir,normal),0.)*viewMatrix).xyz);
    SHEEN_RIPPLE
    vec3 sheenFront=max(material.specularColor,vec3(sheenLook.y));
    vec3 sheenShare=sheenFront+(max(vec3(1.-material.roughness),sheenFront)-sheenFront)*pow(1.-sheenFacing,5.);
    reflectedLight.indirectSpecular+=sheenSky(sheenRay,material.roughness)*sheenShare*(sheenLook.x*sheenLook.z*(1.-.55*material.roughness)*SHEEN_MASK);
  }`;
// 큰 유리면은 판마다 아주 조금씩 기울어 있어, 같은 하늘도 창마다 다르게 비친다.
const RIPPLE=`vec3 sheenAt=(vec4(-vViewPosition-viewMatrix[3].xyz,0.)*viewMatrix).xyz;
    sheenRay.y+=sheenLook.w*(sin(sheenAt.x*.83+sheenAt.z*.71+sheenAt.y*1.13)+.6*sin(sheenAt.x*.31-sheenAt.z*.37+sheenAt.y*.47+1.7));
    sheenRay=normalize(sheenRay);`;
// 유리는 속이 비치는 만큼만 몸빛을 내고, 비친 하늘과 햇빛은 줄이지 않는다(미리 곱한 알파).
const GLASS_OUT=`
  float glassCover=clamp(diffuseColor.a+dot(totalSpecular,vec3(.2126,.7152,.0722))*1.1,0.,1.);
  gl_FragColor=vec4(totalDiffuse*diffuseColor.a+totalSpecular+totalEmissiveRadiance,glassCover);`;
const GLASS_FOG=`
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      float fogFactor=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
    #else
      float fogFactor=smoothstep(fogNear,fogFar,vFogDepth);
    #endif
    gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*gl_FragColor.a,fogFactor);
  #endif`;

// 바깥 빛이 닿는 정도. 실내에서는 하늘이 비치지 않아야 하므로 월드가 낮춘다.
const outdoors={value:1};
const looks=new Set();
export function sheenLevel(value){
  if(outdoors.value===value)return;
  outdoors.value=value;
  for(const look of looks)look.z=value;
}

// mask: 그림 한 장에 벽과 유리가 함께 그려진 재질에서 유리인 자리를 고르는 GLSL 문장. sheenMask(0~1)에 값을 넣는다.
//       그 자리는 gloss 만큼 매끈해지고 depth 만큼 어둡게 가라앉는다. vMapUv 와 sampledDiffuseColor 를 쓸 수 있다.
export function sheen(material,{strength=1,front=.1,glass=false,ripple=0,mask=null,gloss=.14,depth=1,coat=false}={}){
  if(material.userData.sheen)return material;
  material.userData.sheen=[strength,front,glass,ripple,mask,gloss,depth,coat];
  const look=new T.Vector4(strength,front,outdoors.value,ripple);
  looks.add(look);
  const before=Object.hasOwn(material,"onBeforeCompile")?material.onBeforeCompile:null;
  const key=Object.hasOwn(material,"customProgramCacheKey")?material.customProgramCacheKey:before?()=>before.toString():null;
  material.onBeforeCompile=function(shader,renderer){
    before?.call(this,shader,renderer);
    const light=waterLight(T);
    Object.assign(shader.uniforms,{skyLow:light.skyLow,skyHigh:light.skyHigh,skyGlow:light.skyGlow,solar:light.solar,
      skyState:light.skyState,sheenLook:{value:look}});
    const reflective=coat||glass||mask||ripple;
    if(reflective)Object.assign(shader.uniforms,{coatTier:light.surfaceTier,coatCloud:light.cloudMap,skyWeather:light.skyWeather});
    if(coat)Object.assign(shader.uniforms,{coatPanorama:hdrSky,coatTint:light.sunTint,coatSun:light.sunDir});
    const shine=coat?SHINE.replace("SHEEN_RIPPLE","SHEEN_RIPPLE\n    reflectedLight.indirectSpecular+=coatLight(sheenRay,sheenFacing,material.roughness)*sheenLook.z;"):SHINE;
    let fragment=shader.fragmentShader.replace("#include <common>","#include <common>\n"+(reflective?"#define YURAM_SKY_GLASS\n"+REFLECTION:"")+SKY+(coat?COAT:""))
      .replace("#include <lights_fragment_end>",shine.replace("SHEEN_RIPPLE",ripple?RIPPLE:"").replace("SHEEN_MASK",mask?"sheenMask":"1."));
    if(mask)fragment=fragment.replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
      float sheenMask=1.;
      {${mask}}
      sheenMask=clamp(sheenMask,0.,1.);
      roughnessFactor=mix(roughnessFactor,${gloss.toFixed(3)},sheenMask);
      diffuseColor.rgb*=mix(1.,${depth.toFixed(3)},sheenMask);`);
    if(glass)fragment=fragment.replace("#include <opaque_fragment>",GLASS_OUT).replace("#include <premultiplied_alpha_fragment>","")
      .replace("#include <fog_fragment>",GLASS_FOG);
    shader.fragmentShader=fragment;
  };
  material.customProgramCacheKey=()=>(key?key.call(material)+"/":"")+"sheen"+(coat?"-coat":"")+(glass?"-glass":"")+(ripple?"-ripple":"")+(mask?"-"+mask+gloss+"/"+depth:"");
  material.addEventListener("dispose",()=>looks.delete(look));
  return material;
}
export function resheen(material,source){
  const look=source.userData.sheen;
  if(!look)return material;
  delete material.userData.sheen;
  const options={strength:look[0],front:look[1],ripple:look[3],mask:look[4],gloss:look[5],depth:look[6],coat:look[7]};
  return look[2]?glazing(material,options):sheen(material,options);
}

const paints=new Map(),metals=new Map(),panes=new Map();
// 도장: 색마다 한 벌을 함께 쓴다.
export function paint(color,{roughness=.3,metalness=.18,strength=1,front=.1}={}){
  const key=[color,roughness,metalness,strength,front].join("/");
  if(!paints.has(key))paints.set(key,sheen(new T.MeshStandardMaterial({color,roughness,metalness}),{strength,front,coat:true}));
  return paints.get(key);
}
export function metal(color,{roughness=.38,metalness=.82,strength=1}={}){
  const key=[color,roughness,metalness,strength].join("/");
  if(!metals.has(key))metals.set(key,sheen(new T.MeshStandardMaterial({color,roughness,metalness}),{strength,front:.04}));
  return metals.get(key);
}
export function glazing(material,{strength=1,front=.075,ripple=0,coat=false}={}){
  material.transparent=true;material.premultipliedAlpha=true;material.depthWrite=false;
  material.roughness=Math.min(material.roughness,.1);material.metalness=0;
  return sheen(material,{strength,front,ripple,glass:true,coat});
}
// 건물 창유리. 낮에는 안이 어둡게 가라앉고(depth) 그 위에 하늘이 비친다.
export function pane(color,{roughness=.14,strength=1,front=.24,ripple=.045,depth=.68}={}){
  const key=[color,roughness,strength,front,ripple,depth].join("/");
  if(!panes.has(key)){
    const material=new T.MeshStandardMaterial({color,roughness,metalness:0});
    material.color.multiplyScalar(depth);
    panes.set(key,sheen(material,{strength,front,ripple}));
  }
  return panes.get(key);
}
// 창 한 칸이 그림 한 장(또는 그 몇 분의 일)에 그려진 외벽에서, 유리가 놓인 네모 칸을 고르는 mask 문장.
// rect 는 그림 좌표 [왼쪽, 아래, 오른쪽, 위](0~1), repeat 는 그림 한 장에 든 창의 수. 멀어져 창이 점이 되면 평균값으로 녹는다.
export function paneCells([left,bottom,right,top],repeat=1){
  const f=value=>value.toFixed(4),share=(right-left)*(top-bottom);
  return `vec2 cellAt=fract(vMapUv*${f(repeat)}),cellW=fwidth(vMapUv*${f(repeat)})+1e-5;
    vec2 cellIn=smoothstep(vec2(${f(left)},${f(bottom)})-cellW,vec2(${f(left)},${f(bottom)})+cellW,cellAt)*
      (1.-smoothstep(vec2(${f(right)},${f(top)})-cellW,vec2(${f(right)},${f(top)})+cellW,cellAt));
    sheenMask=mix(cellIn.x*cellIn.y,${f(share)},clamp(max(cellW.x,cellW.y)*2.5,0.,1.));`;
}
// 이미 만든 창 재질(인스턴스 색을 쓰는 창 등)을 창유리로 바꾼다.
export function paneFinish(material,{roughness=.14,strength=1,front=.24,ripple=.045,depth=.68}={}){
  material.roughness=roughness;material.metalness=0;material.color.multiplyScalar(depth);
  return sheen(material,{strength,front,ripple});
}
