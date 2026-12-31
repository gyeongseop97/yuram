import * as T from "three";
import {settleSnow} from "./powder.js";
import {roadReturn} from "./road-return.js";

// 노면 도료. 아스팔트 위에 칠한 선은 두께가 없고, 아스팔트의 굵은 골재 결이 도료 위로 비치며,
// 바퀴가 지나는 자리부터 군데군데 닳아 바닥이 드러난다. 블록처럼 솟거나 줄눈이 지지 않는다.
// 모든 도시의 차선·정지선·횡단보도·노면 화살표가 이 재질 한 벌을 함께 쓴다.
//
// - 면은 바닥에 붙여 그리고(polygonOffset) 그림자를 드리우지 않는다. 옆면이 없으므로 두께가 보이지 않는다.
// - 닳은 무늬는 그림 없이 땅의 좌표(x, z)로 셈한다. 그래서 선 조각 사이에 이음매가 없고 uv 도 필요 없다.
// - 멀어지면 고운 결부터 평균값으로 눅여, 달릴 때 자글거리지 않게 한다.
export const roadPaint={white:0xe9e7dc,yellow:0xdfb347,blue:0x3f80bf,red:0xb5483f};

const NOISE=`
  varying vec3 paintWorld;
  uniform vec3 paintLook;
  float paintHash(vec2 p){
    vec3 q=fract(vec3(p.xyx)*.1031);
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float paintNoise(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(paintHash(i),paintHash(i+vec2(1.,0.)),f.x),mix(paintHash(i+vec2(0.,1.)),paintHash(i+vec2(1.,1.)),f.x),f.y);
  }
`;
const WEAR=`
  {
    // 큰 좌표에서도 무늬가 뭉개지지 않게 128 미터마다 되풀이한다(이음매는 무늬가 잘아서 보이지 않는다).
    vec2 paintAt=mod(paintWorld.xz,128.);
    float paintFoot=max(length(dFdx(paintWorld.xz)),length(dFdy(paintWorld.xz)));
    float seeFine=1.-smoothstep(.007,.035,paintFoot),seeWorn=1.-smoothstep(.06,.4,paintFoot);
    // 골재: 1~2 센티미터 알갱이. 도료가 골 사이로 덜 묻어 어둡게 찍힌다.
    float pebble=paintNoise(paintAt*61.)*.6+paintNoise(paintAt*127.+7.3)*.4;
    // 닳은 얼룩: 한 뼘에서 한 걸음쯤 되는 자리.
    float blotch=paintNoise(paintAt*2.7+3.1)*.56+paintNoise(paintAt*9.4+11.7)*.44;
    float pit=smoothstep(.6,.84,pebble)*seeFine;
    float bare=smoothstep(.6,.84,blotch+(pebble-.5)*.22*seeFine)*seeWorn;
    // 멀리서는 닳은 정도의 평균만 남긴다.
    float thin=mix(.08,max(pit*.5,bare*.5),max(seeFine,seeWorn))*paintLook.x;
    diffuseColor.rgb=mix(diffuseColor.rgb*(1.+(pebble-.5)*.16*seeFine),vec3(.082,.086,.09),clamp(thin,0.,1.));
    paintThin=thin;
  }
`;
// 이미 만든 재질에 닳은 도료의 결을 입힌다. wear: 닳은 정도(0 = 갓 칠한 선, 1 = 보통, 1.6 = 많이 닳은 골목).
export function paintWear(material,{wear=1}={}){
  if(material.userData.paint!=null)return material;
  material.userData.paint=wear;
  // 도료 위를 걸어도 발소리는 그 아래 아스팔트의 것이다.
  material.userData.feel??="asphalt";
  const before=Object.hasOwn(material,"onBeforeCompile")?material.onBeforeCompile:null;
  const key=Object.hasOwn(material,"customProgramCacheKey")?material.customProgramCacheKey:before?()=>before.toString():null;
  material.onBeforeCompile=function(shader,renderer){
    before?.call(this,shader,renderer);
    roadReturn(shader,true);
    settleSnow(shader,"paintWorld",".51");
    shader.uniforms.paintLook={value:new T.Vector3(wear,0,0)};
    shader.vertexShader="varying vec3 paintWorld;\n"+shader.vertexShader.replace("#include <project_vertex>",`#include <project_vertex>
      vec4 paintPoint=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        paintPoint=instanceMatrix*paintPoint;
      #endif
      // 도시마다 원점이 수만 미터 떨어져 있다. 그 큰 값을 먼저 128 미터 단위로 접어 두어야 밀리미터 결이 뭉개지지 않는다.
      paintWorld=mat3(modelMatrix)*paintPoint.xyz+mod(modelMatrix[3].xyz,128.);`);
    shader.fragmentShader=NOISE+shader.fragmentShader
      .replace("#include <color_fragment>","#include <color_fragment>\n float paintThin=0.;"+WEAR)
      // 닳은 자리는 아스팔트처럼 거칠고, 도료가 남은 자리는 조금 매끈하다.
      .replace("#include <roughnessmap_fragment>","#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.96,clamp(paintThin,0.,1.));");
  };
  material.customProgramCacheKey=()=>(key?key.call(material)+"/":"")+"paint";
  return material;
}
// 묶어 그리려고 재질을 복제하면 끼워 넣은 셰이더는 따라오지 않는다. 복제본에 다시 입힌다.
export function repaint(material,source){
  const wear=source.userData.paint;
  if(wear==null)return material;
  delete material.userData.paint;
  return paintWear(material,{wear});
}
// 한 색마다 재질 하나를 나눠 쓴다. offset: 바닥에서 띄우는 정도(겹쳐 칠한 도료는 2, 3으로 올린다).
const made=new Map();
export function paintMaterial(color=roadPaint.white,{wear=1,offset=1,vertexColors=false,side=T.FrontSide}={}){
  const tint=new T.Color(color),key=[tint.getHexString(),wear,offset,vertexColors,side].join("/");
  if(!made.has(key)){
    const material=paintWear(new T.MeshStandardMaterial({color:tint,roughness:.8,vertexColors,side,
      polygonOffset:true,polygonOffsetFactor:-offset,polygonOffsetUnits:-offset*2}),{wear});
    made.set(key,material);
    material.addEventListener("dispose",()=>made.delete(key));
  }
  return made.get(key);
}
// 측량한 횡단보도 면(다각형)을 흰 띠 모양으로 나눈다. ring: [{x,z}] (장면 좌표), angle: 띠가 놓인 방향(면에 적힌 값).
// 띠의 자리는 면이 아니라 땅의 좌표로 정한다. 그래서 여러 조각으로 나뉜 횡단보도에서도 띠가 끊기지 않고 이어진다.
export function zebraBands(ring,angle=0,{period=1.32,stripe=.588}={}){
  const c=Math.cos(angle),s=Math.sin(angle);
  // u: 띠를 가로지르는 축, v: 띠를 따라가는 축.
  const local=ring.map(({x,z})=>[x*c+z*s,-x*s+z*c]);
  let low=Infinity,high=-Infinity;
  for(const [u] of local){low=Math.min(low,u);high=Math.max(high,u);}
  // 다각형에서 u 가 limit 보다 큰(above) 쪽 또는 작은 쪽만 남긴다.
  const cut=(polygon,limit,above)=>{
    const kept=[];
    for(let i=0;i<polygon.length;i++){
      const a=polygon[i],b=polygon[(i+1)%polygon.length],first=above?a[0]>=limit:a[0]<=limit,second=above?b[0]>=limit:b[0]<=limit;
      if(first)kept.push(a);
      if(first!==second)kept.push([limit,a[1]+(b[1]-a[1])*(limit-a[0])/(b[0]-a[0])]);
    }
    return kept;
  };
  const bands=[];
  for(let k=Math.floor(low/period);k*period<high;k++){
    const piece=cut(cut(local,k*period,true),k*period+stripe,false);
    if(piece.length<3)continue;
    let twice=0;
    for(let i=0;i<piece.length;i++){const a=piece[i],b=piece[(i+1)%piece.length];twice+=a[0]*b[1]-b[0]*a[1];}
    // 모서리에 걸린 손톱만 한 조각은 칠하지 않는다.
    if(Math.abs(twice)<.12)continue;
    bands.push(piece.map(([u,v])=>({x:u*c-v*s,z:u*s+v*c})));
  }
  return bands;
}
// 평평한 다각형 여러 장을 도료 면 하나로 묶는다. faces: [{points:[{x,z}], y}] (장면 좌표와 높이).
export function paintFaces(faces,material){
  const position=[],index=[];
  for(const {points,y=0} of faces){
    const base=position.length/3;
    for(const {x,z} of points)position.push(x,y,z);
    for(const [a,b,c] of T.ShapeUtils.triangulateShape(points.map(({x,z})=>new T.Vector2(x,z)),[])){
      const p=points[a],q=points[b],r=points[c];
      // 위에서 보이도록 면의 앞을 하늘로 돌린다.
      if((q.z-p.z)*(r.x-p.x)-(q.x-p.x)*(r.z-p.z)<0)index.push(base+a,base+c,base+b);
      else index.push(base+a,base+b,base+c);
    }
  }
  if(!index.length)return null;
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(position,3));
  geometry.setIndex(index);geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,material);
  mesh.name="노면 도료";mesh.receiveShadow=true;
  return mesh;
}
