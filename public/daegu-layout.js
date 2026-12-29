import {visitorLots} from "./daegu-city-parks.js";
import {matchStoreys} from "./daegu-storeys.js";
import {mountainAt,mountainZone,inParking,atop} from "./palgong.js";
import {venueFloor,venueWalkable} from "./daegu-venue.js";
import {cafeBlocked,cafeParcel} from "./daegu-river-cafe.js";
import {apsanBarrier} from "./daegu-apsan.js";
import {insideDaeguBikeRack} from "./daegu-bike.js";
import {kiosks} from "./daegu-art-kiosks.js";
import {roadLines,footprints as coreLots} from "./daegu-geography.js";
import {westLots} from "./daegu-west-geometry.js";
import {riverRoads} from "./daegu-levee.js";
import "./daegu-west-bridges.js";
import {lookoutLevel,weirBarrier} from "./daegu-weir.js";
import {laneData} from "./daegu-lane-data.js";
import {applyCarriageways} from "./daegu-carriageways.js";
import {connectDasa,connectWest} from "./daegu-underpass.js";
import {applyLaneSurvey} from "./daegu-lane-survey.js";
import {applyJunctions} from "./daegu-junctions.js";
import {forestLanding as dureau,duryuParks,duryuBlocked} from "./daegu-duryu.js";
import {musicSegments,musicPoint} from "./daegu-music.js";
import {bankBarrier,wallStart,wallEnd,wallOffset,stageStart,stageEnd,stageBack} from "./daegu-embankment.js";
import {infillFootprints} from "./daegu-infill.js";
import {centreFootprints} from "./daegu-centre.js";
import {quarterFootprints} from "./daegu-quarters.js";
import {musicFootprints} from "./daegu-bangcheon.js";
import {lakeFootprints} from "./daegu-lake-footprints.js";
import {northFootprints} from "./daegu-north.js";
import {additionalLots,fullPerimeters,rooflines} from "./daegu-rooflines.js";
import {roadsideLots} from "./daegu-roadside-lots.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {places,bounds,nearestPlace,coffee,spot,mast,stage,plaza,stagePillars} from "./daegu-sites.js";
import {insideParcel,inDongseong,parcelRings} from "./daegu-parcels.js";
import {lake,river,lakePoint,westAreas,wetWest} from "./daegu-water.js";
export {places,bounds,nearestPlace,lakePoint,insideParcel};

// Four alleys brush surveyed wall corners or end exactly at a door.
// Keep the full buildings and move the walking line <0.7 m
// within the same 4–5.4 m lane. Do not edit the source geometry or junctions.
function walkingLine(road){
  if(road.kind!=="alley")return road;
  const {points}=road;
  for(let i=0;i<points.length;i++){
    const {x,z}=points[i];
    let p;
    if(x===351&&z===315.4)p={x:350.38,z}; // 동성로5길
    else if(x===-59.7&&z===301.7)p={x:-60.21,z}; // 달구벌대로
    else if(x===-145.7&&z===-734.8)p={x:-145.84,z:-734.14}; // station approach
    else if(x===-104.3&&z===86.7&&points[i+1]?.x===-82){
      const copy=points.slice();
      copy.splice(i+1,0,{x:-86.45,z:91.09}); // 중앙대로
      return {...road,points:copy};
    }
    if(p){const copy=points.slice();copy[i]=p;return {...road,points:copy};}
  }
  return road;
}
// Coordinates, widths, building dimensions and the camera all use metres.
export const roads=applyCarriageways(roadLines.map(walkingLine).concat(riverRoads()),laneData);
// Dongdaegu viaduct has nine to ten lanes including the two central
// busways. The base extract omits lane counts on the bridge itself.
// Spread the through carriageways out around the platforms, retaining
// their shared fork and merge nodes and the position of both busways.
// https://www.yna.co.kr/view/AKR20170801143200053
const platformNodes=new Map();
for(const [i,count,width,offset] of [[5746,4,11.8,-2.95],[5738,4,11.8,2.95],
  [8115,1,3.55,0],[8116,1,3.55,0],[9466,5,14.75,0],[9482,4,11.8,0]]){
  const r=roads[i],source=laneData(i);
  if(!r.bridge||source.layer!==1||source.oneway!==1)throw Error("Station road mismatch "+i);
  const points=r.points.map((p,j,pts)=>{
    if(!offset||!j||j===pts.length-1)return p;
    const t=Math.min(1,Math.abs(p.z-pts[0].z)/28,Math.abs(p.z-pts.at(-1).z)/28);
    const moved={x:p.x+t*offset,z:p.z};
    platformNodes.set(p.x+","+p.z,moved);
    return moved;
  });
  roads[i]={...r,points,width,lanes:{...source,count,forward:count}};
}
// Share the corrected nodes with the pedestrian crossing and taxi bays.
for(const id of [11147,8117,8119,8957,8958]){
  const r=roads[id];
  const points=r.points.map(p=>platformNodes.get(p.x+","+p.z)??p);
  roads[id]={...r,points,taxiBay:r.kind==="alley"};
}
connectDasa(roads);
connectWest(roads);
export const roadProfile=i=>roads[i]?.lanes??laneData(i);
applyLaneSurvey(roads,roadProfile);
applyJunctions(roads,roadProfile);
export const footprints=rooflines(coreLots.concat(westLots));
export const districtLots=rooflines(northFootprints.concat(infillFootprints,centreFootprints,
  lakeFootprints,quarterFootprints,musicFootprints),footprints.length).concat(additionalLots,roadsideLots);
