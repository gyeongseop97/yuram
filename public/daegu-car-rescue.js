import {roads,roadProfile} from "./daegu-layout.js";
import {lanePlan} from "./daegu-lanes.js";
import {createDaeguRoadClearance} from "./daegu-road-clearance.js";
import {carFits,carExit,drivingHeight,onOverpass} from "./daegu-car-motion.js";
import {carSpec} from "./daegu-car.js";
import {pavementRise} from "./daegu-sidewalk.js";
import {mountainZone,mountainAt,mountainRoad,gatRoad} from "./palgong.js";
import {overlap} from "./daegu-contact.js";
import {walkingBody} from "./daegu-pedestrians.js";
import {localDaegu} from "./region-coordinates.js";

const pass=[mountainRoad,gatRoad];
const radians=Math.PI/180;

// Recover on the painted lane in the direction permitted by the source
// way. A divided road can be two one-way ways, including reversed ways.
// Only query the existing road index on demand, never from the car tick.
function candidates(p,mountain,range,spec){
  const seen=new Set(),list=[];
  function visit(road,{a,b,len,ux,uz}){
    const plan=lanePlan(road);
    const alley=road.kind==="alley";
    if(seen.has(a)||!mountain&&!alley&&(!plan||plan.highway==="busway"))return false;
    seen.add(a);
    // Access roads to parks and the riverside can be unmarked, shared
    // lanes. Respect any signed direction, otherwise keep the nearer yaw.
    const one=alley?roadProfile(roads.indexOf(road))?.oneway:0;
    const mid=Math.max(0,Math.min(len,(p.x-a.x)*ux+(p.z-a.z)*uz));
    for(const step of [0,-3.5,3.5,-7,7,-13,13,-22,22,-36,36]){
      const t=mid+step;
      if(t<0||t>len)continue;
      const x=a.x+t*ux,z=a.z+t*uz;
      const width=mountain?a.width+(b.width-a.width)*t/len:(plan?.width??road.width)/2;
      const lanes=mountain?(width>9.9?3:width>6?2:1):0;
      const pitch=mountain?width/lanes:alley?road.width:plan.laneWidth;
      if(pitch<spec.width+.25)continue;
      for(const dir of [1,-1]){
        const n=mountain?lanes:alley?Number(!one||dir===one):dir===1?plan.forward:plan.count-plan.forward;
        const heading=(360+Math.atan2(dir*ux,-dir*uz)/radians)%360;
        for(let i=0;i<n;i++){
          const offset=dir*(width-pitch*(i+.5));
          const px=x-uz*offset,pz=z+ux*offset,d2=(p.x-px)**2+(p.z-pz)**2;
          if(d2>range*range||mountain!==mountainZone(px,pz))continue;
          // At a median or a crossroads prefer the original direction
          // when two lanes are practically the same distance away.
          const score=d2+1-Math.cos((heading-(p.heading??0))*radians);
          list.push({x:px,z:pz,heading,d2,score,road});
        }
      }
    }
    // Visit every nearby segment, including those beyond a blocked lane.
    return false;
  }
  createDaeguRoadClearance(mountain?pass:roads).isClear(p.x,p.z,range+8,{accept:visit});
  return list.sort((a,b)=>a.score-b.score);
}

function onKerb({x,z,heading,h},spec){
  const s=Math.sin(heading*radians),c=Math.cos(heading*radians);
  for(const u of [-spec.width/2,spec.width/2])for(const v of [-spec.length/2,0,spec.length/2]){
    if(pavementRise(x+c*u+s*v,z+s*u-c*v,h)>.01)return true;
  }
  return false;
}

