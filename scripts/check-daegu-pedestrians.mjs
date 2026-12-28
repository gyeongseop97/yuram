import assert from "node:assert/strict";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";
import {carSpecs} from "../public/daegu-car.js";
import {clearCars,separateFromCars,slideByCar,addWalkers,steerResident} from "../public/daegu-pedestrians.js";
import {roadUsers,contact} from "../public/daegu-contact.js";

const at=(x,z)=>daeguPoint({x,z});
for(const spec of Object.values(carSpecs))for(const heading of [0,37,90,181,315]){
  const a=heading*Math.PI/180,c=Math.cos(a),s=Math.sin(a),to=(u,v)=>at(u*c+v*s,u*s-v*c);
  const car={x:0,z:0,h:4,heading,spec,speed:0};
  roadUsers.splice(0,roadUsers.length,car);
  assert(!clearCars(to(-4,0),to(4,0),4));
  assert(!clearCars(to(0,5),to(0,-5),4));
  assert(clearCars(to(-4,0),to(4,0),0));
  assert(clearCars(to(-4,0),to(4,0),7));
  assert(clearCars(to(-4,3),to(4,3),4));
  assert(!clearCars(to(3,0),to(.5,0),4));
  assert(clearCars(to(.4,0),to(2,0),4));
  assert(!clearCars(to(.4,0),to(.2,0),4));
  const p=to(.7,.1);
  assert(separateFromCars(p,4,(x,y)=>{Object.assign(p,{x,y});return true;}));
  assert(clearCars(p,p,4));
  const t=to(1.4,0),b=to(.8,.3);
  assert(slideByCar(t,b.x-t.x,b.y-t.y,4,(x,y)=>clearCars(t,{x,y},4)));
  for(let i=-5;i<=5;i+=.25){
    const npc={...to(.1,i),heading,stepping:true};
    steerResident(npc,()=>4,()=>true);
    assert(clearCars(npc,npc,4));
  }
}
roadUsers.length=0;
const me={...at(0,0),id:"me"},peer={...at(0,-2.7),id:"peer"},occupied=[];
addWalkers([me,peer,{...me,id:"rider",daeguRide:{kind:"car"}},{...me,id:"bus",bus:true},{...me,id:"far",x:me.x+300}],{me,clock:0},occupied,()=>0);
assert.equal(occupied.length,2);
assert.equal(roadUsers.length,1);
assert(clearCars(me,peer,0));
const driver={...localDaegu(me),heading:0,h:0,speed:24,slide:.3};
assert(!contact({...driver,h:6},{...driver,z:-.8},carSpecs.sedan,roadUsers,0));
assert(contact(driver,{...driver,z:-.8},carSpecs.sedan,roadUsers,0));
assert(driver.braking&&driver.speed===0&&driver.slide===0);
assert(!contact({...driver,z:-.8},{...driver,z:-.65},carSpecs.sedan,roadUsers,0));
const own={...driver,ownVehicle:true,spec:carSpecs.sedan};
assert(!contact(driver,{...driver,z:-.1},carSpecs.sedan,[own],0));
assert(!clearCars(at(-3,0),at(3,0),0,[own]));
console.log("Daegu pedestrian contacts: eight models, five headings, glancing steps, exits, decks, residents and braking passed.");
