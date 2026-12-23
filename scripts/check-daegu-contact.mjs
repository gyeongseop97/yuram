import assert from "node:assert/strict";
import {carSpec} from "../public/daegu-car.js";
import {driveCar} from "../public/daegu-car-motion.js";
import {surfaceAt} from "../public/daegu-art-grid.js";
import {contact,velocity,receiveImpact} from "../public/daegu-contact.js";

const origin={x:-188,z:440,h:surfaceAt(-188,440)+.008,heading:0,model:"sport",speed:54,steer:0};
const at=(x,z)=>({x,z,heading:180,h:surfaceAt(x,z)+.008,speed:7,ambient:true});
const other=at(origin.x,origin.z-6.8),car={...origin};
driveCar(car,.16,1,0,false,[other],5000);
assert(car.bumpAt===5000&&car.force>.95&&other.impactUntil>5000);
assert(car.speed>0&&car.speed<origin.speed&&car.braking&&car.z>other.z+4,"collision at maximum speed");
assert(other.kickZ<0,"traffic receives momentum");
const fixed={...at(origin.x,origin.z-6.8),ambient:false,speed:0},bounce={...origin};
driveCar(bounce,.16,1,0,false,[fixed],5000);
const before=bounce.z;
assert(bounce.speed<0&&!fixed.kickZ,"anchored parked car");
driveCar(bounce,.16,-1,0,false,[fixed],5160);
assert(bounce.z>before,"reverse away from contact");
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

const gt=carSpec("gt"),longCar={x:0,z:0,heading:0,h:4,speed:10,model:"gt"};
const offset={x:gt.width-.2,z:-gt.length-.04,heading:0,h:4,speed:0,spec:gt};
assert(contact(longCar,{...longCar,z:-.08},gt,[offset],6400),"offset GT bumper contact");

// Transfer part of the closing speed into a stationary peer. The sender
// never writes the remote avatar. Only the receiving client moves its car.
const sender="a".repeat(32),target="b".repeat(32),start=4200;
function rearEnd(speed,model){
  const a={x:0,z:0,h:3,heading:0,speed,model:"sedan"};
  const b=Object.freeze({x:0,z:-3.95,h:3,heading:0,speed:0,spec:carSpec(model),driver:target,start});
  assert(contact(a,{...a,z:-.16},carSpec("sedan"),[b],7000));
  assert(a.push?.impactTarget===target&&a.push.impactStart===start&&a.speed>0&&a.speed<speed);
  assert(Math.abs(a.push.impactX)<.01&&a.push.impactZ<0);
  return a;
}
const heavy=rearEnd(16,"suv"),light=rearEnd(16,"sport"),slow=rearEnd(6,"sport");
assert(heavy.speed<light.speed&&Math.abs(heavy.push.impactZ)<Math.abs(light.push.impactZ));
assert(Math.abs(slow.push.impactZ)<Math.abs(light.push.impactZ));
const report={kind:"car",impactAt:7000,h:3,...light.push};
const peers=new Map([[sender,{avatar:{x:50000,y:40000,daeguRide:report}}]]);
function receive(time=7170,rideStart=start,id=target,x=0){
  const p={x,z:-3.95,heading:90,h:3,speed:0,model:"sport"};
  receiveImpact(p,{start:rideStart},id,peers,time);
  return p;
}
const pushed=receive();
assert(Math.abs(velocity(pushed).z-light.push.impactZ)<.001&&pushed.slide<0);
receiveImpact(pushed,{start},target,peers,7650);
assert(Math.abs(velocity(pushed).z-light.push.impactZ)<.001,"only one kick per snapshot");
for(const p of [receive(8100),receive(7100,42),receive(7100,start,sender),receive(7100,start,target,30)]){
  assert.equal(velocity(p).z.toFixed(2),"0.00");
}
const local={x:0,z:-3.95,heading:0,h:3,speed:0,model:"sport"};
const approaching={x:0,z:0,heading:0,h:3,speed:16,driver:sender,spec:carSpec("sedan"),start:1200};
contact(local,{...local},spec,[approaching],7000);
assert(local.speed>5,"stationary driver receives momentum immediately");
const once=local.speed;
receiveImpact(local,{start},target,peers,7150);
assert.equal(local.speed,once,"network report after local collision");
// Stale pressure, a re-rented vehicle, a different deck or pulling the
// target towards the sender must never move the receiving car.
const pressure={kind:"car",model:"suv",h:3,pressAt:7000,pressStart:start,pressTarget:target,pressX:0,pressZ:-1.8};
const uploader=peers.get(sender).avatar;
uploader.heading=0;uploader.y=40000-1.2;uploader.daeguRide=pressure;
assert.equal(receive().pressZ,-1.8);
for(const p of [receive(8100),receive(7100,42),receive(7100,start,sender),receive(7100,start,target,10)])assert(!p.pressZ);
for(const patch of [{h:9},{pressZ:2},{pressZ:-6},{driver:sender}]){
  uploader.daeguRide={...pressure,...patch};
  assert(!receive().pressZ);
}
console.log("Vehicle contact, mass, speed, reverse, overpasses, sideswipes, stationary drivers and delayed impacts passed.");
