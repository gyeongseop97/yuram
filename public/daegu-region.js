import {visitorLots} from "./daegu-city-parks.js";
import {gatRoad,gatTrail,gatStops,mountainStops,mountainRoad,mountainZone,mountainAt} from "./palgong.js";
import {addLandmarks,addZone} from "./layout.js";
import {daeguPoint,inDaeguSpace,localDaegu} from "./region-coordinates.js";
import {buildings,daeguWalkable,nearestPlace,parks,places,roads} from "./daegu-layout.js";
import {walkClear} from "./daegu-footing.js";
import {obstacleCount,obstaclesSince} from "./daegu-obstacles.js";
import {venueFloor,levels} from "./daegu-venue.js";
import {shops} from "./shopping-street.js";
import {route} from "./daegu-path.js";
import {stands} from "./daegu-counters.js";
import {cafeEntrance,cafeInside,riverCafe} from "./daegu-river-cafe.js";
import {railLine,streetStops} from "./daegu-travel.js";
import {transitStops,linesAt,lineNames,nearbyStop,destinations as trips} from "./daegu-transit.js";
import {metroCentres} from "./daegu-metro.js";
import {cityLines} from "./daegu-services.js";
import {carRentals} from "./daegu-car.js";
import {daeguBikeDocks} from "./daegu-bike.js";
import {railStops} from "./daegu-sites.js";
import {homeSites} from "./economy-trade.js";
import {visitCounters} from "./daegu-food.js";
export {closestMenu} from "./daegu-food.js";
export {counters} from "./daegu-counters.js";
export {daeguOrigin,localDaegu} from "./region-coordinates.js";
export {createVenueClient} from "./daegu-venue-client.js";
export {createDaeguTravel} from "./daegu-travel.js";

