import {lotAt} from "./daegu-city-parks.js";
import {buildLots} from "./daegu-park-art.js";
import * as T from "three";
import {randomSeed,localFrame,registerDistrictLod} from "./gyeongju-mesh.js";
import {daeguBikeDocks} from "./daegu-bike.js";
import {carRentals} from "./daegu-car.js";
import {transitStops} from "./daegu-transit.js";
import {daeguOrigin,localDaegu} from "./region-coordinates.js";
import {buildBikeDocks} from "./sejong-bike-model.js";
import {SIZE,contains,surfaceAt} from "./daegu-art-grid.js";
import {roads} from "./daegu-layout.js";
import {seongseoSidewalk,laneGeometry,lanePlan} from "./daegu-lanes.js";
import {createDaeguRoadClearance,expressRoad,roadHalfWidth} from "./daegu-road-clearance.js";
import {nearStationFurniture} from "./daegu-dalgu-stops.js";
import {subwayEntrances} from "./daegu-dalgu-scene.js";
import {nearbySignals} from "./daegu-signals.js";
import {dongseongFurniture,replacesPlanting} from "./daegu-dongseong-furniture.js";
import {insideParcel} from "./daegu-parcels.js";
import {distantParcels} from "./daegu-boulevard.js";
import {outdoorDetails,scheduledGarden} from "./daegu-outdoors.js";
import {railDetails,railPlaza} from "./daegu-rail-details.js";
import {duryuDetails} from "./daegu-duryu-art.js";
import {openGround} from "./daegu-duryu.js";
import {cultureDetails} from "./daegu-culture.js";
import {districtDetails,customStreet} from "./daegu-districts.js";
import {grade} from "./daegu-grade.js";
import {clearWest} from "./daegu-water.js";
import {clearRidge} from "./daegu-apsan.js";
import {cableBase,cableTop} from "./daegu-sites.js";

const cableX=cableTop.x-cableBase.x,cableZ=cableTop.z-cableBase.z;
function underCable(p){
  const dx=p.x-cableBase.x,dz=p.z-cableBase.z;
  const t=Math.max(0,Math.min(1,(dx*cableX+dz*cableZ)/(cableX*cableX+cableZ*cableZ)));
  return (dx-t*cableX)**2+(dz-t*cableZ)**2<64;
}
const dark=0x31434c,gold=0xebbd57,pale=0xeae1cd;

const rentals=daeguBikeDocks.map(dock=>({...localDaegu(dock),dock,access:localDaegu(dock.access)}));
function carBays(k,tile){
  for(const {x,z,heading,side} of carRentals){
    if(Math.floor(x/SIZE)!==tile.u||Math.floor(z/SIZE)!==tile.v)continue;
    const yaw=Math.PI-heading*Math.PI/180;
    const at=localFrame(x,z,yaw);
    // Lay the end marks against the terrain, including on mountain slopes.
    for(const edge of [-1,1]){
      const p=at(0,2.86*edge),mark=k.frame(p.x,p.z,yaw);
      mark.box(0,.018,0,2.02,.032,.105,0xe5f3f7);
    }
    const p=at(-side*1.52,-1.24),f=k.frame(p.x,p.z,yaw+Math.PI/2);
    f.pole(0,.986,0,.061,2.04,0x20465c);
    f.box(0,2.17,0,1.36,.64,.094,0x183953);
    f.lamp(0,2.495,0,1.35,.047,.10,0x68e6f5);
    for(const face of [-1,1])f.sign(0,2.17,.052*face,1.31,.598,"렌터카","P   ·   YURAM CAR",2,face<0?Math.PI:0);
  }
}
function bikeRacks(k,tile){
  for(const {x,z,dock} of rentals){
    if(Math.floor(x/SIZE)!==tile.u||Math.floor(z/SIZE)!==tile.v)continue;
    const group=new T.Group(),base=surfaceAt(x,z)+.005;
    const f=k.frame(x,z,Math.PI-dock.heading*Math.PI/180,base);
    buildBikeDocks(T,group,{
      wx:u=>u-daeguOrigin.x,wz:v=>v-daeguOrigin.y,
      cylinder:(color,u,y,v,r,h)=>f.pole(u,y,v,r,h,color),
      box:(color,u,y,v,w,h,d)=>f.box(u,y,v,w,h,d,color)
    },{register:false,docks:[dock],surface:()=>base,signName:"유람자전거",registerLod:registerDistrictLod});
    k.close.staticModel(group);
  }
}

