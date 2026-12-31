import assert from "node:assert/strict";
import {bounds,buildings,roads,places,daeguWalkable} from "../public/daegu-layout.js";
import {footprints} from "../public/daegu-geography.js";
import {carFits,driveCar,carExit,pedalStep} from "../public/daegu-car-motion.js";
import {daeguPoint} from "../public/region-coordinates.js";
import {lineOpen,route} from "../public/daegu-path.js";
import {carRentals,carSpecs,gearFor,engineRpm} from "../public/daegu-car.js";
import {parkPoint} from "../public/daegu-pools.js";
import {church} from "../public/daegu-cathedral.js";
import {localDaegu} from "../public/region-coordinates.js";

// A held accelerator through a two-second left/right weave must not
// become a stronger brake than coasting on the same flat road.
for(const [model,spec] of Object.entries(carSpecs)){
  function weave(throttle,steering){
    const car={speed:100/3.6,steer:0,throttle};
    for(let i=0;i<120;i++)pedalStep(car,spec,1/60,throttle,steering*(i%60<30?-1:1),false,0,0);
    return car.speed*3.6;
  }
  assert(weave(0,0)-weave(0,1)<3,model+" steering scrub");
  assert(weave(1,1)>99,model+" retains speed");
}
const terminal=buildings.find(b=>b.kind==="station");
assert.equal(terminal.points,footprints[0].points);
const [a,b]=terminal.points.slice(3,5);
const entrance={x:(a.x+b.x)/2-1.4,z:(a.z+b.z)/2+1.4};
assert.ok(Math.hypot(entrance.x-places.station.x,entrance.z-places.station.z)<24);
assert.ok(daeguWalkable(entrance)&&lineOpen(places.station,entrance));
const rental=carRentals.find(p=>p.place==="station");
assert.ok(route(daeguPoint(places.station),rental.access).length,"walk to station parking");

// The nave and its aisles are open to pedestrians, never cars. A parked
// rental inside must not allow a driver or passengers to resume there.
const aisle={x:church.x,z:church.z+10,heading:0};
assert(daeguWalkable(aisle));
for(const model of Object.keys(carSpecs))assert(!carFits({...aisle,model}));
assert.equal(carExit(aisle),null);

let samples=0,bridges=0;
for(const [index,{kind,points,name,bridge}] of roads.entries()){
  if(kind!=="street")continue;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z;
    const len=Math.hypot(dx,dz),heading=Math.atan2(dx,-dz)*180/Math.PI;
    if(len<.01)continue;
    for(let d=0;d<len;d+=1){
      const x=a.x+dx*d/len,z=a.z+dz*d/len;
      if(x<bounds.minX+3||z<bounds.minZ+3||x>bounds.maxX-3||z>bounds.maxZ-3)continue;
      // Cover both a short and a long body. Include intersections,
      // both bridge abutments and bends, not just the original nodes.
      if(!carFits({x,z,heading,model:"sport"}))assert.fail(
        (name||"street")+" #"+index+" blocked at "+x.toFixed(2)+", "+z.toFixed(2));
      const hit={};
      if(!carFits({x,z,heading,model:"gt"},hit)){
        // At a dead end the GT's nose can reach a wall beyond the road.
        assert(!bridge&&i===points.length-1&&(hit.x-b.x)*dx+(hit.z-b.z)*dz>0,
          "GT blocked on "+(name||"street")+" #"+index+" at "+x.toFixed(2)+", "+z.toFixed(2));
      }
      samples++;
      if(bridge)bridges++;
    }
  }
}
assert.ok(samples>500000&&bridges>1000);
console.log("Daegu driving:",samples,"centreline points including",bridges,"bridge samples, KTX doors and rental approach passed.");