import {insideChurch} from "./daegu-cathedral.js";
export {churchAction,churchDoor,churchEntry,altar} from "./daegu-cathedral.js";
export const enteringBikeInterior=(from,to)=>cafeInside(localDaegu(to))||insideChurch(localDaegu(to))||venueFloor(localDaegu(from))<0&&venueFloor(localDaegu(to))>=0;
const notes={
 square:"옛 대구백화점 앞, 동성로와 동성로6길이 만나는 열린 무대예요. 무대 앞에서 기타 버스킹을 해 보세요. 남쪽 보행자 거리에서는 플리마켓이 열려요.",
 club:"동성로4길 클럽골목이에요. 펄스 클럽 안쪽 DJ 부스에서 음악을 고르고, 입구 옆 바에서 술을 주문해 보세요.",
 station:"동대구역 광장에서 여행을 시작해요. 역 앞 도시철도 표지에서 중앙로로 이동하면 동성로가 가까워요. 다른 도시로 갈 때는 이곳에서 KTX를 선택하세요.",
 jungang:"동쪽으로 한 블록만 걸으면 동성로예요. 남쪽 큰길은 반월당으로 이어집니다.",
 dongseong:"야외무대와 작은 상점이 이어지는 보행자 거리예요. 남쪽으로 걸어서 오른편 상점을 구경하고 맞은편 반짝상가에도 들어가 보세요.",
 venue:"네컷사진을 찍고 카페에서 잠시 쉬어 가세요. 계단과 엘리베이터로 노래방, 클럽과 옥상 정원에 갈 수 있어요.",
 banwoldang:"큰길을 따라 서쪽으로 가면 근대골목, 동쪽으로 가면 삼덕동과 신천이에요.",
 park:"교동과 동성로 사이의 녹지예요. 벤치에서 친구와 만나 산책을 시작해 보세요.",
 gyodong:"골목의 간판에 불이 들어오는 저녁, 심야식당에서 친구와 한잔해 보세요.",
 samdeok:"작은 가게를 지나 동남쪽으로 가면 방천시장과 김광석길이 나와요.",
 kim:"야외공연장 마이크 앞에서 기타를 연주해 보세요. 친구에게도 연주가 들려요.",
 sincheon:"물길을 따라 남북으로 이어진 둔치예요. 강 건너로 가는 길은 다리를 따라 안내해요.",
 seomun:"간식을 골라 보고 꿀떡 배달도 맡아 보세요. 동쪽 서문시장역에서 명덕역으로 가는 모노레일을 탈 수 있어요.",
 gyesan:"두 첨탑 사이의 정문으로 들어가세요. 성당 안 중앙 통로를 따라 제대 앞에 서면 기도할 수 있어요.",
 suseong:"북쪽 선착장에서 오리배를 빌릴 수 있어요. 호숫가 길은 한 바퀴 걸어서 돌아오기 좋아요.",
 apsan:"중앙 승강장에서 문이 열린 객실에 타세요. 산정승강장에서 내리면 전망대까지 걸어갈 수 있어요.",
 dureau:"동쪽은 2·28자유광장, 서쪽은 야외음악당이에요. 남쪽 숲길은 성당못과 문화예술회관으로 이어져요.",
 tower:"전망대로 올라가 도시를 360도로 둘러보세요. 해 질 녘과 밤의 풍경이 달라요.",
 daegu:"역 광장에서 남쪽으로 걸으면 교동과 동성로가 나와요. 다른 도시로 가는 KTX는 동대구역에서 타세요.",
 myeongdeok:"모노레일에서 내려 도심으로 환승하거나 신천 방면으로 이동해 보세요."
};
const groups={square:"동성로",club:"동성로",station:"동대구역",daegu:"동성로",jungang:"동성로",dongseong:"동성로",venue:"동성로",park:"동성로",banwoldang:"동성로",gyodong:"교동·삼덕동",samdeok:"교동·삼덕동",kim:"김광석길·신천",sincheon:"김광석길·신천",seomun:"서문시장·근대골목",gyesan:"서문시장·근대골목",myeongdeok:"서문시장·근대골목",suseong:"수성못",apsan:"앞산",dureau:"두류공원",tower:"두류공원"};
const category=id=>id==="station"||id==="daegu"?"railway":railStops.includes(id)||["jungang","banwoldang"].includes(id)?"subway":["park","dureau","sincheon"].includes(id)?"park":["gyesan","tower","kim"].includes(id)?"heritage":"activity";
for(const key of railStops){
  const n=railStops.indexOf(key);
  if(n<6)groups[key]="3호선 북부";
  else if(n>=13)groups[key]=key==="lakeRail"?"수성못":"3호선 수성구";
  groups[key]??=["beom","daebong","geondeul"].includes(key)?"김광석길·신천":"서문시장·근대골목";
  notes[key]??=key==="lakeRail"?"3호선에서 내린 뒤 남서쪽으로 걸으면 수성못이 나와요. 지도에서 북쪽 선착장까지 길을 안내받을 수 있어요.":
    "3호선 "+(322+n)+"번 역이에요. 공단역과 용지역 사이를 오가는 모노레일을 타고 원하는 역에서 내려 보세요.";
}
import {duryuLabels} from "./daegu-duryu.js";
import {cableLabels} from "./daegu-cable.js";
const major=new Set(["station","dongseong","kim","seomun","suseong","apsan","dureau","tower","banwoldang","daegu","gyodong","sincheon"]);
const main=Object.entries(places).map(([id,p])=>{
  const entry=streetStops.find(q=>q.id===id);
  return {...daeguPoint(entry??p),id,name:p.name,label:id==="apsan"?"앞산 케이블카":p.name,priority:major.has(id)?4:railStops.includes(id)?2:3,district:groups[id],heading:(entry??p).heading,
    guide:{title:p.name,id,description:entry?"대합실에서 방면별 승강기로 걸어가세요. 열차 문이 열리면 탈 수 있어요. "+notes[id]:notes[id]}};
});
export const platformArrival=main[0];
// Reuse the shared map picker, marker filters and walking routes. A single
// station pin per platform, even at line interchanges and KTX concourses.
const services=transitStops.filter(stop=>trips(stop).length).map(stop=>{
  const bus=stop.kind==="bus",direction=stop.sign>0?"김광석길":"서문시장";
  const interchange=railStops.includes(stop.id);
  const title=bus?stop.name+" 정류장 · "+direction+" 방면":
    stop.name+" · "+linesAt(stop.id).map(key=>lineNames[key]).join("·")+(interchange?"·3호선":"");
  const description=bus?"유람 01번 "+direction+" 방면입니다. 정류장 앞에서 문이 열리면 타세요.":
    (stop.exit?"지도에는 "+stop.exit+"번 출구가 표시돼요. ":"")+
    "아무 출입구에서나 방면을 고른 뒤 승강장 가운데 문이 열리면 타세요. "+
    (interchange?"3호선으로 갈아타려면 지상 승강기를 이용하세요.":stop.id==="banwoldang"?
      "내린 뒤 ‘출구·환승’에서 1호선과 2호선을 갈아탈 수 있어요.":"내린 뒤 ‘출구 선택’에서 나갈 출구를 고르세요.");
  return {...daeguPoint(stop),heading:stop.heading,name:title,category:bus?"bus":"subway",district:bus?"시내버스":"도시철도",
    guide:{title,description}};
});
const rentals=daeguBikeDocks.map(p=>({...p.access,heading:(p.heading+180)%360,name:p.name,guide:p.guide,category:"bike",district:"유람자전거"}));
const carStops=carRentals.map(r=>({...r.access,id:r.id,heading:(r.heading-90*r.side+360)%360,
  name:r.name,guide:r.guide,category:"activity",district:"렌터카"}));
