import assert from "node:assert/strict";
import {carExit,carFits} from "../public/daegu-car-motion.js";
import {daeguWalkable} from "../public/daegu-layout.js";
import {drivingRoute} from "../public/daegu-navigation.js";
import {daeguPoint} from "../public/region-coordinates.js";
import {visitorLots,lotAt,parkedBay} from "../public/daegu-city-parks.js";
import {parkingFleet} from "../public/daegu-parking.js";

const from={x:52863.1,y:38896},drivers={driver:id=>({id})};
assert.equal(new Set(visitorLots.map(l=>l.way)).size,12);
let total=0;
for(const l of visitorLots){
 const name=l.name,pin=daeguPoint(l.pin);
 assert.equal(lotAt(l.pin.x,l.pin.z),l);
 assert(!parkedBay({...l.pin,heading:l.angle}));
 for(const v of [drivingRoute(from,pin).at(-1),drivingRoute(pin,from)[0]])
   assert(v&&Math.hypot(v.x-pin.x,v.y-pin.y)<.01,name);
 for(let v=-l.gap;v<l.end-1;v+=.5)
   assert(carFits({...l.at(0,v),heading:l.angle,model:"peak"}),name+" driveway");
 for(const b of l.bays){
   const car={...b,model:"peak"};
   assert(carFits(car)&&carExit(car),name+" bay "+b.v);
   assert.equal(parkedBay(car),l);
   assert.equal(parkedBay({...car,heading:b.heading+180}),l);
   total++;
 }
 const step=parkingFleet(),actions=new Set();
 let slot;
 for(let i=0;i<960;i++){
   const visit=step(i*100,l,.1,[],drivers,new Set(),i===0).find(v=>v.route.centre===l);
   assert(visit,name);
   const p=visit.car;
   assert(carFits(p)&&(!p.walk||daeguWalkable(p.walk)),name+" "+i);
   actions.add(p.motorist.action);
   if(p.walk)slot={x:p.x,z:p.z,heading:p.heading,spec:p.spec};
 }
 for(const action of ["drive","walk","reverse"])assert(actions.has(action),name+" "+action);
 const alt=step(0,l,0,[slot],drivers,new Set(),true).find(v=>v.route.centre===l);
 assert(alt&&Math.hypot(alt.route.bay.x-slot.x,alt.route.bay.z-slot.z)>3,name+" occupied");
}
console.log(visitorLots.length,"parking sites,",total,"bays");