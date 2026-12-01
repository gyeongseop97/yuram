import {parkRides} from "./gyeongju-world-layout.js";
import {beachEquipped,beachRides} from "./california-beach-layout.js";
import {parkStationRoute} from "./gyeongju-world-stations.js";
import {beachStationRoute,slideTowers} from "./california-beach-stairs.js";
export {slideTowers};

export const rideDefinitions=new Map([...parkRides,...beachRides].map(ride=>{
  const approach=slideTowers[ride.id]?beachStationRoute(ride):parkStationRoute(ride);
  return [ride.id,{...ride,approach,point:approach.at(-1)}];
}));

// Evaluate each tread and landing in its own floor layer. Several flights of
// the same tower can occupy exactly the same horizontal coordinates.
const flights=new Map();
for(const ride of rideDefinitions.values()){
  const legs=ride.approach.slice(1).map((b,i)=>{
    const a=ride.approach[i],dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
    return {a,b,i,length,tx:dx/length,ty:dy/length,rise:b.height-a.height};
  });
  flights.set(ride.id,legs);
}
function sample(leg,point){
  const dx=point.x-leg.a.x,dy=point.y-leg.a.y;
  const u=Math.max(0,Math.min(1,(dx*leg.tx+dy*leg.ty)/leg.length));
  const distance=Math.hypot(dx-u*leg.length*leg.tx,dy-u*leg.length*leg.ty);
  const width=leg.a.halfWidth+(leg.b.halfWidth-leg.a.halfWidth)*u;
  return {at:leg.i+u,height:leg.a.height+leg.rise*u,distance,width};
}
function located(point){
  const state=point?.parkStair,legs=flights.get(state?.id);
  if(!legs?.length||!Number.isFinite(state.at)||state.at<0||state.at>legs.length)return null;
  const i=Math.min(Math.floor(state.at),legs.length-1),leg=legs[i],u=state.at-i;
  const x=leg.a.x+leg.tx*leg.length*u,y=leg.a.y+leg.ty*leg.length*u;
  const width=leg.a.halfWidth+(leg.b.halfWidth-leg.a.halfWidth)*u;
  return Math.hypot(point.x-x,point.y-y)<=width+.04?{i,height:leg.a.height+leg.rise*u}:null;
}
export const boardingHeight=point=>located(point)?.height;
export function canBoard(ride,actor){
  if(ride.id.startsWith("beach-")&&!beachEquipped(actor.beachGear))return false;
  if(Math.hypot(actor.x-ride.point.x,actor.y-ride.point.y)>(ride.point.halfWidth??1.1))return false;
  if(ride.approach.length===1)return true;
  return actor.parkStair?.id===ride.id&&actor.parkStair.at>=ride.approach.length-2&&
    Math.abs((boardingHeight(actor)??-1)-ride.point.height)<.18;
}
// null is an ordinary ground step. false means that continuing would cross
// the side of an elevated flight; the caller must keep the current footing.
export function boardingStep(from,to){
  const here=located(from),travel=Math.hypot(to.x-from.x,to.y-from.y);
  if(travel>2)return here&&here.height>.16?false:null;
  const rides=here?[rideDefinitions.get(from.parkStair.id)]:rideDefinitions.values();
  for(const ride of rides){
    const legs=flights.get(ride.id),start=ride.approach[0];
    if(!legs.length||!here&&Math.hypot(to.x-start.x,to.y-start.y)>start.halfWidth+travel+.3)continue;
    let best=null,error=Infinity;
    for(let i=here?Math.max(0,here.i-1):0;i<(here?Math.min(legs.length,here.i+2):1);i++){
      const hit=sample(legs[i],to);
      if(hit.distance>hit.width||Math.abs(hit.height-(here?.height??0))>.10+travel*1.05)continue;
      const score=hit.distance+(here ? .002*Math.abs(hit.at-from.parkStair.at) : 0);
      if(score<error){error=score;best={id:ride.id,at:hit.at};}
    }
    if(best)return best;
  }
  return here&&here.height>.16?false:null;
}
export function slideAlongBoardingRail(from,dx,dy,move){
  const here=located(from);
  if(!here)return false;
  const leg=flights.get(from.parkStair.id)[here.i],along=dx*leg.tx+dy*leg.ty;
  return Math.abs(along)>Math.hypot(dx,dy)*.18&&move(from.x+along*leg.tx,from.y+along*leg.ty);
}
// Older checkpoints have a floor height but no layer. Never select an
// overlapping flight on the basis of its horizontal coordinates alone.
export function stairAtHeight(point,height,tolerance=.20){
  if(!Number.isFinite(height))return null;
  let result=null,error=Infinity;
  for(const [id,legs] of flights)for(const leg of legs){
    const hit=sample(leg,point),offset=Math.abs(hit.height-height);
    if(hit.distance>hit.width+.01||offset>tolerance)continue;
    const score=offset+hit.distance*.08;
    if(score<error){error=score;result={id,at:hit.at};}
  }
  return result;
}

// Ray/plane intersection retains the selected floor even when the player taps
// the middle of a stacked flight. A ground pick has no stair state.
export function pickBoardingStair(origin,direction){
  let best=null;
  for(const [id,legs] of flights)for(const leg of legs){
    const along=(origin.x-leg.a.x)*leg.tx+(origin.y-leg.a.y)*leg.ty;
    const rate=direction.x*leg.tx+direction.y*leg.ty,slope=leg.rise/leg.length;
    const fall=direction.height-slope*rate;
    if(fall>=-.00001)continue;
    const distance=(leg.a.height+along*slope-origin.height)/fall;
    if(distance<.1||distance>105||best&&distance>=best.distance)continue;
    const u=(along+distance*rate)/leg.length;
    if(u<0||u>1)continue;
    const point={x:origin.x+direction.x*distance,y:origin.y+direction.y*distance};
    if(sample(leg,point).distance>leg.a.halfWidth+(leg.b.halfWidth-leg.a.halfWidth)*u)continue;
    point.parkStair={id,at:leg.i+u};
    best={point,distance};
  }
  return best;
}
function stairWaypoints(ride,start,end,target){
  const path=ride.approach,points=[];
  if(end>=start){
    for(let i=Math.floor(start)+1;i<end;i++)points.push(path[i]);
  }else{
    for(let i=Math.ceil(start)-1;i>end;i--)points.push(path[i]);
  }
  points.push(target);
  return points;
}
export async function walkViaBoarding(from,to,groundRoute){
  const start=located(from)&&from.parkStair,end=located(to)&&to.parkStair;
  if(!start&&!end)return groundRoute(from,to);
  if(start&&start.id===end?.id)return stairWaypoints(rideDefinitions.get(start.id),start.at,end.at,to);
  const down=start&&rideDefinitions.get(start.id),up=end&&rideDefinitions.get(end.id);
  const groundStart=down?down.approach[0]:from,groundEnd=up?up.approach[0]:to;
  const route=down?stairWaypoints(down,start.at,0,groundStart):[];
  if(Math.hypot(groundStart.x-groundEnd.x,groundStart.y-groundEnd.y)>.04){
    const path=await groundRoute(groundStart,groundEnd);
    if(!path.length)return [];
    route.push(...path);
  }
  if(up)route.push(...stairWaypoints(up,0,end.at,to));
  return route;
}