const byPlace=new Map(Object.values(places).map((p,i)=>[p,main[i]]));
const food=stands.map(p=>({...daeguPoint(p),name:p.name,heading:p.heading??0,category:"shop",district:westDistrict(p)??byPlace.get(nearestPlace(p)).district}));
food.push(cafeEntrance);
const sights=(sites,district)=>sites.map(p=>({...daeguPoint(p),name:p.name,label:p.name,
  heading:p.heading??0,priority:p.priority??3,category:p.category==="park"?"park":p.category==="culture"?"heritage":"activity",
  guide:{title:p.name,description:p.description},district}));
import {sparkDoor} from "./daegu-spark.js";
import {plaza,boulevard,westDistrict} from "./daegu-river.js";
import {buskingSpot} from "./daegu-busking.js";
const walks=[
  ...visitorLots.map(l=>({...daeguPoint(l.pin),heading:l.angle,category:"activity",district:"주차장",priority:4,name:l.name,label:"P · "+l.label,
    guide:{title:l.name,description:"흰 선 안에 차를 세우고 내려 보세요. 지도에 남은 차량 표시를 찾아 돌아오면 다시 탈 수 있어요."}})),
  {...daeguPoint({x:-53.4,z:35.9}),heading:25,category:"shop",district:"동성로",priority:4,name:"동성로 플리마켓",label:"플리마켓",
    guide:{title:"동성로 플리마켓",description:"줄무늬 천막 앞에서 커피와 간식을 고르세요. 북쪽 아트스퀘어에서는 공연에 참여할 수 있어요."}},
  {...daeguPoint({x:-2.8,z:-27.4}),heading:345,category:"activity",district:"동성로",priority:3,name:"아트스퀘어 버스킹",
    guide:{title:"동성로 버스킹",description:"무대 앞으로 다가가 기타 버스킹을 시작하세요. 연주를 마치면 거리 음악가가 이어서 공연합니다."}},
  sparkDoor,{...buskingSpot,category:"activity",district:"김광석길·신천",priority:3,
  guide:{title:buskingSpot.name,description:"마이크 앞에 서서 기타 버스킹을 시작하세요. 연주 중에 기타 치기를 누르면 직접 코드를 울릴 수 있어요."}},
  ...sights(duryuLabels,"두류공원"),...sights(cableLabels.slice(1),"앞산"),
  ...sights(boulevard.filter(site=>!transitStops.some(q=>q.kind==="metro"&&q.name===site.name)),"달구벌대로·성서"),...sights(plaza,"강정보")];
function nearestSight(p,range){
  let closest,limit=range*range;
  for(const site of guideSites){
    const d=(p.x-site.x)**2+(p.y-site.y)**2;
    if(d<limit){limit=d;closest=site;}
  }
  return closest;
}
const pass=mountainStops.map(p=>({...daeguPoint(p),name:p.name,heading:p.heading,district:"팔공산",priority:4,label:p.name,category:"activity",
  guide:{title:p.name,description:"공항로부터 동화사·부인사·파계사로 이어지는 드라이브 코스입니다.",directions:"공항로에서 팔공로로 진입한 뒤 공산터널을 지나 백안삼거리에서 좌회전하세요."}}));
