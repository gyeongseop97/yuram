import {parkRides} from "./gyeongju-world-layout.js";
import {beachEquipped,beachRides} from "./california-beach-layout.js";
import {gyeongjuPoint} from "./region-coordinates.js";

// Station coordinates are [across, along, floor height] in metres.
const stations={
  wheel:[[8.4,3.8,0],[6.25,3.8,1.3],[3,3.8,1.3]],
  viking:[[3.05,7.65,0],[3.05,6.14,.96],[3.05,4.4,1]],
  coaster:[[3.3,9.38,0],[3.3,4.83,2.88],[3.3,2.6,3.03]],
  krake:[[0,11.1,0],[0,8.78,.95],[0,7.6,.99]],
  cups:[[0,10.3,0],[0,9.17,.38],[0,8,.63]],
  splash:[[0,22.6,0],[0,19.9,1.14],[0,18.2,1.1]],
  carousel:[[0,10.7,0],[0,8.45,.85],[0,7.7,.83]],
  phaethon:[[0,36.4,0],[0,30.33,3],[0,28.1,3.03]]
};
export const slideTowers={"beach-x":[12.2,-12.5,17.1,7.1],"beach-twist":[8,-9,14.45,7.1],"beach-triple":[0,-11.5,12.8,10.1]};
function towerRoute([x,z,height,width]){
  const levels=Math.round(height/3.5),route=[],deck=z-2.55;
  for(let i=0;i<levels;i++){
    const dx=(i%2?-1:1)*width*.48,row=deck-2.5+i%2*1.67;
    route.push([x+dx,row,height*i/levels],[x-dx,row,height*(i+1)/levels]);
  }
  route.push([route.at(-1)[0],deck,height],[x,deck,height]);
  return route;
}
function stationRoute(ride){
  if(ride.id==="bumper")return [{...gyeongjuPoint(ride.boarding),height:0}];
  const tower=slideTowers[ride.id],coaster=ride.id==="coaster";
  const yaw=tower?0:({wheel:-.26,viking:-.76,coaster:-.02831833217}[ride.id]??Math.atan2(ride.gate.x-ride.x,ride.gate.z-ride.z));
  const path=tower?towerRoute(tower):stations[ride.id];
  return path.map(([u,v,height])=>({...gyeongjuPoint({
    x:ride.x+(coaster?-31:0)+u*Math.cos(yaw)+v*Math.sin(yaw),
    z:ride.z+(coaster?35:0)-u*Math.sin(yaw)+v*Math.cos(yaw)}),height}));
}
export const rideDefinitions=new Map([...parkRides,...beachRides].map(ride=>{
  const approach=stationRoute(ride);
  return [ride.id,{...ride,approach,point:approach.at(-1)}];
}));
function located(point){
  const state=point.parkStair,path=rideDefinitions.get(state?.id)?.approach;
  if(!path||path.length<2||!Number.isFinite(state.at)||state.at<0||state.at>path.length-1)return null;
  const i=Math.min(path.length-2,Math.floor(state.at)),a=path[i],b=path[i+1],u=state.at-i;
  if(Math.hypot(point.x-a.x-(b.x-a.x)*u,point.y-a.y-(b.y-a.y)*u)>1.15)return null;
  return {i,height:a.height+(b.height-a.height)*u};
}
export const boardingHeight=point=>located(point)?.height;
export function canBoard(ride,actor){
  if(ride.id.startsWith("beach-")&&!beachEquipped(actor.beachGear))return false;
  if(Math.hypot(actor.x-ride.point.x,actor.y-ride.point.y)>1.1)return false;
  if(ride.approach.length===1)return true;
  return actor.parkStair?.id===ride.id&&actor.parkStair.at>=ride.approach.length-1.48&&
    Math.abs((boardingHeight(actor)??-1)-ride.point.height)<.18;
}
export function boardingStep(from,to){
  const here=located(from),travel=Math.hypot(to.x-from.x,to.y-from.y);
  if(travel>2)return null;
  for(const ride of here?[rideDefinitions.get(from.parkStair.id)]:rideDefinitions.values()){
    const path=ride.approach,start=path[0];
    if(path.length<2||!here&&Math.hypot(from.x-start.x,from.y-start.y)>1.4)continue;
    let best=null,error=Infinity;
    for(let i=here?Math.max(0,here.i-1):0;i<Math.min(path.length-1,here?here.i+2:1);i++){
      const a=path[i],b=path[i+1],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
      const u=Math.max(0,Math.min(1,((to.x-a.x)*dx+(to.y-a.y)*dy)/(len*len)));
      const distance=Math.hypot(to.x-a.x-dx*u,to.y-a.y-dy*u),height=a.height+(b.height-a.height)*u;
      if(distance>.90||Math.abs(height-(here?.height??0))>Math.max(.26,travel*.91))continue;
      const score=distance+(here ? .002*Math.abs(i+u-from.parkStair.at) : 0);
      if(score<error){best={id:ride.id,at:i+u};error=score;}
    }
    if(best)return best;
  }
  return null;
}
