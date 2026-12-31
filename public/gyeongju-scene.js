import {gardenLamp,streetPlanter} from "./outdoor-fixtures.js";
import {edgingMesh,edgingCells} from "./edging.js";
import {paneFinish} from "./finish.js";
import {boardingHeight} from "./park-boarding.js";
import * as T from "three";
export {default as residentStreets} from "./gyeongju-resident-streets.js";
import {roads,buildings,mounds,parks,walls,places,woljeongBridge,stationSquare,stationBusBay,transferShelterYaw,tombGates,gyeongjuWalkable,gyeongjuMoundHeight,gyeongjuWallTop} from "./gyeongju-layout.js";
import {drawWoljeongSteps,woljeongFooting} from "./woljeong-model.js";
import {createRaftScene,drawRaftPiers} from "./gyeongju-raft-model.js";
import {RAFT_DECK_HEIGHT,raftHeave,raftPierHeight} from "./gyeongju-raft-layout.js";
import {isRaftBus} from "./bus-network.js";
import {gyeongjuPlantings} from "./gyeongju-planting-layout.js";
import {hillCenterZ,hillHeight} from "./outdoor-sports.js";
import {makeTreeBuilder} from "./lowpoly-trees.js";
import {buildPalacePond} from "./palace-pond-model.js";
import {pondWater,tickWater} from "./water-shader.js";
import {marketRooms,cityBenches,canyonDining,marketCameraBlocked} from "./gyeongju-market.js";
import {drawMarket,createMarketStaff} from "./gyeongju-market-model.js";
import {drawGyeongjuBikeDockSteps} from "./gyeongju-bike-model.js";
import {gyeongjuBikeDocks} from "./gyeongju-bike.js";
import {tower,insideObservatory,observatoryCameraBlocked} from "./gyeongju-observatory.js";
import {districtMeshes,randomSeed,localFrame,registerDistrictLod,updateDistrictBatches} from "./gyeongju-mesh.js";
import {drawBuilding,illuminatedRoofMaterial} from "./gyeongju-architecture.js";
import {magnolia,stationHall,busShelter,stoneGate} from "./gyeongju-landmarks.js";
import {createCheomseongdae} from "./cheomseongdae-survey.js";
import {buildCoastActionMarker} from "./coast-action-marker.js";
import {twinTombName,inCheonmaHall} from "./daereungwon.js";
import {moundMesh} from "./gyeongju-mound-surface.js";
import {drawCheonma,drawMichu} from "./daereungwon-model.js";
import {inBulguksa,templeOrigin,templeAxis,templeHeight,templeCameraBlocked} from "./bulguksa-layout.js";
import {worshipHalls} from "./bulguksa-hall-layout.js";
import {buildBulguksa,createBulguksaPagodas} from "./bulguksa-model.js";
import {nearbyConstruction} from "./gyeongju-construction.js";
import {mountainHorizon,observatoryGarden} from "./gyeongju-landscape.js";
import {createBeachBathers} from "./california-beach-bathers.js";
import {beachAppearance,inSwimmingDepth,playerWater} from "./california-beach-play.js";
import {makeDiningStaff} from "./dining-staff.js";
import {parkVisitors} from "./gyeongju-world-visitors.js";
import {inAmusementPark,parkSolid} from "./gyeongju-world-layout.js";
import {buildGyeongjuWorld} from "./gyeongju-world-scene.js";
import {gyeongjuStreets,streetLevels,walkWidth,kerbedKind} from "./gyeongju-streets.js";
import {ribbon,lineRuns,cornerWalks,hairpins,gutter,streetPalette} from "./street-kit.js";
import {kerbMesh,kerbCells,wheelMesh} from "./street-kit-mesh.js";
import {laneWear} from "./street-wear.js";
import {addStreetService,sideRuns} from "./street-service.js";

