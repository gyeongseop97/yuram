import assert from "node:assert/strict";
import {carSpec} from "../public/daegu-car.js";
import {driveCar} from "../public/daegu-car-motion.js";
import {contact} from "../public/daegu-contact.js";

const origin={x:-188,z:440,h:4,heading:0,model:"sport",speed:54,steer:0};
const at=(x,z)=>({x,z,heading:180,h:4,speed:7,ambient:true});
const other=at(origin.x,origin.z-6.8),car={...origin};
driveCar(car,.16,1,0,false,[other],5000);
assert(car.bumpAt===5000&&car.force>.95&&other.impactUntil>5000);
assert(car.speed<0&&car.braking&&car.z>other.z+4,"collision at maximum speed");
const before=car.z;
driveCar(car,.16,-1,0,false,[other],5160);
assert(car.z>before,"reverse away from contact");
const differentDeck={...other,h:11},bridge={...origin};
driveCar(bridge,.16,1,0,false,[differentDeck],6000);
assert(bridge.speed>50&&bridge.z<other.z,"separate decks");
const spec=carSpec("sport");
for(let yaw=0;yaw<360;yaw+=15){
  const s=Math.sin(yaw*Math.PI/180),c=Math.cos(yaw*Math.PI/180);
  const a={x:0,z:0,heading:yaw,h:2,speed:15};
  const b={x:3.95*s,z:-3.95*c,heading:yaw,h:2,speed:3,spec};
  const q={x:.14*s,z:-.14*c,heading:yaw};
  assert(contact(a,q,spec,[b],20));
  assert.equal(b.impactUntil,undefined,"never write to other players");
  assert(!contact(a,{x:-.14*s,z:.14*c,heading:yaw},spec,[b],30));
}
const side={x:0,z:0,heading:10,h:4,speed:15};
const parked={x:2.1,z:-1.6,heading:0,h:4,speed:0,spec};
const slide={x:.035,z:-.2,heading:10};
assert(!contact(side,slide,spec,[parked],6300));
assert(side.speed<15&&side.speed>10&&slide.x<.035,"glancing contact slides along body");
console.log("Daegu vehicle contacts, high speed, reverse, overpasses and grazing passed.");
