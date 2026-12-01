import {gyeongjuPoint} from "./region-coordinates.js";

export const slideTowers={
  "beach-x":[12.2,-12.5,17.1,7.1],
  "beach-twist":[8,-9,14.45,7.1],
  "beach-triple":[0,-11.5,12.8,10.1]
};
const rect=(x0,x1,z0,z1,y)=>({x0,x1,z0,z1,y});
const point=(x,z)=>({x,z});
function createTower(id,[cx,front,height,width]){
  const levels=Math.round(height/3.5),treadHalf=1.06,landingWidth=2.20;
  const walkHalf=treadHalf-.29;
  // X's inlet pipe returns past the west side of its tower at the third landing.
  const stairX=cx+(id==="beach-x"?4.65:0);
  const left=stairX-width*.48,right=stairX+width*.48;
  const row=[front-5.75,front-8.11];
  const deck=rect(Math.min(cx-width/2-.28,left-landingWidth),
    Math.max(cx+width/2+.28,right+landingWidth),front-4.24,front-.07,height);
  const flights=[],rails=[],landings=[],route=[];
  const board=id==="beach-x"?[cx+1.80,front-2.85,height,1.10]:[cx,front-2.55,height,1.39];
  function rail(x0,y0,z0,x1,y1,z1,count=3){rails.push({a:[x0,y0,z0],b:[x1,y1,z1],count});}
  function lateral(x0,x1,z,y,count=2){rail(x0,y,z,x1,y,z,count);}
  function longitudinal(x,z0,z1,y,count=3){rail(x,y,z0,x,y,z1,count);}
  const low=rect(right,right+landingWidth,row[0]-treadHalf,row[0]+treadHalf,.10);
  landings.push(low);
  lateral(low.x0,low.x1,low.z0,.10);lateral(low.x0,low.x1,low.z1,.10);
  route.push([right+landingWidth/2,row[0],.10,walkHalf]);
  for(let i=0;i<levels;i++){
    const y0=i?height*i/levels:.10,y1=height*(i+1)/levels;
    const dir=i%2?1:-1,z=row[i%2],x0=dir>0?left:right,x1=dir>0?right:left;
    const steps=Math.ceil((y1-y0)/.173);
    flights.push({x0,x1,z,y0,y1,steps,half:treadHalf});
    route.push([x0,z,y0,walkHalf],[x1,z,y1,walkHalf]);
    for(const side of [-1,1])rail(x0,y0,z+side*treadHalf,x1,y1,z+side*treadHalf,5);
    const nextZ=i===levels-1?board[1]:row[(i+1)%2],edge=x1+dir*landingWidth,mid=(edge+x1)/2;
    const z0=Math.min(nextZ,z)-treadHalf,z1=i===levels-1?deck.z0:Math.max(nextZ,z)+treadHalf;
    landings.push(rect(Math.min(x1,edge),Math.max(x1,edge),z0,z1,y1));
    longitudinal(edge,z0,z1,y1);
    lateral(edge,x1,z0,y1);
    if(i<levels-1)lateral(edge,x1,z1,y1);
    else if(z+treadHalf<z1)longitudinal(x1,z+treadHalf,z1,y1,2);
    // The turn is outside both flights. A level bridge takes the final turn to the deck.
    route.push([mid,z,y1,walkHalf],[mid,nextZ,y1,walkHalf]);
  }
  const leftExit=levels%2===1;
  lateral(leftExit?left:deck.x0,leftExit?deck.x1:right,deck.z0,height,6);
  if(leftExit&&deck.x0<left-landingWidth-.02)lateral(deck.x0,left-landingWidth,deck.z0,height,2);
  for(const x of [deck.x0,deck.x1])longitudinal(x,deck.z0,deck.z1,height,4);
  const open=id==="beach-triple"?4.05:1.9;
  lateral(deck.x0,cx-open,deck.z1,height);lateral(cx+open,deck.x1,deck.z1,height);
  route.push(board);
  function queue(gate){
    const aisle=Math.max(right+landingWidth+2.05,gate.x-2.8);
    return [gate,point(aisle,gate.z-3.3),point(aisle,row[0]),point(right+landingWidth/2,row[0])];
  }
  return {cx,front,height,width,deck,landings,flights,rails,route,queue};
}
const profiles=new Map(Object.entries(slideTowers).map(([id,sizes])=>[sizes,createTower(id,sizes)]));
export const slideTower=sizes=>profiles.get(sizes);
export function slideQueueRails(profile,points){
  const aisle=points[1].x,entry=points[1].z-1.35,turn=points[2].z,low=profile.landings[0],rails=[];
  for(const side of [-1,1]){
    const zz=turn-side*1.08,xx=aisle+side*1.08;
    rails.push({a:[xx,.10,entry],b:[xx,.10,zz],count:Math.ceil((entry-zz)/3.6)},
      {a:[xx,.10,zz],b:[low.x1,.10,zz],count:2});
  }
  return rails;
}
export function beachStationRoute(ride){
  return slideTower(slideTowers[ride.id]).route.map(([x,z,height,halfWidth])=>({
    ...gyeongjuPoint({x:ride.x+x,z:ride.z+z}),height,halfWidth
  }));
}
