import * as T from "three";
import {settleSnow} from "./powder.js";
import {waterLight} from "./water-shader.js";
import {paintGround} from "./ground-painter.js";

// 발밑의 땅과 포장. 풀은 풀답게, 흙은 흙답게, 판석은 판석답게 보이도록 종류마다 결 그림 한 장과 요철 그림 한 장을 입힌다.
// 모든 도시가 이 한 벌을 함께 쓴다.
//
// - 재질의 색은 그대로 둔다. 그림은 그 색 둘레의 밝고 어두운 결만 더하므로(평균이 1 이 되게 맞춘다)
//   지금까지 쓰던 구역별 색이 그대로 평균색이 된다.
// - 그림은 메시의 uv 가 아니라 땅의 좌표(x, z)를 따라 깔린다. 그래서 이웃한 조각 사이에 이음매가 없고, 어디서나 크기가 같으며,
//   uv 가 없는 땅이나 월드가 한데 묶어 버린 땅에도 그대로 입혀진다. 옆면(계단 챌판, 화단 턱)에는 옆에서 본 좌표로 깐다.
// - 같은 그림이 되풀이되는 것이 눈에 띄지 않도록, 수십 미터 너비의 얼룩을 따로 곱하고 돌 한 장 한 장의 밝기도 조금씩 달리한다.
// - 그림은 처음 쓰일 때 워커가 그린다(워커를 못 쓰면 본 스레드에서 틈틈이). 다 그려질 때까지는 재질 색만 보인다.
//
// 종류: 어떤 그림을, 몇 미터 너비로 깔고, 얼룩(patch)과 요철(relief)을 얼마나 줄지.
//  far  풀·흙처럼 결이 고운 땅은 멀리서 같은 그림을 넓게 깐 것을 섞는다(그 비율).
//  bond 돌 한 장의 [너비, 높이(미터), 줄마다 어긋나는 비율, 장마다 밝기가 달라지는 폭]. 그림의 칸 나눔과 같아야 한다.
//  soft 결의 세기(1 이 그림 그대로). 잔디처럼 가까이서만 잎이 보여야 하는 땅은 조금 눅인다.
//  feel 밟았을 때의 느낌(발소리).
const kinds={
  lawn:{picture:"grass",span:2.3,patch:.44,relief:.57,far:.54,soft:.89,feel:"grass"},   // 깎은 잔디
  meadow:{picture:"grass",span:4.1,patch:.54,relief:.76,far:.64,soft:.96,feel:"grass"},  // 길게 자란 풀밭, 언덕
  earth:{picture:"earth",span:3,patch:.26,relief:.8,far:.5,feel:"earth"},        // 다져진 흙길, 마당
  gravel:{picture:"gravel",span:2.6,patch:.16,relief:1,far:.5,feel:"gravel"},    // 마사토·자갈
  sand:{picture:"sand",span:4.2,patch:.2,relief:.7,far:.45,feel:"sand"},         // 모래밭
  soil:{picture:"earth",span:2.2,patch:.4,relief:1.2,far:.5,feel:"earth"},       // 화단 흙
  slab:{picture:"slab",span:2.4,patch:.13,relief:.6,bond:[.6,.3,.5,.175],feel:"stone"},        // 화강석 판석 600×300
  flag:{picture:"flag",span:3.6,patch:.13,relief:.55,bond:[.9,.6,.5,.155],feel:"stone"},      // 큰 판석 900×600
  block:{picture:"block",span:1.6,patch:.15,relief:.6,bond:[.2,.1,.5,.185],feel:"stone"},     // 보도블록 200×100
  brick:{picture:"brick",span:1.92,patch:.15,relief:.55,bond:[.24,.12,.5,.205],feel:"stone"}, // 점토 벽돌 240×120
  sett:{picture:"sett",span:1.6,patch:.15,relief:.8,bond:[.1,.1,.5,.14],feel:"stone"},       // 사고석 100
  tile:{picture:"tile",span:1.6,patch:.08,relief:.4,bond:[.4,.4,0,.05],feel:"stone"},        // 정사각 타일 400
  bakseok:{picture:"bakseok",span:6,patch:.17,relief:.7,feel:"stone"},                        // 궁궐 박석
  deck:{picture:"deck",span:2.24,patch:.08,relief:.5,bond:[1e5,.14,0,.12],feel:"wood"},      // 나무 데크
  granite:{picture:"granite",span:1.5,patch:.14,relief:.45,feel:"stone"},                     // 줄눈 없는 화강석 통돌(기단, 난간)
  asphalt:{picture:"asphalt",span:2.4,patch:.2,relief:.6,far:.35,feel:"asphalt"}             // 아스팔트 차도, 색 입힌 자전거길
};
export const groundKinds=Object.keys(kinds);
// 그 종류를 밟을 때의 느낌: grass, earth, gravel, sand, stone, wood, asphalt.
export const groundFeel=kind=>kinds[kind]?.feel??null;