export const buildings=[],benches=[],parks=[river,lake,...westAreas];
const park=(name,kind,p,w,d)=>parks.push({name,kind,x:p.x,z:p.z,w,d});
function house(name,kind,front,p,w,d,h,district="동성로",yaw=0){
  buildings.push({name,kind,front,x:p.x,z:p.z,w,d,h,district,yaw});
}
const {station,seomun,gyesan,kim}=places;
parks.push(...duryuParks);
park("동대구역 광장","plaza",spot(station,-4,-5),96,81);
park(places.square.name,"plaza",stage,22,23);
park("동성로 상점가","plaza",{x:-2,z:22},16,66);
park("2·28기념중앙공원","park",places.park,104,85);
park("서문시장","plaza",seomun,74,40);
park("대구역 광장","plaza",places.daegu,102,49);
park("앞산공원","hill",{x:-1020,z:4980},1460,780);
// Real station perimeter east of the Dongdaegu overpass, including the
// concave north recess. Physics, the 3D facade and the minimap use one ring.
const stationRing=footprints[0].points;
house("동대구역","station","s",{x:3016.2,z:-1173.55},202,175.7,21,"동대구역");
Object.assign(buildings.at(-1),{points:stationRing,footprint:0});
house("하늘백화점","mall","w",spot(station,33,87),98,134,72,"동대구역");
house("대구역","mall","s",spot(places.daegu,1,-67),105,43,27,"대구역");
house("반짝상가","venue","w",{x:13,z:20},22,22,20);
house(places.square.name,"stage","s",stage,6.2,5.2,5.2,"동성로",stage.yaw);
house("83타워","tower","s",mast,32,32,147,"두류공원");
house("서문시장","market","s",spot(seomun,3,-26),49,32,13,"서문시장");
house("서문야시장","market","n",spot(seomun,-14,23),62,20,9,"서문시장");
house("계산성당","church","s",spot(gyesan,0,-31),27,42,29,"근대골목");
house("약령시","hanok","s",spot(gyesan,37,-16),28,16,7,"근대골목");
house("방천시장","market","e",spot(kim,-31,5),34,18,11,"김광석길");
house("호수정","pavilion","s",spot(coffee,0,-7),12,9,6,"수성못");
house("두류정","pavilion","e",spot(dureau,-37,-10),13,13,7,"두류공원");
house("부용정","pavilion","n",{x:-3196.5,z:2834.8},8.6,8.6,6,"두류공원",.386);
const seat=(p,dx,dz,yaw)=>benches.push({...spot(p,dx,dz),yaw});
for(const s of [-1,1]){
  seat(places.park,12*s,-12,0);seat(station,-26+9*s,-14,0);
  seat(places.suseong,12*s,s>0?4.2:5.65,Math.PI-.056);seat(dureau,-10,6*s,1.57);
  seat(places.seomun,22*s,6,Math.PI);seat(stage,11.6,2.8*s,-1.49);
}
// Shoreside seats look inland, with a clear approach from the promenade.
for(const dx of [34,65,102,151])seat(places.suseong,dx,3.35+.065*dx,Math.PI-.065);
for(const side of [-1,1]){
  seat(places.park,side*17,-7.6,-side*Math.PI/2);
  seat(dureau,side*9.5,-8.8,-.72);
}
// Seats for the bandstand lawn and lakeside viewing bays.
for(const [x,z,yaw] of [[-3580,2054,2.79],[-3577,2055,2.79],[-3647,2017,1.95],
  [-3632,2097,2.57],[-3171,2776,0],[-3174,2777.4,0],[-3144,1963,1.57],[-3144,1982,1.57]])
  benches.push({x,z,yaw});