function obstacles(traffic,people,driver){
  const others=traffic.filter(q=>!q.ownVehicle);
  // The drawn roster includes NPCs and traffic. Also check the most
  // recent remote positions, which can lead their interpolated bodies.
  for(const [id,{avatar:p,position}] of people){
    if(!p||id===driver)continue;
    const r=p.daeguRide,q=p.parkedCar;
    const pos=Number.isFinite(p.x)&&Number.isFinite(p.y)?p:position;
    if(q)others.push({...localDaegu(q),h:q.h,heading:q.heading,spec:carSpec(q.model)});
    if(!pos)continue;
    if(r?.kind==="car"){
      if(!r.driver)others.push({...localDaegu(pos),h:r.h,heading:pos.heading??0,spec:carSpec(r.model)});
    }else if(!p.bus&&!r&&p.seat==null&&!p.bikeRide?.driver)others.push(walkingBody(localDaegu(pos),p.h));
  }
  return others;
}
function occupied(p,spec,others,pad){
  const h=p.h??drivingHeight(p.x,p.z);
  return others.some(q=>Math.abs(q.x-p.x)<10&&Math.abs(q.z-p.z)<10&&
    Math.abs((q.h??drivingHeight(q.x,q.z))-h)<=2.25&&overlap(p,spec,q,q.spec??carSpec("box"),pad));
}
export function rentalBlocked(p,traffic,people,driver){
  return !carFits(p)||occupied(p,carSpec(p.model),obstacles(traffic,people,driver),.045);
}
export function rescuePose(origin,traffic,people,driver){
  const spec=carSpec(origin.model),mountain=mountainZone(origin.x,origin.z);
  const h0=origin.h??drivingHeight(origin.x,origin.z);
  const elevated=!mountain&&onOverpass(origin.x,origin.z,h0);
  const others=obstacles(traffic,people,driver);
  const envelope={width:spec.width+.18,length:spec.length+1.8};
  for(const range of [32,112,320]){
    for(const {x,z,heading,d2,road} of candidates(origin,mountain,range,spec)){
      if(mountain){
        const r=mountainAt(x,z),angle=heading*radians;
        if(!r||r.p.walkOnly||r.side*(Math.sin(angle)*r.p.tx-Math.cos(angle)*r.p.tz)<.93||
          r.d+spec.width/2>r.width)continue;
      }
      const level=drivingHeight(x,z,h0,road),h=level+.008;
      if(!mountain&&onOverpass(x,z,h)!==elevated)continue;
      if(Math.abs(h-h0)>1.25+.21*Math.sqrt(d2)||Math.abs(drivingHeight(x,z,h)-level)>.05)continue;
      const pose={x,z,heading,h,model:origin.model};
      if(occupied(pose,envelope,others,.48))continue;
      if(!mountain&&!elevated&&(pavementRise(x,z,h)>.01||onKerb(pose,spec)))continue;
      // Reserve enough clear tarmac for a first movement, not just a
      // motionless car wedged between a rail and a wall.
      if(!carFits({...pose,spec:envelope},null,level)||!carFits(pose))continue;
      if(!elevated&&!carExit(pose))continue;
      return pose;
    }
  }
  return null;
}

// Tools retain the live chassis reference. Keep that object, the ride
// ticket, wear, lamps, tyres and the per-peer impact replay watermark.
export function settleCar(car,ride,pose){
  Object.assign(car,pose,{speed:0,slide:0,steer:0,drift:0,slipAngle:0,turnHold:0,
    curve:0,loadAccel:0,driveAccel:0,gear:1,cut:0,shift:0,pressure:0,throttle:0,
    hit:false,braking:false,origin:null,force:0,pressX:0,pressZ:0});
  for(const k of ["rollAt","rollSide","bumpAt","propHit","press","push","pusher","coupledMass","lastContact"])delete car[k];
  Object.assign(ride,{h:pose.h,steer:0,drift:0,braking:false});
  for(const k of ["rollAt","rollSide","propHit","impactAt","impact","impactTarget","impactStart","impactX",
    "impactZ","impactRoll","pressTarget","pressAt","pressStart","pressX","pressZ"])delete ride[k];
}