// ---- 그림 ----
function blank(r,g,b,srgb){
  const texture=new T.DataTexture(new Uint8Array([r,g,b,255,r,g,b,255,r,g,b,255,r,g,b,255]),2,2);
  if(srgb)texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;texture.generateMipmaps=true;
  texture.anisotropy=4;texture.needsUpdate=true;
  return texture;
}
const pictures=new Map(),pending=new Map(),waiting=[];
function settle(){
  if(pending.size||running)return;
  painter?.terminate();painter=null;
  for(const done of waiting.splice(0))done();
}
function show(entry,{size,color,normal,gain}){
  // 크기가 바뀌므로 그래픽 메모리의 옛 그림을 놓아주고 새로 올린다.
  for(const [texture,data] of [[entry.map,color],[entry.normalMap,normal]]){
    texture.dispose();
    texture.image={data:new Uint8Array(data.buffer,data.byteOffset,data.byteLength),width:size,height:size};
    texture.needsUpdate=true;
  }
  entry.gain.set(...gain);
  entry.painted={size,color,gain};
  for(const fill of entry.wanted.splice(0))fill(entry.painted);
}
// 워커가 그린다. 워커를 못 쓰거나 워커가 실패하면 본 스레드에서 한 번에 몇 밀리초씩만 써서 그린다.
let painter=null,broken=typeof Worker==="undefined",running=false;
const jobs=[];
const later=task=>globalThis.requestIdleCallback?requestIdleCallback(task,{timeout:300}):setTimeout(task,16);
function work(){
  const began=performance.now();
  while(jobs.length&&performance.now()-began<9){
    const [name,job]=jobs[0],step=job.next();
    if(step.done){jobs.shift();show(pictures.get(name),step.value);}
  }
  if(jobs.length)later(work);
  else{running=false;settle();}
}
function paintHere(name){
  jobs.push([name,paintGround(name)]);
  if(!running){running=true;later(work);}
}
function request(name){
  if(!broken){
    try{
      if(!painter){
        painter=new Worker(new URL("./ground-painter.js",import.meta.url),{type:"module"});
        painter.onmessage=({data})=>{
          if(!pending.delete(data.name))return;
          if(data.failed)paintHere(data.name);else show(pictures.get(data.name),data);
          settle();
        };
        painter.onerror=()=>{
          broken=true;painter?.terminate();painter=null;
          for(const name of [...pending.keys()]){pending.delete(name);paintHere(name);}
        };
      }
      pending.set(name,true);painter.postMessage(name);
      return;
    }catch{broken=true;painter=null;pending.delete(name);}
  }
  paintHere(name);
}
function picture(name){
  if(!pictures.has(name)){
    pictures.set(name,{map:blank(255,255,255,true),normalMap:blank(128,128,255,false),gain:new T.Vector4(1,1,1,0),painted:null,wanted:[]});
    request(name);
  }
  return pictures.get(name);
}
// 그리던 그림이 모두 끝나면 풀린다(미리보기·검사용).
export function groundReady(){
  return pending.size||running?new Promise(done=>waiting.push(done)):Promise.resolve();
}
// 한 종류의 그림 한 벌(미리보기·검사용).
export function groundPicture(kind){return picture(kinds[kind].picture);}
// 제 셰이더로 그리는 재질이 map 으로 직접 쓸 그림 한 장. 평균색을 mean(선형 r, g, b)에 맞춰 준다.
// 그림이 다 그려질 때까지는 그 평균색 한 가지로 보인다.
const tinted=new Map();
export function groundMap(name,mean){
  const key=name+"/"+mean.join("/");
  if(tinted.has(key))return tinted.get(key);
  const encode=v=>Math.round(Math.max(0,Math.min(1,v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055))*255);
  const texture=blank(...mean.map(encode),true);
  tinted.set(key,texture);
  const fill=({size,color,gain})=>{
    // 채널마다 값 하나가 값 하나로 가므로 표 셋을 만들어 옮긴다.
    const tables=mean.map((level,c)=>Uint8Array.from({length:256},(_,byte)=>{
      const v=byte/255;
      return encode((v<=.04045?v/12.92:((v+.055)/1.055)**2.4)*gain[c]*level);
    }));
    const data=new Uint8Array(color.length);
    for(let i=0;i<data.length;i+=4){
      data[i]=tables[0][color[i]];data[i+1]=tables[1][color[i+1]];data[i+2]=tables[2][color[i+2]];data[i+3]=255;
    }
    texture.dispose();
    texture.image={data,width:size,height:size};
    texture.needsUpdate=true;
  };
  const entry=picture(name);
  if(entry.painted)fill(entry.painted);else entry.wanted.push(fill);
  return texture;
}