const stationSide=x=>x < -3000;
const entryFloors=new WeakMap();
function* publishEntryFloor(district,k){
 const floor=[];
 for(const mesh of k.finishSteps()){floor.push(mesh);yield mesh;}
 entryFloors.set(district,floor);
}
const footbridge=woljeongFooting(woljeongBridge);
const grass=0x96a966;
export function roadIndex(lines){
 const cells=new Map(),unit=46,key=(i,j)=>i+":"+j;
 for(const road of lines){
  if(!["street","lane","sidewalk","path"].includes(road.kind))continue;
  for(let i=1;i<road.points.length;i++){
   const a=road.points[i-1],b=road.points[i],dx=b.x-a.x,dz=b.z-a.z,d=dx*dx+dz*dz;
   if(d<.01)continue;
   const seg={a,dx,dz,d,road};
   for(let u=Math.floor((Math.min(a.x,b.x)-30)/unit);u<=Math.floor((Math.max(a.x,b.x)+30)/unit);u++){
    for(let v=Math.floor((Math.min(a.z,b.z)-30)/unit);v<=Math.floor((Math.max(a.z,b.z)+30)/unit);v++){
     const id=key(u,v);let list=cells.get(id);if(!list)cells.set(id,list=[]);list.push(seg);
    }
   }
  }
 }
 return function nearest(x,z){
  let closest=null,best=Infinity;
  for(const s of cells.get(key(Math.floor(x/unit),Math.floor(z/unit)))??[]){
   const t=Math.max(0,Math.min(1,((x-s.a.x)*s.dx+(z-s.a.z)*s.dz)/s.d));
   const px=s.a.x+t*s.dx,pz=s.a.z+t*s.dz,gap=(x-px)**2+(z-pz)**2;
   if(gap<best){best=gap;closest={x:px,z:pz,gap:Math.sqrt(gap),width:s.road.width};}
  }
  return closest;
 };
}
function terrain(k,centerX,centerZ,w,d){
 k.polygon([{x:centerX-w,z:centerZ-d},{x:centerX+w,z:centerZ-d},{x:centerX+w,z:centerZ+d},{x:centerX-w,z:centerZ+d}],-.091,grass,"grass");
}
function hills(k,x,z,r,seed){
 const rng=randomSeed(seed),count=100;
 for(let band=0;band<2;band++){
  const phase=rng()*3,ring=[];
  for(let i=0;i<count;i++){
   const a=i/count*Math.PI*2,radius=r*(1.05+.16*band+.04*Math.sin(5*a));
   const h=(.48+.21*Math.sin(a*5+phase)+.13*Math.cos(a*8+phase)+.07*Math.sin(17*a)+rng()*.03)*r*(band?.22:.145);
   ring.push([x+Math.cos(a)*radius,h,z+Math.sin(a)*radius]);
  }
  for(let i=0;i<count;i++){
   const a=ring[i],b=ring[(i+1)%count];
   k.face([[x+(a[0]-x)*.86,-2,z+(a[2]-z)*.86],a,b,[x+(b[0]-x)*.86,-2,z+(b[2]-z)*.86]],[0,1,2,0,2,3],band?0x89998a:0x76896c);
  }
 }
}
// 한 교차로의 한가운데에 횡단보도 여럿이 포개진 곳은 가장 긴 것 하나만 칠한다. 띠가 엇갈려 뒤엉켜 보이지 않게 하는 것뿐이고,
// 걸어서 건널 수 있는 자리(gyeongjuWalkable)는 바뀌지 않는다.
let unpainted;
function overlaidCrossings(){
 if(unpainted)return unpainted;
 unpainted=new Set();
 const kept=[],list=roads.filter(r=>r.kind==="crossing"&&r.points.length>1).map(r=>{
  const a=r.points[0],b=r.points.at(-1);
  return {r,a,b,length:Math.hypot(b.x-a.x,b.z-a.z),x:(a.x+b.x)/2,z:(a.z+b.z)/2};
 }).sort((p,q)=>q.length-p.length);
 for(const c of list){
  // 이미 칠하기로 한 횡단보도의 띠 안에 한가운데가 들어가는가.
  const covered=kept.some(({a,b,length,r})=>{
   const dx=b.x-a.x,dz=b.z-a.z,along=((c.x-a.x)*dx+(c.z-a.z)*dz)/(length*length);
   return along>0&&along<1&&Math.abs((c.x-a.x)*dz-(c.z-a.z)*dx)/length<Math.min(r.width,4)/2+.6;
  });
  if(covered)unpainted.add(c.r);
  else kept.push(c);
 }
 return unpainted;
}
function drawRoad(k,r,streets){
 const p=r.points,w=r.width;
 // Carriageways and lanes are drawn as joined chains, see drawCarriageway.
 if(r.kind==="interior"||kerbedKind(r.kind))return;
 if(r.kind==="crossing"){
  if(overlaidCrossings().has(r))return;
  for(let i=1;i<p.length;i++){
   const a=p[i-1],b=p[i],dx=b.x-a.x,dz=b.z-a.z,n=Math.hypot(dx,dz);
   for(let l=.45;l<n-.2;l+=1.13){
    const x=a.x+dx*l/n,z=a.z+dz*l/n,edge=streets.net.space(x,z,s=>s.road.kind!=="street");
    // Paint the carriageway only, not the dropped kerb or the footway beyond it.
    if(edge>-.35&&edge<2.6)continue;
    // 횡단보도 띠는 솟은 판이 아니라 바닥에 칠한 도료다.
    const ux=dx/n*.235,uz=dz/n*.235,half=Math.min(w,4)/2,vx=dz/n*half,vz=-dx/n*half,y=streetLevels.marking+.003;
    k.face([[x-ux-vx,y,z-uz-vz],[x-ux+vx,y,z-uz+vz],[x+ux-vx,y,z+uz-vz],[x+ux+vx,y,z+uz+vz]],quadFace,streetPalette.crossing,"paint");
   }
  }
  return;
 }
 // The footway beside an artery is swept from its kerb line.
 if(r.kind==="sidewalk"&&streets.walked.has(r.name))return;
 const surface={path:[0xcbb796,streetLevels.path,"dirt"],footbridge:[0xa99371,.11,"pavers"],
  sidewalk:[0xc0b8a9,.026,"pavers"],platform:[0xc4c0b6,.013,"pavers"]}[r.kind];
 if(!surface)return;
 k.strip(p,w,surface[1],surface[0],surface[2]);
}
// 흙길과 따로 난 보행로의 양쪽 가장자리 선. 풀밭과 길이 선 하나로 뚝 끊기지 않게 경계석을 놓을 자리다.
// 다른 길이 지나가는 자리(갈림목, 차도와 그 보도)는 돌을 비워 길이 이어지게 한다.
function pathEdges(lines,streets){
 const size=24,grid=new Map();
 for(const road of lines){
  if(road.kind==="interior")continue;
  const half=road.width/2+(road.kind==="street"?gutter+walkWidth+.1:0);
  for(let i=1;i<road.points.length;i++){
   const a=road.points[i-1],b=road.points[i],piece={a,b,half,road};
   for(let x=Math.floor((Math.min(a.x,b.x)-half)/size);x<=Math.floor((Math.max(a.x,b.x)+half)/size);x++){
    for(let z=Math.floor((Math.min(a.z,b.z)-half)/size);z<=Math.floor((Math.max(a.z,b.z)+half)/size);z++){
     const key=x+","+z;let list=grid.get(key);if(!list)grid.set(key,list=[]);list.push(piece);
    }
   }
  }
 }
 const covered=(x,z,self)=>(grid.get(Math.floor(x/size)+","+Math.floor(z/size))??[]).some(({a,b,half,road})=>{
  if(road===self)return false;
  const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(x-a.x-t*dx,z-a.z-t*dz)<half-.02;
 });
 const edges=[];
 for(const road of lines){
  const footway=road.kind==="sidewalk"&&!streets.walked.has(road.name);
  if(road.kind!=="path"&&!footway)continue;
  const p=road.points,keep=(x,z)=>!covered(x,z,road),lift=footway?.026:streetLevels.path;
  // districtMeshes.strip 과 같은 법선으로 띠의 가장자리를 구한다.
  const sides=p.map((q,i)=>{
   const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)];
   const ax=q.x-a.x,az=q.z-a.z,bx=b.x-q.x,bz=b.z-q.z,la=Math.hypot(ax,az)||1,lb=Math.hypot(bx,bz)||1;
   const nx=az/la+bz/lb,nz=-ax/la-bx/lb,l=Math.hypot(nx,nz)||1;
   const mx=nx/l,mz=nz/l,dot=i===p.length-1?1:Math.abs(mx*bz/lb-mz*bx/lb),r=road.width*.5/Math.max(.62,dot);
   return [{x:q.x+mx*r,z:q.z+mz*r},{x:q.x-mx*r,z:q.z-mz*r}];
  });
  edges.push({points:sides.map(s=>s[0]),side:-1,keep,lift},{points:sides.map(s=>s[1]),side:1,keep,lift});
 }
 return edges;
}
const quadFace=[0,1,2,1,3,2];
function lay(k,quads,y,color,kind){
 for(const q of quads)k.face(q.map(([x,z])=>[x,y,z]),quadFace,color,kind);
}
function disc(k,p,radius,y,color,kind){
 k.polygon(Array.from({length:14},(_,i)=>({x:p.x+Math.cos(i/7*Math.PI)*radius,z:p.z+Math.sin(i/7*Math.PI)*radius})),y,color,kind);
}
// One surface per joined road: asphalt or lane paving, the flush paving that shows
// where the kerb drops at a corner, and the lane markings.
function drawCarriageway(k,chain,streets){
 const {net,busLane,boarding}=streets,road=chain.points[0].road,L=streetLevels;
 if(road.kind==="lane"){
  lay(k,ribbon(chain,h=>[-h,h]),L.lane,0xb6ada0,"pavers");
  for(const p of hairpins(chain))disc(k,p,p.half,L.lane,0xb6ada0,"pavers");
  return;
 }
 lay(k,ribbon(chain,h=>[-h,h]),L.street,0xffffff,"asphalt");
 for(const p of hairpins(chain))disc(k,p,p.half,L.street,0xffffff,"asphalt");
 const back=gutter+walkWidth+.03;
 if(!chain.roads.has(busLane))lay(k,cornerWalks(chain,back),L.walkBase,0xffffff,"walk");
 for(const side of [-1,1]){
  const quads=ribbon(chain,h=>side>0?[h-.05,h+back]:[-h-back,-h+.05]).filter((_,i)=>{
   const f=chain.frames[i];
   return !boarding(f.q.road,{x:(f.p.x+f.q.x)/2,z:(f.p.z+f.q.z)/2,nx:-side*f.dz,nz:side*f.dx});
  });
  lay(k,quads,L.walkBase,0xffffff,"walk");
 }
 if(chain.roads.has(busLane)){
  // The collision surface has a round end. Continue the asphalt to that
  // edge, with a flush stone border where the plaza meets the turning bay.
  const {q,dx,dz}=chain.frames.at(-1);
  const cap=r=>Array.from({length:17},(_,i)=>{
   const a=Math.PI*i/16,u=Math.cos(a)*r,v=Math.sin(a)*r;
   return {x:q.x-dz*u+dx*v,z:q.z+dx*u+dz*v};
  });
  k.polygon(cap(q.half+gutter),L.walkBase,0xffffff,"walk");
  k.polygon(cap(q.half),L.street,0xffffff,"asphalt");
  return;
 }
 const half=road.width/2,start=(chain.trim[0]?.s??0)+.6,end=chain.length-(chain.trim[1]?.s??0)-.6;
 const crossed=u=>chain.marks.some(m=>Math.abs(u-m.d)<m.half+.5);
 // The centre line stops inside another carriageway, the edge line also at an alley mouth.
 const centre={start,end,blocked:(x,z,u)=>crossed(u)||net.space(x,z,s=>s.line===chain||s.road.kind!=="street")<.6};
 const edge={start,end,blocked:(x,z,u)=>crossed(u)||net.space(x,z,s=>s.line===chain||!kerbedKind(s.road.kind))<.5};
 const paint=(quads,color)=>lay(k,quads,L.marking,color,"paint");
 if(half>=6.5){
  for(const o of [-.13,.13])paint(lineRuns(chain,o,.11,centre),streetPalette.yellow);
  for(const o of [-.5,.5])paint(lineRuns(chain,h=>o*h,.11,{...centre,dash:3,gap:5}),streetPalette.white);
  for(const o of [-1,1])paint(lineRuns(chain,h=>o*(h-.28),.11,edge),streetPalette.white);
 }else if(half>=3.4){
  paint(lineRuns(chain,0,.11,centre),streetPalette.yellow);
  for(const o of [-1,1])paint(lineRuns(chain,h=>o*(h-.25),.10,edge),streetPalette.white);
 }
}
function grassyMound(k,m,index){
 const {vertices,indices}=moundMesh(m);
 const color=m.name===twinTombName?0x92ac68:m.name==="천마총"?0x92aa66:[0x8eac63,0x97ad69,0x9db272,0x9ab069][index%4];
 k.face(vertices,indices,color,"grass");
}
function drawWall(k,wall){
 for(let i=1;i<wall.points.length;i++){
  const a=wall.points[i-1],b=wall.points[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
  if(len<.05)continue;
  const yaw=Math.atan2(-dz,dx),n=Math.ceil(len/3.7),fence=wall.kind==="fence";
  for(let j=0;j<n;j++){
   const t=(j+.5)/n,x=a.x+t*dx,z=a.z+t*dz,width=len/n;
   if(fence){
    k.piece(x,1.02,z,width+.04,.11,.10,0x775c47,yaw);
    k.piece(x,.57,z,width+.04,.10,.10,0x775c47,yaw);
    k.piece(x,.66,z,.13,1.32,.13,0x6d513e,yaw);
   }else{
    k.piece(x,.66,z,width+.02,1.32,.48,0xbcae98,yaw);
    k.piece(x,.47,z,width+.02,.025,.489,0x938b79,yaw);
    k.piece(x,.92,z,width+.02,.023,.489,0x938b79,yaw);
    k.piece(x,1.31,z,width+.046,.19,.65,0x666b65,yaw);
    k.piece(x,1.43,z,width+.03,.12,.31,0x74776d,yaw);
   }
  }
 }
}
function contains(p,polygon){
 let inside=false;
 for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
  const a=polygon[i],b=polygon[j];
  if((a.z>p.z)!==(b.z>p.z)&&p.x<(b.x-a.x)*(p.z-a.z)/(b.z-a.z)+a.x)inside=!inside;
 }
 return inside;
}
function waterFeature(root,park,rng){
 const outline=park.points.map(({x,z})=>({x,y:z}));
 function plot(points,material,y){
  const shape=new T.Shape(points.map(p=>new T.Vector2(p.x,-p.y)));
  const mesh=new T.Mesh(new T.ShapeGeometry(shape),material);
  mesh.rotation.x=-Math.PI/2;mesh.position.y=y;root.add(mesh);return mesh;
 }
 if(park.name==="남천"){
  const water=pondWater(T);plot(outline,water,.018);return water;
 }
 const x=outline.reduce((n,p)=>n+p.x,0)/outline.length,y=outline.reduce((n,p)=>n+p.y,0)/outline.length;
 const placed=p=>({x:p.x,z:p.y});
 return buildPalacePond(T,{x,y,outline},{plot,placed,rand:rng,
  matte:color=>new T.MeshStandardMaterial({color,roughness:.86})});
}
function* streetFurniture(k,p,nearest,isStation,glowMat){
 const fixtures=new T.Group(),{rise,net}=gyeongjuStreets();
 const lines=roads.filter(r=>r.kind==="street"&&r.points[0].x>-3000&&
  (r.name==="포석로"||r.name==="태종로"||r.name==="계림로"));
 const points=[];
 if(isStation){
  const yaw=2.53,s=Math.sin(yaw),c=Math.cos(yaw);
  for(const u of [-27,-9,9,27])points.push({x:p.x+u*c+18*s,z:p.z-u*s+18*c,tx:c,tz:-s});
 }else{
  for(const r of lines){
   let next=16;
   for(let i=1;i<r.points.length;i++){
    const a=r.points[i-1],b=r.points[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    if(!len)continue;
    const width=r.width*.5+2.1;
    while(next<len){
     const x=a.x+dx*next/len+dz*width/len,z=a.z+dz*next/len-dx*width/len;
     points.push({x,z,tx:dx/len,tz:dz/len});next+=33;
    }
    next-=len;
   }
  }
 }
 function freeSpot(x,z,tx,tz,radius){
  for(const offset of [0,-1.4,1.4,-2.8,2.8]){
   const px=x+tx*offset,pz=z+tz*offset;
   // Crossings and pedestrian lanes can be walkable across the carriageway.
   if(net.space(px,pz)<radius+.16)continue;
   if([[0,0],[radius,0],[-radius,0],[0,radius],[0,-radius]].every(([u,v])=>gyeongjuWalkable({x:px+u,z:pz+v})))return {x:px,z:pz};
  }
  return null;
 }
 for(const [i,place] of points.entries()){
  yield;
  const {tx,tz}=place,lamp=freeSpot(place.x,place.z,tx,tz,.27);
  if(!lamp)continue;
  const {x,z}=lamp;
  gardenLamp(T,fixtures,x,z,isStation?5.9:4.1,glowMat);
  k.lifted(rise(x,z),()=>k.staticModel(fixtures));fixtures.clear();
  if(isStation||i%4!==0)continue;
  const q=nearest(x,z),dx=q?x-q.x:1,dz=q?z-q.z:1,n=Math.hypot(dx,dz)||1;
  const planter=freeSpot(x+dx/n*.65,z+dz/n*.65,tx,tz,.44);
  if(!planter)continue;
  const {x:cx,z:cz}=planter;
  streetPlanter(T,fixtures,cx,cz,i);
  k.lifted(rise(cx,cz),()=>k.staticModel(fixtures));fixtures.clear();
 }
}
export function obstacleGrid(){
 const cells=new Map(),size=32,tag=(x,z)=>Math.floor(x/size)+":"+Math.floor(z/size);
 for(const b of buildings){
  if(b.kind==="cafe"||b.kind==="market"||b.kind==="gate"||b.kind==="observatory")continue;
  const xs=b.points.map(p=>p.x),zs=b.points.map(p=>p.z),bound={x0:Math.min(...xs),x1:Math.max(...xs),z0:Math.min(...zs),z1:Math.max(...zs)};
  for(let x=Math.floor(bound.x0/size);x<=Math.floor(bound.x1/size);x++)for(let z=Math.floor(bound.z0/size);z<=Math.floor(bound.z1/size);z++){
   const id=x+":"+z;let list=cells.get(id);if(!list)cells.set(id,list=[]);list.push(b);
  }
 }
 return p=>(cells.get(tag(p.x,p.z))??[]).some(b=>contains(p,b.points));
}
function stationPlanter(k,{x,z,bed}){
 const {width:w,depth:d,yaw}=bed,at=localFrame(x,z,yaw);
 // The lawn is 9 cm under the plaza datum. Sink the masonry below both
 // surfaces and set the soil just beneath the pale granite coping.
 k.piece(x,.03,z,w-.05,.34,d-.05,0x928e81,yaw);
 const rim=.13;
 for(const side of [-1,1]){
  const a=at(0,side*(d-rim)/2),b=at(side*(w-rim)/2,0);
  k.piece(a.x,.24,a.z,w,.1,rim,0xbab4a4,yaw);
  k.piece(b.x,.24,b.z,rim,.1,d-2*rim,0xbab4a4,yaw);
 }
 const u=w/2-.1,v=d/2-.1;
 k.polygon([at(-u,-v),at(u,-v),at(u,v),at(-u,v)],.217,0x805d40,"dirt");
}
function* buildDistrict(root,eye,isStation,kit,glowMat,waterMaterials,bridgeRoof,insideBuilding,stationGlass,motion){
 const k=districtMeshes(root,{lod:true,streaming:true,pavingIndex:kit.paving}),relevant=x=>stationSide(x)===isStation;
 const tasks=nearbyConstruction(eye,k,motion),add=tasks.add;
 if(isStation)terrain(k,-6530,4150,840,840);else terrain(k,240,150,1950,1800);
 yield* publishEntryFloor(root,k);
 const lines=roads.filter(r=>relevant(r.points[0].x)),rng=randomSeed(2155),streets=gyeongjuStreets();
 const nearest=roadIndex(lines);
 yield;
 const nearestPoseok=roadIndex(lines.filter(r=>r.kind==="street"&&r.name==="포석로"));
 if(isStation){
  const at=places.stationExit;
  k.polygon(stationSquare,-.034,0xb8b4a7,"pavers");
  k.polygon(stationBusBay,streetLevels.street,0xffffff,"asphalt");
  busShelter(k,places.stationBus,transferShelterYaw.stationBus,"경주역");
  add(at,()=>stationHall(k,at,stationGlass,glowMat));
  for(const tree of gyeongjuPlantings(parks,roads,at,mounds).stationTrees)stationPlanter(k,tree);
 }else{
  add(places.cheomseongdae,function*(){
   root.userData.flowers=yield* observatoryGarden(root,places.cheomseongdae,nearest);
  });
  for(const [p,yaw,label] of [[places.townBus,transferShelterYaw.townBus,"천마총후문 · 황리단길"],[places.townReturnBus,transferShelterYaw.townReturnBus,"경주역 방면"]]){
   add(p,()=>k.lifted(streets.rise(p.x,p.z),()=>busShelter(k,p,yaw,label)));
  }
  for(const p of parks){
   if(!relevant(p.points[0].x)||p.kind==="water")continue;
   add(p.points[0],()=>k.polygon(p.points,-.045,p.kind==="wood"?0x879858:0x9cb16d,"grass"));
  }
  mounds.forEach((m,i)=>add(m,()=>{
   grassyMound(k,m,i);
   if(m.name==="천마총")drawCheonma(k,glowMat);
  }));
  add(places.michu,()=>drawMichu(k));
  for(const wall of walls)add(wall.points[0],()=>drawWall(k,wall));
  for(const room of marketRooms)add(room,()=>drawMarket(k,room));
  for(const dock of gyeongjuBikeDocks)add({x:kit.wx(dock.x),z:kit.wz(dock.y)},()=>drawGyeongjuBikeDockSteps(k,kit,dock));
  add(places.magnolia,()=>magnolia(k,places.magnolia));
  add(places.woljeong,()=>drawWoljeongSteps(k,footbridge,glowMat,bridgeRoof));
  add(places.woljeong,()=>drawRaftPiers(k));
  for(const {center,yaw,width} of tombGates)add(center,()=>stoneGate(k,center,yaw,width));
 }
 // Long streets may cross the player's block far from their first vertex.
 const closest=points=>points.reduce((a,b)=>(b.x-eye.x)**2+(b.z-eye.z)**2<(a.x-eye.x)**2+(a.z-eye.z)**2?b:a);
 for(const r of lines)add(closest(r.points),()=>drawRoad(k,r,streets));
 const wear=laneWear();
 for(const chain of streets.net.chains){
  if(!relevant(chain.points[0].x))continue;
  add(closest(chain.points),()=>drawCarriageway(k,chain,streets));
  if(!chain.roads.has(streets.busLane))wear.street(chain,streets.net);
 }
 const tracks=wheelMesh(wear,streetLevels.street+.004);
 if(tracks)root.add(tracks);
 // Granite kerbs, gutters and raised footways, one mesh per block.
 for(const cell of kerbCells(streets.sections.filter(s=>relevant(s.a.x)),90)){
  add(cell,function*(){
   const mesh=kerbMesh(cell.sections,()=>streetLevels.street,{flat:true});
   mesh.userData.viewRange=250;root.add(mesh);mesh.updateMatrixWorld(true);
   yield mesh;
  });
 }
 // 흙길·보행로와 풀밭 사이의 낮은 경계석, 구획마다 한 덩어리.
 for(const cell of edgingCells(pathEdges(lines,streets),90)){
  add(cell[0].points[0],function*(){
   const mesh=edgingMesh(cell,{flat:true,slim:true,width:.12,rise:.04,sink:.1,step:1.2});
   if(!mesh)return;
   mesh.userData.viewRange=170;root.add(mesh);mesh.updateMatrixWorld(true);
   yield mesh;
  });
 }
 for(const [i,b] of buildings.entries()){
  if(b.kind==="building"&&relevant(b.points[0].x))add(b.points[0],()=>drawBuilding(k,b,i,nearest,insideBuilding,nearestPoseok));
  if(i%128===127)yield;
 }
 function* landscape(){
  if(isStation)hills(k,-6530,4150,545,658);
  yield;
  if(!isStation)for(const p of parks){
   if(relevant(p.points[0].x)&&p.kind==="water"){waterMaterials.push(waterFeature(root,p,rng));yield;}
  }
  let treeBase=0;
  const treeKit=makeTreeBuilder(T,null,{onDeciduous:(x,z,h)=>kit.crowns?.add(x,z,h,treeBase),snapshotPart:mesh=>{mesh.position.y+=treeBase;k.treePart(mesh);mesh.position.y-=treeBase;},registerCrownLod:registerDistrictLod,rand:rng,clearance:{meshFits:()=>true,trim:()=>true}});
  yield;
  if(!isStation)for(let i=0;i<60;i++){
   const s=4.4*i,side=i%2?17+i*17%26:-(33+i*7%12);
   treeBase=hillHeight(s,side);
   treeKit.grow(1120-s,hillCenterZ+side,{height:4.8+i*7%4,style:i%3?"cloud":"column",palette:["pine","deep","amber","olive"][i%4]});
   yield;
  }
  treeBase=0;
  for(const tree of gyeongjuPlantings(parks,roads,places.stationExit,mounds).trees){
   if(!relevant(tree.x))continue;
   treeBase=streets.rise(tree.x,tree.z);
   treeKit.grow(tree.x,tree.z,tree);yield;
  }
  treeBase=0;
  yield* streetFurniture(k,places.stationExit,nearest,isStation,glowMat);
  if(!isStation)addStreetService(root,
    sideRuns(streets.sections,s=>s.road.kind==="street"&&s.road.width<11&&s.a.x>-3000&&s.a.z<0),
    (x,z)=>streets.rise(x,z),(x,z)=>streets.net.space(x,z)>.4&&gyeongjuWalkable({x,z}),18);
 }
 yield* tasks.assemble(landscape());
}
export function createGyeongjuScene(outdoors,origin,kit,walkerModels){
 const station=new T.Group(),town=new T.Group(),temple=new T.Group(),restaurant=marketRooms.find(r=>r.id==="restaurant");
 let staff,canyonStaff,updateTemple;
 const lampMaterial=new T.MeshStandardMaterial({color:0xffe1b5,emissive:0xffcc79,emissiveIntensity:0,roughness:.5});
 const reflectedSky=new T.Color(0x7896a3),lobbyGlow=new T.Color(0xd1aa80);
 const stationGlass=paneFinish(new T.MeshStandardMaterial({vertexColors:true,roughness:.36,emissive:reflectedSky,emissiveIntensity:.18}),{depth:.85,front:.2});
 const bridgeRoof=illuminatedRoofMaterial();
 const insideSolid=obstacleGrid();
 station.name="경주역 광장";town.name="경주 역사유적지구";temple.name="불국사";
 const amusement=new T.Group();
 amusement.name="달마루랜드";
 // Invisible groups still update their entire matrix hierarchy. Keep district
 // resources and partially built streets ready, but traverse only the active one.
 let active;
 function selectDistrict(next){
  if(next===active)return;
  active?.removeFromParent();
  active=next;outdoors.add(active);
  lastQuality=undefined;
  kit.refreshShadows?.();
 }
 let updateAmusement,parkClock=Date.now();
 const poseBeach=createBeachBathers(T,kit);
 const marker=buildCoastActionMarker(outdoors,outdoors,()=>.01);
 const updateRaft=createRaftScene(town);
 const updateHorizon=mountainHorizon(town);
 let raftLift=0;
 // Keeping the same light count across transfers lets existing materials reuse their GPU programs.
 const glow=new T.PointLight(0xffc576,0,28,1.3);glow.position.set(places.cheomseongdae.x+2,3.2,places.cheomseongdae.z+5);
 const bridgeLight=new T.PointLight(0xffc48a,0,45,1.0);
 bridgeLight.position.set(places.woljeong.x,7,places.woljeong.z);
 const displayLamp=new T.PointLight(0xffe7b7,0,10,1.45);
 const exhibitPosition=new T.Vector3(-137.75,2.8,-273.6);
 const exit=places.stationExit,doorwayPosition=new T.Vector3(exit.x+1.3,3.8,exit.z-1.8);
 const altarLights=worshipHalls.map(b=>{
  const p=templeAxis(b.u,b.v);
  return new T.Vector3(p.x,b.floor+b.plinth+2.9,p.z);
 });
 displayLamp.position.copy(exhibitPosition);outdoors.add(glow,bridgeLight,displayLamp);
 if(kit.prepareScenery)for(const district of [station,town,temple]){
  district.addEventListener("childadded",({child})=>child.traverse(kit.prepareScenery));
 }
 const builders=new Map(),buildEye=new T.Vector3(),lastEye=new T.Vector3(Infinity,0,0),waterMaterials=[],templeWaters=[];
 const defaultFocalLength=1/Math.tan(57*Math.PI/360);
 let lastZoom=0,lastQuality,updateObservatory;
 function* buildTemple(){
  const k=districtMeshes(temple,{lod:true,streaming:true,pavingIndex:kit.paving});
  terrain(k,templeOrigin.x,templeOrigin.z+130,860,820);
  yield* publishEntryFloor(temple,k);
  updateTemple=createBulguksaPagodas(temple,kit);
  hills(k,templeOrigin.x,templeOrigin.z+130,690,10834);
  yield* buildBulguksa(k,buildEye,(points,rng)=>templeWaters.push(waterFeature(temple,{points},rng)));
 }
 const uploads=[];
 const motion={x:0,z:0};
 function ensure(isStation,isTemple,camera){
  selectDistrict(isTemple?temple:isStation?station:town);
  uploads.length=0;
  if(active.userData.sceneryReady)return;
  let steps=builders.get(active);
  if(!steps){
   steps=isTemple?buildTemple():buildDistrict(active,buildEye,isStation,kit,lampMaterial,waterMaterials,bridgeRoof,insideSolid,stationGlass,motion);
   builders.set(active,steps);
  }
  buildEye.copy(camera.position);
  const deadline=performance.now()+4;
  do{
   const step=steps.next();
   if(step.done){active.userData.sceneryReady=true;builders.delete(active);break;}
   if(step.value?.isMesh)uploads.push(step.value);
  }while(uploads.length<8&&performance.now()<deadline);
 }
 return {cupAngle:(...args)=>updateAmusement?.cupAngle(...args)??null,visitors:parkVisitors,benches:cityBenches,beachAppearance,poseBeach,playerWater,
  waterEye(player,clock,first){
   const w=playerWater(player,clock);
   return inSwimmingDepth(w)?w.level+(first?.29:.5):w?.kind==="river"?w.level+(first?.93:.80):null;
  },entryReady(camera){
   if(active===amusement)return Boolean(updateAmusement);
   const floor=entryFloors.get(active);
   return Boolean(floor?.length&&floor.every(mesh=>mesh.layers.test(camera.layers)));
  },surface(world){
   if(isRaftBus(world.bus?.index))return RAFT_DECK_HEIGHT+raftLift;
   const p={x:world.x-origin.x,z:world.y-origin.y};
   if(inAmusementPark(p)){
    const w=playerWater(world,parkClock);
    return boardingHeight(world)??(w?w.level-w.depth:0);
   }
   if(inBulguksa(p))return templeHeight(p);
   return insideObservatory(p)?tower.landing:raftPierHeight(p)||footbridge.surface(p)||
    Math.max(gyeongjuMoundHeight(p,world.up),gyeongjuWallTop(p),gyeongjuStreets().rise(p.x,p.z));
  },cameraBlocked(world,y){
   const local={x:world.x-origin.x,z:world.y-origin.y};
   if(inAmusementPark(local))return parkSolid(local,y);
   if(inBulguksa(local))return templeCameraBlocked(local,y);
   const turf=gyeongjuMoundHeight(local,true);
   if(inCheonmaHall(local))return y>3.05&&y<turf+.08;
   if(y<turf)return true;
   if(observatoryCameraBlocked(local,y)||footbridge.cameraBlocked(local,y))return true;
   if(y<.04||y>7)return false;
   const p=local;
   if(marketCameraBlocked(p,y))return true;
   return y<4.2&&insideSolid(p);
  },update(state,night,camera,raft,rowing,models,season,fog=0,quality="high",seatVelocity){
   parkClock=state.clock??Date.now();
   const player={x:state.me.x-origin.x,z:state.me.y-origin.y};
   if(inAmusementPark(player)){
    selectDistrict(amusement);
    displayLamp.intensity=0;
    updateAmusement??=buildGyeongjuWorld(T,amusement,kit,walkerModels.poseCupGrip);
    const seatSpeed=updateAmusement(camera,state.amusementRide,state.clock??Date.now(),state.amusementSessions??[],models,night,player,seatVelocity);
    if(Math.hypot(state.me.x-canyonDining.center.x,state.me.y-canyonDining.center.y)<55){
     if(!canyonStaff){
      const room=new T.Group();room.position.set(canyonDining.center.x-origin.x,0,canyonDining.center.y-origin.y);
      amusement.add(room);canyonStaff=makeDiningStaff(T,room,kit,canyonDining,walkerModels);
     }
     canyonStaff.update(state.clock??Date.now(),state.diningService??[]);
    }
    marker(state.photoCapture?null:state.gyeongjuMarker,camera);
    return seatSpeed;
   }
   const isStation=stationSide(camera.position.x),isTemple=inBulguksa(camera.position);
   motion.x=state.me.vx||0;motion.z=state.me.vy||0;
   ensure(isStation,isTemple,camera);
   if(isTemple){
    updateTemple?.(camera.position);
    tickWater(templeWaters,((state.clock??Date.now())/1000)%14400,night);
   }
   // The station, tomb exhibit and temple halls share one interior light.
   const altar=isTemple&&altarLights.find(p=>Math.hypot(p.x-camera.position.x,p.z-camera.position.z)<19);
   displayLamp.position.copy(altar||(isStation?doorwayPosition:exhibitPosition));
   displayLamp.distance=altar?13:isStation?20:10;
   displayLamp.intensity=altar?15+night*5:isStation?6+night*1.5:Math.hypot(camera.position.x-exhibitPosition.x,camera.position.z-exhibitPosition.z)<38?12:0;
   if(isStation)stationGlass.emissive.copy(reflectedSky).lerp(lobbyGlow,night);
   if(!isStation&&Math.hypot(camera.position.x-restaurant.x,camera.position.z-restaurant.z)<55){
    staff??=createMarketStaff(town,kit,walkerModels);
    staff.update(state.clock??Date.now(),state.diningService??[]);
   }
   if(!isStation&&!isTemple){
    updateHorizon(camera.position,night,fog);
    const flowers=town.userData.flowers;
    if(flowers)flowers.visible=season!=="winter"&&flowers.geometry.boundingSphere.center.distanceToSquared(camera.position)<(quality==="low"?46:quality==="medium"?76:110)**2;
    const clock=state.clock??Date.now();
    raftLift=raftHeave(clock);updateRaft(clock,camera.position,raft,rowing);
    tickWater(waterMaterials,(clock/1000)%14400,night);
   }
   const zoomScale=camera.projectionMatrix.elements[5]/defaultFocalLength;
   if(!isStation&&!isTemple){
    updateObservatory??=createCheomseongdae(town,kit);
    updateObservatory(camera,zoomScale);
   }
   const rescan=lastQuality!==quality||lastEye.distanceToSquared(camera.position)>64||Math.abs(zoomScale-lastZoom)>.025*zoomScale;
   if(rescan){
    lastQuality=quality;
    lastEye.copy(camera.position);
    lastZoom=zoomScale;
   }
   // A streamed mesh may extend an existing cell. Recheck it without visiting
   // every previously published batch, even when only a handful arrived.
   if(rescan||uploads.length)updateDistrictBatches(active,camera,zoomScale,quality==="low"?.56:quality==="medium"?.78:1,rescan?active.children:uploads);
   lampMaterial.emissiveIntensity=night*1.25;
   bridgeRoof.emissiveIntensity=night*.16;
   glow.intensity=night*13;
   bridgeLight.intensity=night*22;
   marker(state.photoCapture?null:state.gyeongjuMarker,camera);
  }};
}