// Leave the road at Daegu station and return across the same forecourt.
// The loose surface adds drag and reduces grip, without locking the car.
const lot={x:145.43,z:-719.81}; // Same gravel patch even after moving the hire bay.
function forecourt(model){
  const car={...lot,model,heading:80,speed:18,steer:0};
  for(let n=0;n<85;n++)driveCar(car,.05,1,0,false);
  assert(!car.hit&&carExit(car));
  return car;
}
const loose=forecourt("suv"),cross=forecourt("cross");
assert(cross.speed>forecourt("mini").speed&&cross.speed<forecourt("box").speed,"crossover on loose ground");
assert(loose.x>lot.x+55&&loose.speed>7&&loose.speed<14);
loose.heading+=180;
for(let n=0;n<140&&loose.x>lot.x+1;n++)driveCar(loose,.05,1,0,false);
assert(!loose.hit&&Math.hypot(loose.x-lot.x,loose.z-lot.z)<1.5);
for(const p of [parkPoint(0,0),parkPoint(50,28),{x:-3100,z:2788},{x:1230,z:760}]){
  assert(!carFits({...p,heading:0}),"pool, pond or river");
}

// Real road coordinates on the straight segment of the expressway.
const start={x:-5298.1,z:-2854.7,heading:252.522188,speed:0,steer:0};
// 0–100 time (s), then full emergency pedal 100–0 distance (m).
const expected={suv:[15,36.99,4],sedan:[11.6,34.91,6],sport:[3,32.88,7],
  box:[4.4,36.52,9],coupe:[3.5,32.25,8],mini:[6.7,35.2,7],gt:[2.4,32.54,2],cross:[7.1,34.45,7],
  evy:[4.8,33.2,1],peak:[3.3,32.06,8],wagon:[5.8,34.49,8],retro:[6.1,34.71,5],
  bmw:[5.8,33.19,8],g80:[5.1,34.04,8],
  trek:[6.6,36.6,8],shuttle:[8.2,35.96,1],rally:[5.2,33.19,6],apex:[2.9,30.99,7]};
for(const rate of [20,60,120])for(const [model,spec] of Object.entries(carSpecs)){
  const car={...start,model},stop={...start,model,speed:100/3.6};
  let hundred;
  // Use a level rolling road for Vmax. The highest gears need kilometres
  // of run-up and the city streets have corners, grades and junctions.
  const bench={speed:0,steer:0},used=new Set();
  for(let i=0;i<rate*95&&bench.speed*3.6<spec.kph-.001;i++){
    pedalStep(bench,spec,1/rate,1,0,false,0,0);
    used.add(bench.gear);
    if(bench.speed*3.6>=100)hundred??=(i+1)/rate;
  }
  assert.equal(used.size,expected[model][2],model+" all gears");
  assert(Math.abs(hundred-expected[model][0])<=.08&&Math.abs(bench.speed*3.6-spec.kph)<.01,model+" acceleration "+hundred);
  for(let i=1;i<=(spec.hundred+1)*rate&&car.speed*3.6<100;i++){
    driveCar(car,1/rate,1,0,false);
    assert(!car.hit);
  }
  assert(car.speed*3.6>=100,model+" rolling start");
  for(let i=0;i<rate*4&&stop.speed;i++)driveCar(stop,1/rate,0,0,true);
  const distance=Math.hypot(stop.x-start.x,stop.z-start.z);
  assert(stop.speed===0&&Math.abs(distance-expected[model][1])<.35,model+" braking");
  if(rate===60)console.log(model,hundred.toFixed(2)+" s to 100 km/h",distance.toFixed(2)+" m braking",spec.kph+" km/h max");
}
for(const model of ["bmw","g80"]){
  const spec=carSpecs[model],cruise=gearFor(spec,70,2,.15),kickdown=gearFor(spec,70,cruise,1);
  assert(kickdown<cruise&&engineRpm(spec,70,kickdown)>engineRpm(spec,70,cruise));
}
const coasting={...start,speed:16};
for(let i=0;i<60;i++)driveCar(coasting,1/60,0,0,false);
assert(coasting.speed>14&&coasting.speed<16);
const electric={...start,model:"gt",speed:16};
for(let i=0;i<60;i++)driveCar(electric,1/60,0,0,false);
assert(electric.speed>14&&electric.speed<coasting.speed-.8,"mild GT lift-off regeneration");
for(let i=0;i<150&&coasting.speed>0;i++)driveCar(coasting,1/60,-1,0,false);
assert.equal(Math.abs(coasting.speed),0);
for(let i=0;i<12;i++)driveCar(coasting,1/60,-1,0,false);
assert.equal(Math.abs(coasting.speed),0,"stop before engaging reverse");
for(let i=0;i<30;i++)driveCar(coasting,1/60,-1,0,false);
assert(coasting.speed<-.5,"hold reverse to drive backwards");