// 수십 미터 너비의 얼룩 두 가지(빨강·초록 채널). 작아서 바로 그린다.
let patches;
function macro(){
  if(patches)return patches;
  let seed=48611;
  const random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const size=256,data=new Uint8Array(size*size*4);
  const field=cells=>{
    const grid=Float32Array.from({length:cells*cells},random),at=(i,j)=>grid[(j%cells)*cells+i%cells];
    return(u,v)=>{
      const x=u*cells,y=v*cells,i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
      const a=at(i,j),b=at(i+1,j),c=at(i,j+1),d=at(i+1,j+1);
      return a+(b-a)*sx+(c-a)*sy+(a-b-c+d)*sx*sy;
    };
  };
  const layers=[0,1].map(()=>[[4,.5],[9,.3],[19,.2]].map(([cells,weight])=>[field(cells),weight]));
  for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i+=4){
    for(const [c,layer] of layers.entries()){
      let value=0;
      for(const [sample,weight] of layer)value+=sample(x/size,y/size)*weight;
      // 값이 가운데로 몰리지 않게 조금 벌린다.
      data[i+c]=Math.max(0,Math.min(255,((value-.5)*1.9+.5)*255));
    }
    data[i+2]=128;data[i+3]=255;
  }
  patches=new T.DataTexture(data,size,size);
  patches.wrapS=patches.wrapT=T.RepeatWrapping;
  patches.magFilter=T.LinearFilter;patches.minFilter=T.LinearMipmapLinearFilter;patches.generateMipmaps=true;
  patches.needsUpdate=true;
  return patches;
}

// ---- 품질 ----
// 낮음: 결 그림만. 보통: 넓은 얼룩과 돌마다 다른 밝기까지. 높음: 요철까지.
let detail=2;
const dressed=new Set();
export function groundDetail(mode){
  const next=mode==="low"?0:mode==="medium"?1:2;
  if(next===detail)return;
  detail=next;
  for(const material of dressed)material.needsUpdate=true;
}

