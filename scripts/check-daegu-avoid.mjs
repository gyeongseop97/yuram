import assert from "node:assert/strict";
import {carRentals} from "../public/daegu-car.js";
import {createTraffic} from "../public/daegu-traffic.js";
import {carFits} from "../public/daegu-car-motion.js";

const epoch=1795724489000;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const rental=place=>carRentals.find(r=>r.place===place);

// Just west of Banwoldang a car enters Dalgubeol-daero at an angle to
// through traffic. Both used to stop indefinitely, blocking the queue.
{
  const tick=createTraffic(),observer=rental("banwoldang");
  const corner={x:-244.15,z:350.2};
  let pair,reverse=0;
  for(let i=0;i<=450;i++){
    const cars=tick(epoch+i*100,observer,.1);
    if(i===350){
      pair=cars.filter(c=>distance(c,corner)<2);
      assert.equal(pair.length,2,"reproduce the crossing conflict");
      assert(Math.abs((pair[0].heading-pair[1].heading+540)%360-180)>30,"crossing, not a parallel queue");
      assert(pair.every(c=>c.speed<.3));
    }
    if(!pair)continue;
    assert(pair.every(c=>cars.includes(c)),"clear the jam without deleting either car");
    assert(distance(...pair)>2.5);
    for(const c of pair){
      const a=c.heading*Math.PI/180;
      if(c.vx*Math.sin(a)-c.vz*Math.cos(a)<-.5)reverse++;
    }
  }
  assert(reverse>0,"a car backs off to let its neighbour pass");
  for(const car of pair)assert(distance(car,corner)>20,"both lanes resume moving");
}

// A rental left on the inside lane of a two-lane road at Suseong.
// The neighbouring lane is clear. Brake first, check clearance, then
// pull out at walking speed and merge back without crossing the shoulder.
{
  const tick=createTraffic(),observer=rental("suseong"),start=epoch+8000;
  const car=tick(start,observer,0)[0],a=car.heading*Math.PI/180;
  const dx=Math.sin(a),dz=-Math.cos(a);
  const parked={x:car.x+18*dx,z:car.z+18*dz,h:car.h,heading:car.heading,speed:0};
  let stopped=false,passed=false,merged=false;
  for(let i=1;i<=480;i++){
    const old={...car},cars=tick(start+i*50,observer,.05,[{...parked}]);
    assert(cars.includes(car));
    const x=car.x-parked.x,z=car.z-parked.z,along=dx*x+dz*z,across=Math.abs(dz*x-dx*z);
    assert(distance(old,car)<1&&Math.abs((old.heading-car.heading+540)%360-180)<5.6);
    assert(distance(car,parked)>2.7&&carFits({...car,model:"sedan"}));
    if(car.speed<.1&&along< -5)stopped=true;
    if(Math.abs(along)<1&&across>2.8)passed=true;
    if(along>16&&across<.5&&car.speed>4){merged=true;break;}
  }
  assert(stopped&&passed&&merged,"brake, overtake on a free lane and rejoin");
}
console.log("Banwoldang crossing cleared and Suseong stopped traffic passed safely.");