function streetLight(k,x,z,yaw){
  const f=k.frame(x,z,yaw);
  const build=()=>{
    f.pole(0,.32,0,.124,.61,dark);
    f.pole(0,1.984,0,.069,3.918,dark);
    f.beam([0,3.82,0],[.73,4.07,0],.054,dark);
    f.box(.77,4.038,0,.638,.097,.36,dark);
    f.lamp(.792,3.974,0,.533,.075,.266,0xffe3a3);
    f.box(0,2.873,0,.186,.175,.19,gold);
    f.box(-.334,2.436,0,.589,.919,.069,0x1a7280);
    for(const s of [-1,1])f.lamp(-.337,2.381+s*.144,0,.345,.09,.071,pale,0);
  };
  if(f.lampPost)f.lampPost(0,4,build);else build();
}

export function streetPlanting(k,tile){
  const rng=randomSeed(Math.abs(tile.key)+3911);
  const lanes=createDaeguRoadClearance(roads),occupied=[];
  // Reserve the full zebra landing, including the pavement just beyond
  // each end. A neighbouring road can also try to put a tree in this gap.
  const landings=[];
  for(const road of new Set(tile.roads.map(l=>l.road))){
    const plan=lanePlan(road);
    if(!plan||road.bridge)continue;
    for(const {p} of laneGeometry(road).stops){
      const radius=SIZE/2+plan.width*.5+6;
      if(Math.abs(p.x-tile.x)<radius&&Math.abs(p.z-tile.z)<radius)
        landings.push({p,limit:plan.width*.5+3.7});
    }
  }
  const signals=tile.roads.some(l=>seongseoSidewalk(l.road,l.a,l.width)>3)
    ?nearbySignals(tile.x,tile.z,SIZE*.71+5,[]):[];
  const stops=transitStops.filter(q=>Math.abs(q.x-tile.x)<SIZE/2+5&&Math.abs(q.z-tile.z)<SIZE/2+5);
  const inTile=p=>Math.abs(p.x-tile.x)<SIZE/2&&Math.abs(p.z-tile.z)<SIZE/2;
  function blocked(p,opts){
    if(lotAt(p.x,p.z))return true;
    if(!inTile(p)||!lanes.plantingFits(p.x,p.z,opts))return true;
    if(p.z>1655&&p.z<2008){
      const x=p.x+.127*(p.z-1679.6);
      if(p.z<1828&&x>-11356&&x< -11330)return true;
      if(p.z>1775&&x>-11406&&x< -11368)return true;
    }
    for(const {p:c,limit} of landings){
      const x=p.x-c.x,z=p.z-c.z;
      if(Math.abs(x*c.dx+z*c.dz)<(limit>9?4.35:2.43)&&Math.abs(x*c.dz-z*c.dx)<limit)return true;
    }
    if(nearStationFurniture(p.x,p.z))return true;
    if(clearWest(p.x,p.z))return true;
    if(signals.some(h=>(h.x-p.x)**2+(h.z-p.z)**2<25))return true;
    if(stops.some(q=>(q.x-p.x)**2+(q.z-p.z)**2<18))return true;
    if(rentals.some(r=>(r.x-p.x)**2+(r.z-p.z)**2<14||(r.access.x-p.x)**2+(r.access.z-p.z)**2<6))return true;
    if(carRentals.some(r=>(r.x-p.x)**2+(r.z-p.z)**2<16))return true;
    if(openGround(p.x,p.z)||scheduledGarden(p.x,p.z)||railPlaza(p.x,p.z)||customStreet(p.x,p.z))return true;
    if(underCable(p)||clearRidge(p.x,p.z))return true;
    for(const {b,c,s} of tile.walls){
      if(b.points){if(insideParcel(p.x,p.z,b,1.2))return true;continue;}
      const x=p.x-b.x,z=p.z-b.z;
      if(Math.abs(x*c-z*s)<b.w*.5+1.2&&Math.abs(z*c+x*s)<b.d*.5+1.2)return true;
    }
    return tile.clear.some(q=>(p.x-q.x)**2+(p.z-q.z)**2<21)||
      occupied.some(q=>(p.x-q.x)**2+(p.z-q.z)**2<16)||
      tile.parks.some(q=>(q.kind==="river"||q.kind==="lake")&&contains(q,p.x,p.z));
  }
  function tree(p,i){
    k.tree(p.x,p.z,4.4+rng()*3.31,["cloud","branchy","cone","cloud","column"][i%5],
      ["fresh","deep","olive","ginkgo","fresh","pine","deep"][i%7]);
    occupied.push(p);
  }
  const allPaths={accept:()=>true};
  // The campus side of Gyeongdae-ro and both verges of the Paho
  // approach are continuous rows. Reserve them before the sparser
  // generic street furniture, without planting across side roads.
  for(const {a,dx,dz,len,road,start} of tile.roads){
    if(road.kind!=="street"||len<1)continue;
    const campus=road.name==="경대로",paho=road.name==="성서공단서로";
    if(!campus&&!paho)continue;
    const at=localFrame(a.x,a.z,Math.atan2(dx,dz));
    const gap=campus?8.6:9.8;
    for(let v=(gap*1.5-start%gap)%gap;v<len;v+=gap){
      for(const side of [-1,1]){
        const distance=roadHalfWidth(road)+(campus&&side>0?1.35:2.35);
        const p=at(side*distance,v);
        if(campus?(p.z> -1860||p.z< -2250):(p.z<1772||p.z>2100))continue;
        if(blocked(p,allPaths))continue;
        const n=Math.floor((v+start)/gap);
        k.tree(p.x,p.z,8.4+(n%5)*.43,n%3?"cloud":"branchy",n%2?"deep":"fresh");
        occupied.push(p);
      }
    }
  }
  let i=0;
  for(const line of tile.roads){
    const {a,dx,dz,len,width,road,start}=line;
    if(road.bridge||road.finish||width<5.4||len<3)continue;
    const broadWalk=seongseoSidewalk(road,a,width)>3;
    const step=broadWalk?9:road.kind==="walk"?13:22;
    const axis=Math.atan2(dx,dz),at=localFrame(a.x,a.z,axis);
    // Centreline widths already exclude the footway. On a pedestrian way
    // leave its own tree strip open, but still protect every crossing.
    const vehicle=road.kind==="street"||road.kind==="alley";
    const opts=vehicle?allPaths:{accept:r=>r!==road};
    const setback=expressRoad(road)?2.25:broadWalk?1.65:road.kind==="street"?1.45:.98;
    const offset=vehicle?roadHalfWidth(road)+setback:width*.5-.82;
    for(let v=(8-start%step+step)%step;v<len;v+=step){
      const sign=a.x<-1850&&road.name==="달구벌대로"?
        -1:(Math.floor((v+start)/step)%2)?-1:1;
      // Keep the original tile as owner. If a corner or doorway occupies
      // the preferred site, try a short shift along the same kerb.
      if(!inTile(at(sign*offset,v)))continue;
      let p;
      for(const along of [v,v+2.8,v-2.8]){
        if(along<0||along>=len)continue;
        const q=at(sign*offset,along);
        if(q.x>=-10215&&q.x<=-9380&&road.name==="달구벌대로")continue;
        if(replacesPlanting(q.x,q.z)||blocked(q,opts))continue;
        p=q;break;
      }
      if(!p)continue;
      if(i++%3===0){streetLight(k,p.x,p.z,axis+(sign>0?Math.PI:0));occupied.push(p);}
      else tree(p,i);
      if(occupied.length>=48)break;
    }
    if(occupied.length>=48)break;
  }
  const forest=tile.parks.filter(p=>p.kind==="park"||p.kind==="hill"||p.kind==="forest");
  if(!forest.length)return;
  for(let j=0;j<128&&occupied.length<68;j++){
    const p={x:tile.x+(rng()-.5)*SIZE,z:tile.z+(rng()-.5)*SIZE};
    if(forest.some(b=>contains(b,p.x,p.z))&&!blocked(p,allPaths))tree(p,++i);
  }
}

