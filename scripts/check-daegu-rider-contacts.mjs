import assert from "node:assert/strict";
import {daeguPoint} from "../public/region-coordinates.js";
import {carSpec} from "../public/daegu-car.js";
import {roadUsers,contact} from "../public/daegu-contact.js";
import {addWalkers,clearCars,separateFromCars} from "../public/daegu-pedestrians.js";
import {clearRide,registerRoadBikes} from "../public/daegu-road-bike.js";
import {rentalFleet} from "../public/daegu-river.js";

const spec=carSpec("sedan"),traffic={x:0,z:0,h:0,heading:0,spec};
const at=(x,z)=>daeguPoint({x,z});
const owner={...at(0,0),id:"local"};
function reverse(body){
  const car={...traffic,x:0,z:spec.length*.5+body.spec.width*.5+.1,speed:15,slide:0};
  const next={...car,z:car.z-.22};
  assert(contact(car,next,spec,[body],0));
  assert.equal(car.speed,0);
  assert(!contact({...car,h:6},next,spec,[body],0));
  assert(!contact(next,car,spec,[body],0));
}
for(const equipment of [{bike:{}},{coast:{mode:"scooter"}}]){
  const p={...at(-3,0),heading:90,...equipment};
  roadUsers.splice(0,roadUsers.length,traffic);
  const tip=at(-spec.width/2-.51,0);
  assert(clearCars(at(-3,0),tip,0));
  assert(!clearCars(p,tip,0));
  assert(!clearCars(p,at(3,0),0));
  assert(clearCars(p,at(3,0),4));
  assert(clearCars({...p,...tip},at(-3,0),0));
  assert(separateFromCars({...p,...tip},0,(x,y)=>clearCars({...p,x,y},{x,y},0)));
  assert(!separateFromCars({...p,...tip,bikeRide:{driver:"other"}},0,()=>true));
  roadUsers.length=0;
  const rider={...p,...at(0,0),id:"other"};
  addWalkers([rider,{...rider,id:"guest",bikeRide:{driver:"other"}}],{me:owner,clock:0},[],()=>0);
  assert.equal(roadUsers.length,1);
  assert(roadUsers[0].mounted);
  reverse(roadUsers[0]);
}
for(const kind of Object.keys(rentalFleet)){
  const driver={...owner,id:"host",daeguRide:{kind,h:0,start:11},heading:90};
  const guest={...driver,id:"guest",daeguRide:{...driver.daeguRide,driver:"host",seat:1}};
  roadUsers.length=0;
  registerRoadBikes([driver,guest],owner,[],()=>true);
  assert.equal(roadUsers.length,1);
  const body=roadUsers[0];
  assert(body.mounted);
  reverse(body);
  const q={x:0,z:0,heading:90,h:0};
  body.ownBike=true;
  assert(clearRide(q,null,kind));
  roadUsers.push(traffic);
  assert(!clearRide(q,null,kind));
  const edge=(spec.width+body.spec.length)/2;
  const inside={...q,x:-edge+.03};
  assert(!clearRide({...q,x:-edge+.13},inside,kind));
  assert(clearRide({...q,x:-edge-.01},inside,kind));
  assert(clearRide({...q,h:6},null,kind));
}
roadUsers.length=0;
console.log("Cycling, scooter and all five powered/tandem rentals: swept contacts, clearance, occupants, reversing and deck heights OK");