const hike=gatStops.map((p,i)=>({...daeguPoint(p),name:p.name,heading:p.heading,district:"팔공산",priority:5,label:p.name,category:"activity",
  guide:{title:p.name,description:[
    "백안삼거리에서 팔공로와 갓바위로를 따라 올라온 등산로 입구입니다. 이곳에 차를 세우고 걸어서 관암사로 향하세요.",
    "관봉 아래에 자리한 사찰입니다. 왼편 돌계단을 따라 숲을 오르면 갓바위에 닿습니다.",
    "관봉 정상의 통일신라 석조여래좌상입니다. 머리 위 넓적한 판석이 갓을 닮아 갓바위라고 불립니다."
  ][i],directions:i?"차량 안내는 갓바위 주차장에서 끝납니다. 하차 후 지도에서 목적지를 다시 선택하세요.":"백안삼거리에서 갓바위 방면으로 직진하세요."}}));
const guideSites=[...walks,...hike,...pass];
export function summitWorship(p){
  const site=hike[2];
  if(!p.daeguRide&&!p.bikeRide&&Math.hypot(p.x-site.x,p.y-site.y)<4.5)
    return {...site,bow:true,heading:(Math.atan2(site.x-5.6-p.x,p.y-site.y)*180/Math.PI+360)%360};
}
export const destinations=[...main,...pass,...hike,...walks,...shops.daegu.map(s=>({...s,district:"동성로",category:"shop"})),
  {...homeSites.daegu,district:"동성로",category:"activity"},...food,...services,...rentals,...carStops];