export function groundDetails(k,tile){
  duryuDetails(k,tile);
  bikeRacks(k,tile);
  carBays(k,tile);
  buildLots(k,tile);
  subwayEntrances(k,tile);
  dongseongFurniture(k,tile);
  outdoorDetails(k,tile);
  railDetails(k,tile);
  cultureDetails(k,tile);
  districtDetails(k,tile);
  streetPlanting(k,tile);
  const benches=tile.seats;
  for(const bench of benches){
    if(bench.teak)continue;
    const f=k.frame(bench.x,bench.z,bench.yaw);
    for(const side of [-1,1]){
      f.box(side*.704,.217,0,.082,.417,.542,dark);
      f.pole(side*.704,.663,-.239,.038,.686,dark);
      f.beam([side*.704,.276,.201],[side*.704,.702,.201],.024,dark);
      f.beam([side*.704,.702,.201],[side*.704,.702,-.239],.029,dark);
    }
    for(let j=-2;j<=2;j++)f.box(0,.44,j*.106,1.886,.076,.095,j%2===0?0xb07646:0x995d38);
    for(let j=0;j<3;j++)f.box(0,.616+j*.137,-.274-j*.015,1.886,.111,.073,0x95613a,0,-.136);
  }
}

// Lightweight distant buildings retain the same real footprints, orientation
// and height as the near geometry. No skyline is attached to the camera.
// A single set of mipmapped panes for the whole skyline. Repeat by metres
// rather than stretching the same number of floors over every apartment.
function distantWalls(){
  function panes(glow){
    const cv=document.createElement("canvas");cv.width=cv.height=128;
    const ctx=cv.getContext("2d"),rng=randomSeed(285);
    ctx.fillStyle=glow?"#000":"#e3e5e4";ctx.fillRect(0,0,128,128);
    for(let x=0;x<128;x+=16)for(let y=0;y<128;y+=16){
      const f=rng();
      ctx.fillStyle=glow?(f<.33?"#ffc076":f<.5?"#fff5dc":"#000"):(f<.5?"#7394a7":"#658095");
      ctx.fillRect(x+2,y+3,12,9);
      if(!glow){
        ctx.fillStyle="#394e62";ctx.fillRect(x+2,y+3,12,1);
        ctx.fillStyle="#adc4cd";ctx.fillRect(x+2,y+4,12,2);
        ctx.fillStyle="#d8dee0";ctx.fillRect(x+7,y+3,1,9);
      }
    }
    const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
    map.wrapS=map.wrapT=T.RepeatWrapping;return map;
  }
  const mat=new T.MeshStandardMaterial({roughness:.91,map:panes(false),emissiveMap:panes(true),emissive:0xffffff});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace("#include <uv_vertex>",`#include <uv_vertex>
      #ifdef USE_INSTANCING
        float span = abs(normal.z) > .5 ? length(instanceMatrix[0].xyz) : length(instanceMatrix[2].xyz);
        vec2 facade = floor(max(vec2(1.),vec2(span/2.8,length(instanceMatrix[1].xyz)/3.2)+.5));
        vMapUv = abs(normal.y) > .5 ? vec2(.003) : (uv-vec2(0.,1.))*facade*.125;
        vEmissiveMapUv = vMapUv;
      #endif`);
  };
  return mat;
}
export function skyline(root){
  const box=new T.BoxGeometry(),material=distantWalls(),farWalls=material.clone();
  farWalls.vertexColors=true;
  const shapes=new Map(),q=new T.Object3D(),tint=new T.Color();
  const colors=[0xbcaf9d,0xc7bcaf,0x96a3ac,0xadbab9,0xd2b8a1,0xb09c8d];
  const display=(tile,show)=>{
    const old=shapes.get(tile.key);
    if(!show){
      if(old){
        root.remove(old);
        old.traverse(m=>{if(m.isInstancedMesh)m.dispose();else if(m.isMesh)m.geometry.dispose();});
        shapes.delete(tile.key);
      }
      return;
    }
    if(old||!tile.lots.length)return;
    const lots=tile.lots.filter(b=>b.h>4&&!b.points);
    const group=new T.Group();
    if(tile.lots.some(b=>b.points))group.add(distantParcels(tile.lots,farWalls));
    root.add(group);shapes.set(tile.key,group);
    if(!lots.length)return;
    const mesh=new T.InstancedMesh(box,material,lots.length);
    for(let i=0;i<lots.length;i++){
      const b=lots[i],depth=tile.key===Infinity?37:Math.max(2.4,Math.min(22,(b.w+b.d)*.2));
      q.position.set(b.x,grade(b.x,b.z)+(b.h-depth)*.5,b.z);
      q.rotation.set(0,b.yaw??0,0);
      q.scale.set(b.w,b.h+depth,b.d);q.updateMatrix();
      mesh.setMatrixAt(i,q.matrix);
      mesh.setColorAt(i,tint.set(colors[Math.abs(Math.floor(b.x+b.z))%colors.length]));
    }
    mesh.matrixAutoUpdate=false;mesh.computeBoundingSphere();group.add(mesh);
  };
  display.update=night=>{material.emissiveIntensity=farWalls.emissiveIntensity=night*1.28;};
  return display;
}
