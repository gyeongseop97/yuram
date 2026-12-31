// 서울 차도와 접하는 나무 밑동, 화단, 건물 외벽과 도로 시설물의 실제 충돌 범위를 검사한다.
import assert from "node:assert/strict";
import * as T from "three";
import {withObstacleScope,solidAt} from "../public/layout.js";
import {fixedOutlineTest,groundIndex} from "../public/ground-index.js";
import {roadSlivers,withoutSlivers} from "../public/seoul-kerbs.js";
import {stationSurfaces,stationTrees,seoulloSpans} from "../public/station-survey.js";
import {registerStation} from "../public/station-layout.js";
import {westSurfaces,westStreetTrees} from "../public/west-district-data.js";
import {hwangudanGround,registerHwangudanNavigation} from "../public/seoul-hwangudan-layout.js";
import {cheonggyeRoadLeads,cheonggyeSurfaces,cheonggyeTrees,registerCheonggyeNavigation} from "../public/cheonggye-layout.js";
import {plazaAvenueOutline,plazaSideJunction,plazaAt,sajikRoad} from "../public/plaza-layout.js";
import {sajikEastRoad,uijeongbuSideRoad} from "../public/uijeongbu-layout.js";
import {registerPlazaNavigation} from "../public/gwanghwamun-plaza.js";
import {corridorMainRoad,corridorAvenueJoin,corridorBranches} from "../public/sejong-corridor-layout.js";
import {buildSejongCorridor} from "../public/sejong-corridor.js";
import {bukchonPaths,registerBukchonTrees} from "../public/bukchon-layout.js";
import {registerSonghyeonNavigation} from "../public/songhyeon-layout.js";

const {south,north}=sajikRoad;
const roads=[
  corridorMainRoad,corridorAvenueJoin,plazaAvenueOutline,plazaSideJunction,sajikEastRoad,uijeongbuSideRoad,
  [plazaAt(-310,south),plazaAt(20,south),plazaAt(20,north),plazaAt(-310,north)],
  ...[...corridorBranches,...cheonggyeRoadLeads].map(s=>s.outline),
  ...[...cheonggyeSurfaces,...hwangudanGround,...bukchonPaths].filter(s=>s.kind==="road").map(s=>s.outline)
].map(fixedOutlineTest);

// Follow the same cutouts and traffic islands as the rendered district kerbs.
const lookup=surfaces=>groundIndex(withoutSlivers(surfaces,roadSlivers(surfaces,groundIndex(surfaces))));
const station=lookup(stationSurfaces),west=lookup(westSurfaces);
const inRoad=(x,y)=>roads.some(test=>test(x,y))||west(x,y)==="road"||
  ["road","shared","crossing"].includes(station(x,y));
function clear(x,y){
  assert(!inRoad(x,y),`차도 침범 (${x.toFixed(2)}, ${y.toFixed(2)})`);
}
let checked=0;
function footprint(x,y,w,d,angle=0){
  checked++;
  const c=Math.cos(angle),s=Math.sin(angle);
  const sample=(u,v)=>clear(x+c*u+s*v,y-s*u+c*v);
  sample(0,0);
  for(const sign of [-1,1]){
    const nx=Math.ceil(w/.2),ny=Math.ceil(d/.2);
    for(let i=0;i<=nx;i++)sample(w*(i/nx-.5),sign*d/2);
    for(let i=0;i<=ny;i++)sample(sign*w/2,d*(i/ny-.5));
  }
}

// Build Sejong-daero to record the same lamp, signal, planter and facade
// footprints that the game registers. Canvas textures do not need a GPU.
const noop=()=>{},gradient=()=>({addColorStop:noop});
const pixels=(w,h)=>({data:new Uint8ClampedArray(w*h*4)});
const ctx=new Proxy({measureText:t=>({width:String(t).length*28}),getImageData:(x,y,w,h)=>pixels(w,h),
  createImageData:pixels,createLinearGradient:gradient,createRadialGradient:gradient},{get:(o,k)=>o[k]??noop});
globalThis.document={createElement:()=>({getContext:()=>ctx}),createElementNS:()=>({addEventListener:noop,removeEventListener:noop})};
const matte=color=>color?.isMaterial?color:new T.MeshStandardMaterial({color});
const cube=new T.BoxGeometry();
function box(color,x,y,z,w,h,d,parent){
  const mesh=new T.Mesh(cube,matte(color));
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);
  return mesh;
}
const cylinder=(color,x,y,z,r,h,sides,parent)=>box(color,x,y,z,2*r,h,2*r,parent);
withObstacleScope(new Map(),()=>{
  buildSejongCorridor(T,new T.Group(),{wx:x=>x-300,wz:y=>y-225,box,cylinder,matte});
  registerHwangudanNavigation();
  registerCheonggyeNavigation();
  registerPlazaNavigation([]);
  registerBukchonTrees();
  registerSonghyeonNavigation([]);
  for(const [x,y] of cheonggyeTrees){
    footprint(x,y,1.24,1.4);
    assert(solidAt(x,y));
  }
  for(const [x,y] of [[472.5,-254],[481,-285],[515.2,-247],[466,-78],[652.6,357.3],[612,-137]]){
    assert(inRoad(x,y)&&!solidAt(x,y),`이전 위치의 장애물 (${x}, ${y})`);
  }
},footprint);
withObstacleScope(new Map(),()=>{
  registerStation();
  for(const [x,y] of stationTrees){
    assert(solidAt(x,y));
    footprint(x,y,.44,.44);
  }
  for(const {x,y,pier,angle} of seoulloSpans)if(pier){
    assert(solidAt(pier.x,pier.y));
    footprint(pier.x,pier.y,pier.width,pier.width,angle);
    if(pier.u||pier.v){
      assert.equal(station(pier.x,pier.y),"path");
      assert(!solidAt(x,y),"차도 위 교각의 이전 충돌 범위 제거");
    }
  }
});
for(const [x,y] of westStreetTrees)footprint(x,y,.48,.48);
assert(stationTrees.some(([x,y])=>x===306.15&&y===874.88&&station(x,y)==="grass"),"숭례문 교통섬 가로수 유지");
console.log(`서울 차도와 시설물·가로수 경계 검사 ${checked}건 통과`);