export const travelDistricts={};
for(const p of destinations)(travelDistricts[p.district]??=[]).push(p);
function locate(p){
  const local=localDaegu(p),floor=venueFloor(local);
  return levels[floor]?.separate?places.club:floor>-1?places.venue:nearestPlace(local);
}
export const coastDistrict=p=>mountainZone(p.x-50000,p.y-40000)?"팔공산":nearestSight(p,65)?.district??westDistrict(localDaegu(p))??byPlace.get(locate(p)).district;
// A nearby landmark can be a block away. Show the place the player is
// actually facing at a shopfront, rack or stop instead of an unrelated mall.
const doorstep=[...shops.daegu,homeSites.daegu,...food,...carStops,...rentals,...services];
export function coastName(p){
  if(cafeInside(localDaegu(p)))return riverCafe.name;
  if(insideChurch(localDaegu(p)))return "계산성당 · 성전";
  const room=levels[venueFloor(localDaegu(p))];
  if(room)return room.title;
  let closest,range=4.1**2;
  for(const site of doorstep){
    const d=(site.x-p.x)**2+(site.y-p.y)**2;
    if(d<range){range=d;closest=site;}
  }
  const gate=nearbyStop(localDaegu(p),"metro");
  if(gate?.exit&&(!closest||closest.category==="subway"))return gate.name+" "+gate.exit+"번 출구";
  if(closest)return closest.name.split(" · ")[0];
  const sight=nearestSight(p,58);if(sight)return sight.name;
  if(mountainZone(p.x-50000,p.y-40000))return mountainAt(p.x-50000,p.y-40000)?.p.street??"팔공산로";
  const west=westDistrict(localDaegu(p));if(west)return west;
  const near=locate(p);
  if(["반짝상가","펄스 클럽","동성로28 아트스퀘어"].includes(near.name)&&
     (p.x-50000-near.x)**2+(p.y-40000-near.z)**2>32**2)return near.district;
  return near.name;
}
export function nearbyGuide(p){
  if(Math.hypot(p.x-cafeEntrance.x,p.y-cafeEntrance.y)<4.5)return cafeEntrance.guide;
  if(insideChurch(localDaegu(p)))return null;
  if(venueFloor(localDaegu(p))!==-1)return null;
  const site=nearestSight(p,11)??byPlace.get(locate(p));return Math.hypot(p.x-site.x,p.y-site.y)<11?site.guide:null;
}
export function coastWalkable(x,y,passage){
  const p=localDaegu({x,y});
  const from=passage?.from&&localDaegu(passage.from);
  return (!from||insideChurch(p)===insideChurch(from))&&daeguWalkable(p)&&walkClear(p,from);
}
export const coastDrySpot=coastWalkable;
export const spaceWalkRoute=route;
export function registerDaegu(){
  addZone({contains:(x,y)=>inDaeguSpace({x,y}),walkable:coastWalkable});
  addLandmarks(destinations);
}
let worker,serial=0,failed=false,sent=0;
const pending=new Map();
export function requestCoastWalkingRoute(a,b){
  if(!worker&&!failed){
    try{
      worker=new Worker(new URL("./daegu-route-worker.js",import.meta.url),{type:"module"});
      worker.onmessage=({data})=>{pending.get(data.id)?.(data.steps);pending.delete(data.id);};
      worker.onerror=()=>{failed=true;worker.terminate();worker=null;for(const done of pending.values())done();pending.clear();};
    }catch{failed=true;}
  }
  const start={x:a.x,y:a.y},end={x:b.x,y:b.y};
  if(!worker)return Promise.resolve(route(start,end));
  const id=++serial;
  const obstacles=obstaclesSince(sent);
  sent=obstacleCount();
  return new Promise(resolve=>{
    pending.set(id,steps=>resolve(steps??route(start,end)));
    worker.postMessage({start,end,id,obstacles},[obstacles.buffer]);
  });
}
export const mapGround="#dfd9c4",cityMapBox="37000 24800 26100 24200";
const panes=[],width=256,cells=new Map();
const key=(x,z)=>x*1024+z,bin=x=>Math.floor(x/width);
function groupAt(p){
  const id=key(bin(p.x),bin(p.z));
  if(!cells.has(id))cells.set(id,{roads:[],lots:[]});
  return cells.get(id);
}
// Keep each run in its own map cell. Long ways can span the entire city.
for(const r of [...roads,mountainRoad,gatRoad,gatTrail]){
  let last,points;
  for(let i=1;i<r.points.length;i++){
    const a=r.points[i-1],b=r.points[i],dx=b.x-a.x,dz=b.z-a.z;
    const parts=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/width));
    let p=a;
    for(let j=1;j<=parts;j++){
      const g=groupAt(p);
      if(g!==last){
        points=[p];g.roads.push({kind:r.kind,width:r.width,points});last=g;
      }
      p=j===parts?b:{x:a.x+dx*j/parts,z:a.z+dz*j/parts};
      points.push(p);
    }
  }
}
for(const b of buildings)groupAt(b).lots.push(b);
visitCounters(s=>{
  const p=localDaegu(s),cell=groupAt(p);
  (cell.food??=[]).push(p);
});
const line=points=>"M"+points.map(p=>p.x+" "+p.z).join("L");
function drawStreets(svg,g,paths,overview=false){
  const lines=new Map();
  for(const r of paths){
    if(overview&&r.kind!=="street")continue;
    const w=overview?16:Math.round(r.width),c=(r.kind==="street"?1:-1)*w;
    lines.set(c,(lines.get(c)??"")+line(r.points));
  }
  for(const [w,d] of lines)svg(g,"path",{d,fill:"none",stroke:w>0?"#fff8dd":"#fbebc4","stroke-width":Math.abs(w),"stroke-linejoin":"round","stroke-linecap":"round"});
}
function drawBlock(svg,g,block,food){
  const shapes={};
  for(const b of block.lots){
    const color=b.kind==="venue"?"#b68493":b.kind==="market"?"#c89672":b.kind==="office"?"#aba69b":"#c6b69c";
    const c=Math.cos(b.yaw),s=Math.sin(b.yaw),w=b.w/2,d=b.d/2;
    const pts=b.points??[[-w,-d],[w,-d],[w,d],[-w,d]].map(([u,v])=>({x:Math.round(b.x+c*u+s*v),z:Math.round(b.z-s*u+c*v)}));
    shapes[color]=(shapes[color]??"")+line(pts)+"Z";
  }
  for(const [fill,d] of Object.entries(shapes))svg(g,"path",{d,fill});
  drawStreets(svg,g,block.roads);
  if(food&&block.food){
    const d=block.food.map(p=>"M"+p.x.toFixed(1)+" "+p.z.toFixed(1)+"h.01").join("");
    svg(g,"path",{d,stroke:"#b44920","stroke-linecap":"round","stroke-width":1.52,"pointer-events":"none"});
  }
}
export function refreshMap(self,view,open){
  for(const pane of panes){
    if(!pane.mini&&(!open||!view))continue;
    const {x,y,w,h}=pane.mini?{x:self.x-55,y:self.y-55,w:110,h:110}:view;
    const left=bin(x-50000)-1,top=bin(y-40000)-1,right=bin(x+w-50000)+1,bottom=bin(y+h-40000)+1;
    const over=Math.max(w,h)>1500;
    const food=pane.mini||Math.max(w,h)<340;
    if(food!==pane.food){
      for(const g of pane.drawn.values())g.remove();
      pane.drawn.clear();pane.food=food;
    }
    const stamp=[left,top,right,bottom,over,food].join("/");
    if(pane.current===stamp)continue;
    pane.current=stamp;
    pane.over.setAttribute("display",over?"inline":"none");
    const wanted=new Set();
    if(!over)for(let i=left;i<=right;i++)for(let j=top;j<=bottom;j++){
      const id=key(i,j);if(!cells.has(id))continue;
      wanted.add(id);
      if(pane.drawn.has(id))continue;
      const g=pane.svg(pane.detail,"g",{});drawBlock(pane.svg,g,cells.get(id),food);pane.drawn.set(id,g);
    }
    for(const [id,g] of pane.drawn)if(!wanted.has(id)){g.remove();pane.drawn.delete(id);}
  }
}
export function drawCoastMap(base,svg,drawMarker,mini){
  const group=svg(base,"g",{transform:"translate(50000 40000)"});
  const water=p=>p.kind==="river"||p.kind==="lake";
  const layer=p=>water(p)?1:p.points?2:0;
  for(const p of [...parks].sort((a,b)=>layer(a)-layer(b))){
    const fill=water(p)?"#83bccb":p.kind==="plaza"?"#eadbb8":"#afc69b";
    if(p.points)svg(group,"path",{d:line(p.points)+"Z",fill});
    else svg(group,"rect",{x:p.x-p.w/2,y:p.z-p.d/2,width:p.w,height:p.d,fill,rx:5});
  }
  const over=svg(group,"g",{display:"none"}),detail=svg(group,"g",{});
  svg(group,"rect",{x:riverCafe.x-10,y:riverCafe.z-7,width:20,height:14,fill:"#b8a780"});
  if(!mini)drawStreets(svg,over,[...roads,mountainRoad,gatRoad,gatTrail],true);
  for(const l of visitorLots){
    const left=l.bays.some(b=>b.side<0)?-9:-3,right=l.bays.some(b=>b.side>0)?9:3;
    svg(group,"path",{d:line([l.at(left,0),l.at(right,0),l.at(right,l.end),l.at(left,l.end)])+"Z",fill:"#688ca1"});
    svg(group,"path",{d:line([l.at(-1,9),l.at(-1,4),l.at(1,4),l.at(1,6.5),l.at(-1,6.5)]),stroke:"#fff","stroke-width":.8,fill:"none"});
  }
  const lot=gatStops[0];
  svg(group,"rect",{x:lot.x-11,y:lot.z-14,width:22,height:28,fill:"#7897a8",rx:2});
  svg(group,"path",{d:line(gatTrail.points),stroke:"#9a6335","stroke-width":2.5,"stroke-dasharray":"5 3",fill:"none"});
  panes.push({mini,over,svg,detail,drawn:new Map()});
  for(const [id,color] of [["red","#d75c53"],["green","#329d78"]]){
    const stops=cityLines[id].map(key=>metroCentres[key]);
    svg(group,"path",{d:line(stops),fill:"none",stroke:color,"stroke-width":mini?1.1:2,"stroke-opacity":.68,"stroke-dasharray":"5 2","pointer-events":"none"});
  }
  svg(group,"path",{d:line(railLine),fill:"none",stroke:"#cb8929","stroke-width":3});
  for(const [i,l] of levels.entries())if(i>0){
    svg(group,"rect",{x:2,y:l.z-11,width:22,height:22,fill:"#b8a780"});
    svg(group,"text",{x:13,y:l.z-13,"text-anchor":"middle","font-size":3,fill:"#394054"},l.title);
  }
  for(const p of destinations){
    const kind=p.category??category(p.id);
    // Line 1 and Line 2 use their actual boarding marker by the entrance.
    if(p.id&&kind==="subway"&&services.some(s=>s.category==="subway"&&Math.hypot(p.x-s.x,p.y-s.y)<12))continue;
    drawMarker(base,p,kind,mini);
  }
}