// Backless teak benches along the bend beside the northern shopping junction.
benches.push({x:14.1,z:-116.15,yaw:.45,teak:true},
  {x:16.45,z:-117.26,yaw:.45,teak:true},{x:18.9,z:-117.7,yaw:.093,teak:true});
const cells=new Map(),bridges=new Map(),frontages=new Map();
const cell=(x,z)=>Math.floor(x/32)*1024+Math.floor(z/32);
function cover(index,item,x,z,w,d){
  for(let i=Math.floor((x-w)/32);i<=Math.floor((x+w)/32);i++)for(let j=Math.floor((z-d)/32);j<=Math.floor((z+d)/32);j++){
    const k=i*1024+j;
    if(!index.has(k))index.set(k,[]);
    index.get(k).push(item);
  }
}
import {stalls} from "./dongseong-market.js";
function register(b){
  if(b.kind==="venue"||b.kind==="pavilion")return;
  if(b.kind==="stage"){
    for(const {x,z} of stagePillars)register({x,z,w:1.04,d:1.04,yaw:stage.yaw});
    return;
  }
  const c=Math.cos(b.yaw??0),s=Math.sin(b.yaw??0);
  cover(cells,{b,c,s},b.x,b.z,(Math.abs(c*b.w)+Math.abs(s*b.d))/2+1,(Math.abs(s*b.w)+Math.abs(c*b.d))/2+1);
}
for(const b of stalls)register(b);
for(const lot of visitorLots)for(const post of lot.posts)register(post);
function insideBox(p,b,c,s,r){
  const x=p.x-b.x,z=p.z-b.z;
  if(Math.abs(x*c-z*s)>b.w/2+r||Math.abs(x*s+z*c)>b.d/2+r)return false;
  return !b.points||insideParcel(p.x,p.z,b,r);
}
function onBridge(x,z){
  if(x< -12156&&lookoutLevel(x,z)!==undefined)return true;
  for(const {a,dx,dz,len,r} of bridges.get(cell(x,z))??[]){
    const u=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/len));
    if((x-a.x-u*dx)**2+(z-a.z-u*dz)**2<r*r)return true;
  }
  return false;
}
for(const r of roads){
  for(let i=1;i<r.points.length;i++){
    const a=r.points[i-1],b=r.points[i],dx=b.x-a.x,dz=b.z-a.z,len=dx*dx+dz*dz;
    const x=(a.x+b.x)*.5,z=(a.z+b.z)*.5;
    if(len<.02)continue;
    // Fitted rectangular substitutes must not protrude into the asphalt.
    // Include the full carriageway in the spatial lookup at cell borders.
    const pad=r.kind==="street"?Math.max(1.87,r.width*.325,(r.width-4.4)*.5)+.42:
      Math.max(.62,Math.min(1.7,r.width*.25));
    cover(frontages,{a,b,pad},x,z,Math.abs(dx)*.5+pad,Math.abs(dz)*.5+pad);
    if(x<-9400&&r.bridge){
      const radius=r.deck?.half??r.width*.5;
      cover(bridges,{a,dx,dz,len,r:radius},x,z,Math.abs(dx)*.5+radius,Math.abs(dz)*.5+radius);
      continue;
    }
    if(Math.abs(x-river.x)>river.w*.5+Math.abs(dx)*.5+30)continue;
    if(!r.bridge&&(!river.has(x,z)||r.kind!=="street"))continue;
    const radius=r.width*.5;
    cover(bridges,{a,dx,dz,len,r:radius},x,z,Math.abs(dx)*.5+radius,Math.abs(dz)*.5+radius);
  }
}
// The wall follows the eastern edge of the music walk, past the northern
// pedestrian connection. Leave both the crossing and the full footway open.
const panels=["기타와 노래","골목의 오후","한 장의 음반","김광석길"];
let panel=0;
for(const {start,len} of musicSegments){
  const end=Math.min(start+len,wallEnd);
  const a=Math.max(start,wallStart),b=Math.min(end,stageStart);
  for(const [l,r] of [[a,b],[Math.max(stageEnd,a),end]]){
    if(r-l<1.5)continue;
    const count=Math.max(1,Math.round((r-l)/9)),width=(r-l)/count;
    for(let j=0;j<count;j++){
      const p=musicPoint(l+(j+.5)*width,wallOffset);
      house(panels[panel%panels.length],"mural","s",p,width-.06,.51,3,"김광석길",p.yaw);
      buildings.at(-1).panel=panel++;
    }
  }
}
const stageSite=musicPoint(311.5,9);
house("골목 야외공연장","mural","s",stageSite,11,6,3,"김광석길",stageSite.yaw);
buildings.at(-1).panel=-1;
for(const station of [stageStart,stageEnd]){
  const p=musicPoint(station,(stageBack+wallOffset)/2);
  house("공연장 옹벽","mural","s",p,stageBack-wallOffset+.29,.44,3,"김광석길",p.yaw+Math.PI/2);
  buildings.at(-1).panel=-2;
}
const reserved=[...buildings,...kiosks,...Object.values(places).map(p=>({...p,w:9,d:9})),
 ...benches.map(p=>({...p,w:5,d:5}))];