// ---- 재질 ----
// 이미 만든 재질에 땅의 결을 입힌다. 재질에 텍스처를 달지 않고 셰이더에 직접 끼워 넣으므로,
// 월드는 이 재질을 색만 다른 민무늬 재질처럼 한데 묶어 그릴 수 있다(색마다 그리기 호출이 늘지 않는다).
// turn: 그림을 깔 방향(라디안). 길을 따라 판석 줄을 맞출 때 쓴다.
// mask: 한 장의 그림에 여러 땅이 함께 그려진 재질(대구의 지형 타일)에서, 이 결을 입힐 자리를 고르는 GLSL 식.
//   그 자리의 색(diffuseColor)을 보고 0~1 을 내면 된다.
export function dressGround(material,kind,{turn=0,mask=null}={}){
  if(!kinds[kind])throw new Error(`모르는 땅 종류: ${kind}`);
  if(material.userData.ground)return material;
  material.userData.ground=kind;
  if(turn)material.userData.groundTurn=turn;
  if(mask)material.userData.groundMask=mask;
  const before=Object.hasOwn(material,"onBeforeCompile")?material.onBeforeCompile:null;
  material.onBeforeCompile=groundShader(kind,turn,before,mask);
  // 셰이더 글이 달라지는 것(먼저 끼워 둔 다른 셰이더, 고르는 식, 품질)은 모두 프로그램 열쇠에 들어가야 한다.
  const key=Object.hasOwn(material,"customProgramCacheKey")?material.customProgramCacheKey:before?()=>before.toString():null;
  material.customProgramCacheKey=()=>(key?key.call(material)+"/":"")+"ground"+detail+(mask?"/"+mask:"");
  material.addEventListener("dispose",()=>dressed.delete(material));
  return material;
}
// 묶어 그리려고 재질을 복제하면 끼워 넣은 셰이더는 따라오지 않는다. 복제본에 다시 입힌다.
export function redressGround(material,source){
  const kind=source.userData.ground;
  if(!kind||Object.hasOwn(material,"onBeforeCompile"))return material;
  delete material.userData.ground;
  return dressGround(material,kind,{turn:source.userData.groundTurn??0,mask:source.userData.groundMask??null});
}
function groundShader(kind,turn,before,mask){
  const look=kinds[kind];
  return function(shader,renderer){
    before?.call(this,shader,renderer);
    // 실제로 그려지는 재질만 품질이 바뀔 때 다시 짓는다(버려진 재질은 dispose 때 빠진다).
    dressed.add(this);
    const {map,normalMap,gain}=picture(look.picture);
    Object.assign(shader.uniforms,{pavingWeather:waterLight(T).surfaceWeather,
      seal:{value:look.feel==="stone"||look.feel==="asphalt"?.87:look.feel==="wood"?.55:.18},groundMap:{value:map},groundNormal:{value:normalMap},groundPatch:{value:macro()},
      groundGain:{value:gain},groundLay:{value:new T.Vector4(1/look.span,look.patch,look.relief,look.far??0)},
      groundBond:{value:new T.Vector4(...(look.bond??[1,1,0,0]))},groundTurn:{value:new T.Vector3(Math.cos(turn),Math.sin(turn),look.soft??1)}});
    shader.vertexShader="varying vec3 groundWorld;\n"+shader.vertexShader.replace("#include <project_vertex>",`#include <project_vertex>
      vec4 groundPoint=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        groundPoint=instanceMatrix*groundPoint;
      #endif
      groundWorld=(modelMatrix*groundPoint).xyz;`);
    shader.fragmentShader=`#define GROUND_DETAIL ${detail}
      varying vec3 groundWorld;
      uniform vec2 pavingWeather;
      uniform float seal;
      uniform sampler2D groundMap,groundNormal,groundPatch;
      uniform vec4 groundGain,groundLay,groundBond;
      uniform vec3 groundTurn;
      // 그림을 깔 좌표와 그 화면 기울기, 그리고 그 좌표의 가로·세로가 가리키는 방향.
      vec2 groundAt,groundDx,groundDy;
      vec3 groundU,groundV;
      // 이 자리에 결을 얼마나 입힐지(0~1).
      float groundShare;
      float mineralWear;
      // 돌의 (칸, 줄) 번호로 0~1 값 둘을 뽑는다.
      vec2 groundPick(vec2 p){
        uvec2 q=uvec2(ivec2(p))*uvec2(1597334673u,3812015801u);
        uint n=(q.x^q.y)*1597334673u;
        return vec2(float(n>>8),float((n*2654435769u)>>8))*(1./16777216.);
      }
      `+shader.fragmentShader.replace("#include <roughnessmap_fragment>",`
      mineralWear=0.;
      groundShare=${mask?`clamp(${mask},0.,1.)`:"1."};
      if(groundShare>0.){
        // 면이 어느 쪽을 보는지에 따라 위에서, 또는 옆에서 본 좌표로 깐다.
        vec3 acrossX=dFdx(groundWorld),acrossY=dFdy(groundWorld),facing=abs(cross(acrossX,acrossY));
        if(facing.y*1.4>=max(facing.x,facing.z)){
          groundAt=vec2(groundWorld.x*groundTurn.x+groundWorld.z*groundTurn.y,groundWorld.z*groundTurn.x-groundWorld.x*groundTurn.y);
          groundDx=vec2(acrossX.x*groundTurn.x+acrossX.z*groundTurn.y,acrossX.z*groundTurn.x-acrossX.x*groundTurn.y);
          groundDy=vec2(acrossY.x*groundTurn.x+acrossY.z*groundTurn.y,acrossY.z*groundTurn.x-acrossY.x*groundTurn.y);
          groundU=vec3(groundTurn.x,0.,groundTurn.y);groundV=vec3(-groundTurn.y,0.,groundTurn.x);
        }else if(facing.x>facing.z){
          groundAt=groundWorld.zy;groundDx=acrossX.zy;groundDy=acrossY.zy;groundU=vec3(0.,0.,1.);groundV=vec3(0.,1.,0.);
        }else{
          groundAt=groundWorld.xy;groundDx=acrossX.xy;groundDy=acrossY.xy;groundU=vec3(1.,0.,0.);groundV=vec3(0.,1.,0.);
        }
        vec2 lay=groundAt*groundLay.x;
        float away=smoothstep(7.,46.,length(vViewPosition)),tone=1.;
        vec3 grain=vec3(1.);
        #if GROUND_DETAIL>0
          // 풀·흙은 멀어지면 고운 결이 뭉개진다. 같은 그림을 네 배쯤 넓게 깐 것을 섞어 멀리서도 밋밋해지지 않게 한다.
          // 아주 먼 곳에서는 고운 결이 평균값(1)과 같아지므로 읽지 않는다.
          if(groundLay.w<=0.||away<1.)grain=textureGrad(groundMap,lay,groundDx*groundLay.x,groundDy*groundLay.x).rgb*groundGain.rgb;
          if(groundLay.w>0.&&away>0.)grain=mix(grain,texture2D(groundMap,lay*.237+.41).rgb*groundGain.rgb,away*groundLay.w);
          // 그림이 되풀이되는 것을 가리는 넓은 얼룩: 60 미터쯤 되는 것과, 비스듬히 놓인 250 미터쯤 되는 것.
          float near=texture2D(groundPatch,groundAt*.0163).r;
          float broad=texture2D(groundPatch,vec2(groundAt.x*.8+groundAt.y*.6,groundAt.y*.8-groundAt.x*.6)*.0041+.37).g;
          tone+=((near-.5)*1.15+(broad-.5)*.75)*groundLay.y;
          // Only grass uses a softened tint. Cluster blades at metre scale, in world coordinates.
          if(groundTurn.z<.99){
            float lush=clamp(near*.72+broad*.28,0.,1.);
            #if GROUND_DETAIL>1
              vec2 clump=texture2D(groundPatch,groundAt*.139).rg;
              lush=mix(lush,clump.x,.49-.30*away);
              tone*=1.+(clump.y-.5)*.38*(1.-away);
            #endif
            grain*=mix(vec3(1.05,.98,.71),vec3(.49,.83,.89),smoothstep(.15,.85,lush));
          }
          if(groundBond.w>0.){
            // 돌 한 장 한 장의 밝기를 조금씩 달리한다. 돌이 두어 픽셀보다 작아지면 거둔다(멀리서 자글거리지 않게).
            float row=floor(groundAt.y/groundBond.y);
            vec2 stone=vec2(floor(groundAt.x/groundBond.x+groundBond.z*mod(row,2.)),row);
            float seen=1.-smoothstep(.3,.7,max(length(groundDx),length(groundDy))/min(groundBond.x,groundBond.y));
            vec2 pick=(groundPick(stone)-.5)*groundBond.w*seen;
            tone*=1.+pick.x;
            // 장마다 누른 기·푸른 기도 조금 다르다.
            grain*=vec3(1.+pick.y*.48,1.,1.-pick.y*.62);
            // The face is smoother than the porous joint. Use this tile's
            // own albedo, so the roughness stays registered on rotated paving.
            mineralWear=smoothstep(.59,1.05,grain.g)*seen*clamp(.57+pick.x+near*.48,.37,1.);
          }
        #else
          grain=textureGrad(groundMap,lay,groundDx*groundLay.x,groundDy*groundLay.x).rgb*groundGain.rgb;
        #endif
        #if GROUND_DETAIL>1
          // 요철이 깎아 먹는 밝기만큼 되돌려, 재질 색이 그대로 평균색이 되게 한다.
          tone*=mix(sqrt(1.+groundLay.z*groundLay.z*groundGain.a),1.,away);
        #endif
        diffuseColor.rgb*=mix(vec3(1.),mix(vec3(1.),grain,groundTurn.z)*tone,groundShare);
      }
      #include <roughnessmap_fragment>
      roughnessFactor*=1.-.24*mineralWear*groundShare;
      // Only surfaces facing upwards retain snow. Vertical risers stay dry.
      if(groundShare>.0 && groundV.y==0. && (pavingWeather.x>.002 || pavingWeather.y>.002)){
        float pool=.46;
        #if GROUND_DETAIL>0
          vec2 grainPatch=texture2D(groundPatch,groundWorld.xz*.048).rg;
          pool=smoothstep(.31,.68,grainPatch.r*.6+grainPatch.g*.4);
        #endif
        float drift=smoothstep(.03,.85,pavingWeather.y);
        float film=groundShare*pavingWeather.x*(1.-drift);
        diffuseColor.rgb*=1.-film*(.20+.23*pool);
        roughnessFactor=mix(roughnessFactor,.145,clamp(film*seal*(.56+.74*pool+.29*mineralWear),0.,.93));
      }`).replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
      #if GROUND_DETAIL>1
      {
        // 요철 그림의 기울기를 그 좌표가 가리키는 방향대로 법선에 더한다.
        float close=(1.-smoothstep(7.,46.,length(vViewPosition)))*groundShare;
        if(close>0.){
          vec2 tilt=textureGrad(groundNormal,groundAt*groundLay.x,groundDx*groundLay.x,groundDy*groundLay.x).xy*2.-1.;
          normal=normalize(normal+(viewMatrix*vec4(groundU*tilt.x+groundV*tilt.y,0.)).xyz*groundLay.z*close);
        }
      }
      #endif`);
    settleSnow(shader,"groundWorld","groundShare*(.92-.19*seal)");
  };
}
// 한 종류·한 색마다 재질 하나를 나눠 쓴다.
const materials=new Map();
const half=Math.PI,degree=Math.PI/180;
// color: 0xRRGGBB, "#rrggbb", 또는 [r, g, b](0~255).
// season: 계절 따라 색이 바뀌는 풀밭이면 true(월드가 계절 색을 입힌다).
// turn: 깔 방향(라디안). 판석은 반 바퀴 돌려도 같은 무늬라 0~180 도로 접고, 1 도 단위로 맞춘다.
export function groundMaterial(kind,color,{roughness=({stone:.93,wood:.88,asphalt:.95})[kinds[kind]?.feel]??1,season=false,side=T.FrontSide,turn=0}={}){
  const tint=Array.isArray(color)?new T.Color().setRGB(color[0]/255,color[1]/255,color[2]/255,T.SRGBColorSpace):new T.Color(color);
  const angle=Math.round((((turn%half)+half)%half)/degree)%180*degree;
  const key=`${kind}/${tint.getHexString()}/${roughness}/${season}/${side}/${angle.toFixed(4)}`;
  if(!materials.has(key)){
    const material=dressGround(new T.MeshStandardMaterial({color:tint,roughness,side}),kind,{turn:angle});
    if(season)material.userData.seasonFoliage="ground";
    materials.set(key,material);
    material.addEventListener("dispose",()=>materials.delete(key));
  }
  return materials.get(key);
}
