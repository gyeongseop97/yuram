import {serviceStats} from "./vehicle-service.js";
import {carSpec,rentalById,validCarModel} from "./daegu-car.js";
import {carFits,drivingHeight} from "./daegu-car-motion.js";
import {overlap} from "./daegu-contact.js";
import {localDaegu} from "./region-coordinates.js";

export function rentalRecord(me){
  if(me.assignedDrive||me.driveDuty)return null;
  const ride=me.daeguRide,driving=ride?.kind==="car"&&!ride.driver;
  const rental=driving?ride:me.parkedCar,point=driving?me:rental;
  if(!rental||!validCarModel(rental.model)||!rentalById.has(rental.id))return null;
  const meters=serviceStats(rental);
  return {...(rental.dent?{dent:rental.dent}:{}),...(meters?{meters:{...meters}}:{}),id:rental.id,model:rental.model,x:point.x,y:point.y,heading:point.heading,h:rental.h??drivingHeight(localDaegu(point).x,localDaegu(point).z)+.008,driving};
}

export function validRental(r){
  return !!r&&validCarModel(r.model)&&rentalById.has(r.id)&&typeof r.driving==="boolean"&&
    [r.x,r.y,r.heading,r.h].every(Number.isFinite)&&r.heading>=0&&r.heading<=360&&
    Math.abs(r.x-50000)<16000&&Math.abs(r.y-40000)<16000&&Math.abs(r.h)<1800;
}

// Check oriented body footprints on the correct deck. Prefer a space just
// behind the old one, then try further along the road and adjacent lanes.
export function freeRentalPose(r,traffic,people){
  if(!validRental(r))return null;
  const origin=localDaegu(r),spec=carSpec(r.model),angle=r.heading*Math.PI/180;
  const c=Math.cos(angle),s=Math.sin(angle),others=traffic.filter(q=>!q.ownVehicle);
  for(const {avatar:p} of people.values()){
    const ride=p.daeguRide?.kind==="car"&&!p.daeguRide.driver?p.daeguRide:null;
    const location=ride?p:p.parkedCar;
    if(location)others.push({...localDaegu(location),heading:location.heading,h:ride?.h??location.h,spec:carSpec((ride??location).model)});
  }
  function tryPose(d,side){
    const x=origin.x+d*s+side*c,z=origin.z-d*c+side*s;
    const h=drivingHeight(x,z,r.h)+.008;
    const pose={x,z,h,heading:r.heading,model:r.model};
    if(Math.abs(h-r.h)>.45+.21*Math.hypot(d,side)||!carFits(pose))return;
    for(const q of others){
      if(Math.abs(q.h-h)>2.25||Math.abs(q.x-x)>8||Math.abs(q.z-z)>8)continue;
      if(overlap(pose,spec,{x:q.x,z:q.z,heading:q.heading||0},q.spec??carSpec("box"),.55))return;
    }
    return pose;
  }
  for(const offset of [0,-5.8,5.8,-11.6,11.6,-17.4,17.4,-23.2,23.2,-29,29]){
    for(const lane of [0,-3.25,3.25]){
      if(!offset&&lane)continue;
      const choice=tryPose(offset,lane);
      if(choice)return choice;
    }
  }
  return null;
}
