// 포항의 차도 그물과 연석. 장면(coast-streets.js)과 바닥 높이(coast-scene.js)가 같은 구간을 쓴다.
// three 를 쓰지 않으므로 검증 스크립트에서도 불러올 수 있다.
import {geo,route,sideStreets,transitRoads,harborStops} from "./pohang-layout.js";
import {upperRoadEdge,sandEdge} from "./pohang-beach-profile.js";
import {streetNetwork,kerbContact,kerbHeight,gutter,stoneWidth} from "./street-kit.js";

// 땅, 연석이 낮아진 곳에서 드러나는 평평한 보도 면, 차도 면, 차선의 높이.
export const landLevel=1.85,walkBase=1.898,roadLevel=1.928,markLevel=1.946;
// 연석 앞면에서 보도 뒤끝까지. 큰길은 3 m 남짓, 이면도로는 걸어 다닐 수 있는 폭(가장자리+1.55 m)에 맞춘다.
export const walkWidth={street:2.7,side:1.25};
export const walkTop=roadLevel+kerbHeight+.005;
// 정류장 승강장은 올림 보도보다 살짝 높게 덮는다.
export const platformTop=walkTop+.008;

const length=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const roadKey=p=>p.x.toFixed(1)+","+p.z.toFixed(1);
// 버스 노선 도로, 해안 간선, 이면도로를 겹치지 않게 모은 선분 목록.
export function harborSegments(){
 const list=[],seen=new Set(),grid=new Map(),spatialKey=p=>Math.floor(p.x/70)+","+Math.floor(p.z/70);
 function add(a,b,width,oneWay,source){
  const len=length(a,b);if(len<.2)return;
  const key=[roadKey(a),roadKey(b)].sort().join(":");if(seen.has(key))return;
  if(source!=="transit"){
   const mid={x:(a.x+b.x)/2,z:(a.z+b.z)/2},others=grid.get(spatialKey(mid))??[];
   // Older map strokes can span several surveyed segments. Drop only a parallel
   // centre line; adjacent divided roads and side streets remain independent.
   if(others.some(r=>{
    const l=length(r.a,r.b),dx=(r.b.x-r.a.x)/l,dz=(r.b.z-r.a.z)/l;
    if(Math.abs(dx*(b.x-a.x)/len+dz*(b.z-a.z)/len)<.965)return false;
    const t=(mid.x-r.a.x)*dx+(mid.z-r.a.z)*dz;
    return t>=-2&&t<=l+2&&Math.abs((mid.x-r.a.x)*dz-(mid.z-r.a.z)*dx)<1.5;
   }))return;
   // 옛 지도의 굵은 선이 실측한 버스 노선 도로를 몇 미터 비켜서 따라가는 곳도 같은 길이다.
   // 처음부터 끝까지 나란한 실측 차도와 겹치거나 맞닿으면 그리지 않는다.
   const beside=t=>{
    const p={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t},u=Math.floor(p.x/70),v=Math.floor(p.z/70);
    for(let i=u-1;i<=u+1;i++)for(let j=v-1;j<=v+1;j++)for(const r of grid.get(i+","+j)??[]){
     if(r.source!=="transit")continue;
     const l=length(r.a,r.b),dx=(r.b.x-r.a.x)/l,dz=(r.b.z-r.a.z)/l;
     if(Math.abs(dx*(b.x-a.x)/len+dz*(b.z-a.z)/len)<.94)continue;
     const s=(p.x-r.a.x)*dx+(p.z-r.a.z)*dz;
     if(s>=-1&&s<=l+1&&Math.abs((p.x-r.a.x)*dz-(p.z-r.a.z)*dx)<(r.width+width)/2+1)return true;
    }
    return false;
   };
   if(beside(.15)&&beside(.5)&&beside(.85))return;
  }
  const r={a,b,width,oneWay,source};list.push(r);seen.add(key);
  if(source==="side")return;
  for(let x=Math.floor((Math.min(a.x,b.x)-4)/70);x<=Math.floor((Math.max(a.x,b.x)+4)/70);x++)
   for(let z=Math.floor((Math.min(a.z,b.z)-4)/70);z<=Math.floor((Math.max(a.z,b.z)+4)/70);z++){
    const k=x+","+z;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(r);
   }
 }
 for(const r of transitRoads)add(r.a,r.b,r.width,r.oneWay,"transit");
 for(let j=1;j<route.length;j++)add(route[j-1],route[j],11.5,false,"arterial");
 for(const coords of geo.coastRoads){
  for(let j=1;j<coords.length;j++){
   const [x,z]=coords[j-1],[u,v]=coords[j];
   if(Math.min(z,v)<-1090||Math.max(z,v)>415)continue;
   add({x,z},{x:u,z:v},10,false,"arterial");
  }
 }
 for(const r of sideStreets)add(r.a,r.b,r.width,false,"side");
 return list;
}
// 해변 산책로(포장 띠·자전거길·광장)가 차도에 바로 붙는 구간.
// 이쪽은 보도를 따로 올리지 않고 경계석만 세운다.
export const seafront=(x,z)=>z>=-833&&z<=284&&x>upperRoadEdge(z)-1.2&&x<sandEdge(z)+1;