for(const b of [...buildings,...kiosks])register(b);
const signs=["모퉁이","이월","느린 오후","단추","푸른달","소리","하루","달빛정원","보름","드로잉","오렌지","일기장","다락","정원","들꽃","구름","파동","밀크티","고요","토스트"];
// A rectangle fitted to a nonrectangular building may cut across a lane.
// Clip protruding walls in local axes before publishing geometry or collision.
function clearLanes(b,c,s,bw,bd){
  let left=-b.w/2,right=-left,back=-b.d/2,front=-back;
  for(let i=Math.floor((b.x-bw/2)/32);i<=Math.floor((b.x+bw/2)/32);i++){
    for(let j=Math.floor((b.z-bd/2)/32);j<=Math.floor((b.z+bd/2)/32);j++){
      const lines=frontages.get(i*1024+j);
      if(!lines)continue;
      for(const {a,b:end,pad} of lines){
        const ax=(a.x-b.x)*c-(a.z-b.z)*s,az=(a.x-b.x)*s+(a.z-b.z)*c;
        const bx=(end.x-b.x)*c-(end.z-b.z)*s,bz=(end.x-b.x)*s+(end.z-b.z)*c;
        if(Math.min(ax,bx)>=right+pad||Math.max(ax,bx)<=left-pad||
          Math.min(az,bz)>=front+pad||Math.max(az,bz)<=back-pad)continue;
        const dx=bx-ax,dz=bz-az;
        const inX=dx>0?left-pad:right+pad,outX=dx>0?right+pad:left-pad;
        const inZ=dz>0?back-pad:front+pad,outZ=dz>0?front+pad:back-pad;
        const t=Math.max(0,dx?(inX-ax)/dx:0,dz?(inZ-az)/dz:0);
        const u=Math.min(1,dx?(outX-ax)/dx:1,dz?(outZ-az)/dz:1);
        if(u<=t+1e-7)continue;
        const x1=ax+Math.min(t*dx,u*dx)-pad,x2=ax+Math.max(t*dx,u*dx)+pad;
        const z1=az+Math.min(t*dz,u*dz)-pad,z2=az+Math.max(t*dz,u*dz)+pad;
        const w=Math.max(x1-left,right-x2),d=Math.max(z1-back,front-z2);
        if(w*(front-back)>d*(right-left)){
          if(x1-left>right-x2)right=x1;else left=x2;
        }else if(z1-back>front-z2)front=z1;else back=z2;
        if(right-left<2.4||front-back<2.4)return false;
      }
    }
  }
  const u=(left+right)/2,v=(front+back)/2;
  b.x+=u*c+v*s;b.z+=-u*s+v*c;b.w=right-left;b.d=front-back;
  return true;
}
// The oriented frame is a broad-phase bound for exact ring lots. Only the
// older peripheral blocks still use their fitted rectangle as the mesh.
function lot(points,h,footprint,peripheral=false){
  const exact=footprint!==undefined;
  let longest=0,angle=0,area=0;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const a=points[i],b=points[j],dx=b.x-a.x,dz=b.z-a.z;
    area+=a.x*b.z-b.x*a.z;
    if(dx*dx+dz*dz>longest){longest=dx*dx+dz*dz;angle=Math.atan2(-dz,dx);}
  }
  if(!exact&&longest<6)return;
  const c=Math.cos(angle),s=Math.sin(angle);
  let x1=Infinity,z1=Infinity,x2=-Infinity,z2=-Infinity;
  for(const p of points){
    const x=p.x*c-p.z*s,z=p.x*s+p.z*c;
    x1=Math.min(x1,x);x2=Math.max(x2,x);z1=Math.min(z1,z);z2=Math.max(z2,z);
  }
  const u=(x1+x2)*.5,v=(z1+z2)*.5;
  const x=u*c+v*s,z=-u*s+v*c;
  let w=x2-x1,d=z2-z1;
  if(!exact){
    const scale=Math.min(.99,Math.max(.42,Math.sqrt(Math.abs(area)*.5/(w*d))));
    w=w*scale-.29;d=d*scale-.29;
    if(!(w>=2.4&&d>=2.4)||w>265||d>265)return;
  }
  const bw=Math.abs(c*w)+Math.abs(s*d),bd=Math.abs(c*d)+Math.abs(s*w);
  if(peripheral)for(const p of reserved)if(Math.abs(p.x-x)<(bw+p.w)*.5+.2&&Math.abs(p.z-z)<(bd+p.d)*.5+.2)return;
  const n=Math.abs((Math.round(x*10)*6151+Math.round(z*10)*523)|0);
  const kind=h>19||w>29||w<5?"office":n%8===2?"arcade":n%3?"shop":"cafe";
  const b={x,z,w,d,h:Math.max(4,h||9),kind,name:kind==="office"?"":signs[n%signs.length],front:n%2?"s":"n",yaw:angle};
  if(exact)Object.assign(b,{points,footprint,h});
  else if(!clearLanes(b,c,s,bw,bd))return;
  buildings.push(b);register(b);
}
const gameLots=[...buildings,...kiosks].filter(b=>inDongseong(b)||b.name==="대구역");
const gameAccess=[places.daegu,plaza];
// Preserve the building outlines on the market side of the river walk.
// A few polygons include the sidewalk. Reserve the full walking width,
// as well as the game service counters and the recessed performance stage.
const bangcheon=p=>p.x>889&&p.x<1130&&p.z>755&&p.z<1120;
const marketLots=[...buildings,...kiosks].filter(b=>bangcheon(b)&&b.kind!=="mural");
// Promote only perimeters verified clear of the full paved road and footways.
// Keep the same reserved areas around gameplay entrances and hangout spots.
function peripheralLot(source,index){
  const added=index>=footprints.length+districtLots.length-additionalLots.length-roadsideLots.length;
  let exact=added||fullPerimeters.has(index);
  if(exact){
    const heights=source.points.map(p=>surfaceAt(p.x,p.z));
    if(Math.max(...heights)-Math.min(...heights)>source.h-2.5){
      if(added)return;
      exact=false;
    }
  }
  lot(source.points,source.h,exact?index:undefined,true);
}
marketLots.push({...stageSite,w:11.4,d:6.3});
for(const {start,len} of musicSegments){
  marketLots.push({...musicPoint(start+len/2,.72),w:len+1.2,d:8.26});
}
for(const [i,source] of footprints.entries()){
  // Sa-il-dong parking structure has a traversable ground floor.
  if(source.points===stationRing||i===2212)continue;
  // The summit station and Bipasan pavilion are built with the cableway.
  if(source.points.some(p=>p.x===-1481.9&&p.z===5163.7||p.x===-1452.4&&p.z===4979.3))continue;
  if(i>=coreLots.length){
    if(cafeParcel(source.points[0]))continue;
    lot(source.points,source.h,i);
  }else if(source.points.some(inDongseong)){
    for(const ring of parcelRings(source,gameLots,gameAccess))lot(ring,source.h,i);
  }else if(source.points.some(bangcheon)){
    for(const ring of parcelRings(source,marketLots,[kim]))lot(ring,source.h,i);
  }else peripheralLot(source,i);
}
// Preserve original source indices used for individual shopfronts.
const centralLots=northFootprints.length+infillFootprints.length+centreFootprints.length;
for(const [i,source] of districtLots.entries()){
  if(i<centralLots){
    for(const ring of parcelRings(source,gameLots,gameAccess))lot(ring,source.h,footprints.length+i);
  }else peripheralLot(source,footprints.length+i);
}
frontages.clear();
matchStoreys(buildings);
import {insideChurch,churchFloor} from "./daegu-cathedral.js";
import {arcWall} from "./daegu-river.js";
export function daeguWalkable(p){
  if(mountainZone(p.x,p.z)){
    const r=mountainAt(p.x,p.z);
    if(r?.p.spur)return inParking(p.x,p.z)||atop(p.x,p.z)||r.d<r.width+(r.p.walkOnly?.06:.65);
    return !!r&&r.d<r.width+1.22&&r.s>0;
  }
  if(p.x<-11976&&cafeBlocked(p))return false;
  if(p.x< -12174&&weirBarrier(p.x,p.z))return false;
  if(arcWall(p.x,p.z))return false;
  if(p.x< -11400&&p.z>3200&&p.z<3251){
    if(Math.abs(p.x+11553)<4.25&&Math.abs(p.z-3247)<1.85)return false;
    if(Math.abs(p.x+11514)<2.46&&Math.abs(p.z-3216)<2.46)return false;
  }
  if(insideChurch(p))return churchFloor(p);
  const {x,z}=p;
  if(bankBarrier(x,z)||apsanBarrier(x,z)||duryuBlocked(x,z))return false;
  if(venueFloor(p)>=0)return venueWalkable(p);
  if(x>1399&&x<1461&&z>4500&&z<4557){
    if((x-1414)**2+(z-4519)**2<7.24**2)return false;
    if(Math.abs(x-1445)<10.65&&Math.abs(z-4542)<5.72)return false;
  }
  if(insideDaeguBikeRack(p))return false;
  if(!(x>=bounds.minX&&x<=bounds.maxX&&z>=bounds.minZ&&z<=bounds.maxZ)||lakePoint(p))return false;
  // The road lines end at x=-6005.6 or z=510/4320. Allow the full
  // vehicle envelope (and room to reverse) past a clipped centre point.
  if(x<-6012&&(z<504||z>4326))return false;
  if((river.has(x,z)||wetWest(x,z))&&!onBridge(x,z))return false;
  const near=cells.get(cell(x,z));
  if(near)for(const {b,c,s} of near)if(insideBox(p,b,c,s,.28))return false;
  return true;
}
