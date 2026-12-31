import {roadMoto,isRiverRide,hill} from "./daegu-river.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {carFits,drivingHeight} from "./daegu-car-motion.js";
import {carRentals,carSpec} from "./daegu-car.js";
import {roadUsers,overlap} from "./daegu-contact.js";
import {localDaegu,daeguPoint} from "./region-coordinates.js";

const near=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
const bodies={
  roadMoto,moto:{width:.70,length:2.16},tandem:{width:.68,length:2.56},
  cart:{width:1.52,length:2.52},formula:{width:1.52,length:2.82}
};
export function bikeDepot(p){
  return carRentals.find(lot=>near(lot,p)<6**2);
}
export function registerRoadBikes(players,owner,occupied,nearby){
  for(const p of players){
    const r=p.daeguRide;
    const active=isRiverRide(r)&&!r.driver;
    const pos=active?p:p.parkedRiver;
    if(!active&&!isRiverRide(pos))continue;
    const q=localDaegu(pos);
    if(!nearby(q.x,q.z))continue;
    const kind=active?r.kind:pos.kind;
    const body={...q,id:"road-bike-"+p.id,h:active?r.h:kind==="roadMoto"?drivingHeight(q.x,q.z):surfaceAt(q.x,q.z)+hill(q.x,q.z),
      spec:bodies[kind],heading:pos.heading,ownBike:p===owner,mounted:true,
      vx:pos.vx??0,vz:pos.vy??0,speed:Math.hypot(pos.vx??0,pos.vy??0)};
    occupied.push(body);roadUsers.push(body);
  }
}

// Consult the same traffic bodies used by the rental cars. Allow a rider
// already touching a car to reverse out without trapping either vehicle.
export function bikeFits(q,from){
  if(!carFits({...q,spec:roadMoto},null,q.h))return false;
  return clearRide(q,from,"roadMoto");
}
export function clearRide(q,from,kind){
  const own=bodies[kind];
  for(const other of roadUsers){
    if(other.ownBike||near(q,other)>25||Math.abs(other.h-q.h)>1.9)continue;
    const spec=other.spec??carSpec(other.model);
    const hit=overlap(q,own,other,spec,.05);
    if(!hit)continue;
    const previous=from&&overlap(from,own,other,spec,.05);
    if(!previous||previous.depth<=hit.depth)return false;
  }
  return true;
}
export function rentRoadBike(lot,people,start){
  const angle=lot.heading*Math.PI/180;
  for(const d of [0,1.69,-1.69]){
    const x=lot.x+d*Math.sin(angle),z=lot.z-d*Math.cos(angle);
    const p={x,z,heading:lot.heading,h:drivingHeight(x,z)};
    if(!bikeFits(p))continue;
    let taken=false;
    for(const {avatar,position} of people.values()){
      const ride=avatar.daeguRide;
      if(ride?.kind==="roadMoto"&&near(localDaegu(position),p)<2.25**2||
          avatar.parkedRiver&&near(localDaegu(avatar.parkedRiver),p)<2.25**2){
        taken=true;break;
      }
    }
    if(!taken)return {...daeguPoint(p),heading:p.heading,kind:"roadMoto",start};
  }
}