// 정류장. 버스가 서는 줄(berth)을 기준으로 앞(along)과 대합소 쪽(across) 좌표를 쓴다.
function stopFrame(stop){
 const {x,z,yaw}=stop.berth,tx=Math.sin(yaw),tz=Math.cos(yaw);
 let nx=-tz,nz=tx,shelter=(stop.shelter.x-x)*nx+(stop.shelter.z-z)*nz;
 if(shelter<0){nx=-nx;nz=-nz;shelter=-shelter;}
 // 버스가 서는 줄에서 차도 가장자리까지.
 const edge=stop.roadWidth/2-stop.laneOffset;
 return {stop,x,z,yaw,tx,tz,nx,nz,shelter,edge,at:(along,across)=>({x:x+tx*along+nx*across,z:z+tz*along+nz*across})};
}
// 승강장: 경계석 뒤에서 대합소 뒤까지 올림 보도 높이로 깐 판.
export function stopPlatforms(){
 return harborStops.map(stop=>{
  const f=stopFrame(stop);
  return {...f,from:f.edge+gutter+stoneWidth,to:f.shelter+1.68,back:-7.8,front:8.3};
 });
}
// 정류장 앞 횡단보도. 버스가 서는 자리에서 13.2 m 앞, 차도를 가로지른다.
export function stopCrossings(){
 const out=[];
 for(const stop of harborStops){
  if(stop.oneWay||stop.roadWidth<6.4)continue;
  const f=stopFrame(stop),centre=f.edge-stop.roadWidth/2,reach=stop.roadWidth/2+3;
  out.push({a:f.at(13.2,centre-reach),b:f.at(13.2,centre+reach),width:3.1,frame:f,centre});
 }
 return out;
}
let cached;
export function pohangStreets(){
 if(cached)return cached;
 const segments=harborSegments();
 const roads=segments.map(s=>({kind:s.source==="side"?"side":"street",width:s.width,oneWay:Boolean(s.oneWay),source:s.source,points:[s.a,s.b]}));
 const net=streetNetwork(roads,{alike:(a,b)=>a.kind===b.kind&&a.oneWay===b.oneWay});
 const crossings=stopCrossings(),platforms=stopPlatforms();
 const sections=net.kerbs({cuts:crossings,step:2.5,
  paved(road,side,at){
   const reach=road.width/2+gutter+1;
   return seafront(at.x+at.nx*reach,at.z+at.nz*reach)?0:walkWidth[road.kind];
  }});
 const contact=kerbContact(sections),lift=roadLevel-landLevel+.005;
 cached={net,sections,segments,crossings,platforms,
  // 보도·연석·승강장 위에서 땅(1.85 m)보다 올라가는 높이.
  rise(x,z){
   for(const p of platforms){
    const dx=x-p.x,dz=z-p.z,along=dx*p.tx+dz*p.tz;
    if(along<p.back||along>p.front)continue;
    const across=dx*p.nx+dz*p.nz;
    if(across>=p.from&&across<=p.to)return platformTop-landLevel;
   }
   const h=contact(x,z);
   return h>.001?h+lift:0;
  }
 };
 return cached;
}
