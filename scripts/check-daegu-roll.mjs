import assert from "node:assert/strict";
import {carSpec} from "../public/daegu-car.js";
import {contact,receiveImpact,velocity} from "../public/daegu-contact.js";
import {driveCar} from "../public/daegu-car-motion.js";
import {rollAngle,rollLift,rollDuration} from "../public/daegu-roll.js";

const now=9000,sedan=carSpec("sedan"),sport=carSpec("sport");
const target="t".repeat(32),sender="s".repeat(32),start=5000;
const body={x:0,z:0,speed:0,h:1,heading:0,model:"sedan",spec:sedan};
const close=(a,b)=>assert(Math.abs(a-b)<1e-7,a+" != "+b);
function broadside({side=1,yaw=0,kph=100,victim,stamp=now}={}){
  const a=yaw*Math.PI/180,x=-side*Math.cos(a),z=-side*Math.sin(a);
  const car={...body,x:x*3,z:z*3,heading:yaw+side*90,speed:kph/3.6,model:"sport",spec:sport};
  const other=victim??{...body,heading:yaw,ambient:true,id:"taxi"};
  contact(car,{...car,x:x*2.87,z:z*2.87},sport,[other],stamp);
  assert.equal(car.rollAt,undefined,"never roll the striking car");
  return {car,other};
}
for(const side of [-1,1])for(const yaw of [0,45,90,180,270]){
  const {car,other}=broadside({side,yaw});
  assert.equal(other.rollSide,side);
  assert.equal(other.rollAt,now);
  assert(other.impactUntil>=now+rollDuration);
  const v=velocity(car),energy=sport.mass*(v.x**2+v.z**2)+sedan.mass*(other.kickX**2+other.kickZ**2);
  assert(energy<=sport.mass*(100/3.6)**2,"roll does not inject velocity");
  for(let t=-10;t<=rollDuration+10;t+=10){
    const angle=rollAngle(other,now+t),lift=rollLift(angle,sedan.width);
    assert(angle*side>=0&&Math.abs(angle)<=Math.PI/2);
    if(t<=0||t>=rollDuration)close(angle,0);
    if(t>=700&&t<=1450)close(angle,side*Math.PI/2);
    close(lift-Math.sin(angle)*side*sedan.width/2,0);
  }
  const impact={...other};
  broadside({side:-side,yaw,victim:impact,stamp:now+rollDuration+150});
  assert.equal(impact.rollAt,now,"recovery cooldown");
  broadside({side:-side,yaw,victim:impact,stamp:now+rollDuration+2000});
  assert.equal(impact.rollSide,-side,"a new collision after recovery");
}
for(const kph of [3,30,65,80])assert.equal(broadside({kph}).other.rollAt,undefined);
assert.equal(broadside({victim:{...body}}).other.rollAt,undefined,"parked display");
assert.equal(broadside({victim:{...body,ambient:true,h:6}}).other.rollAt,undefined,"overpass");
function rear(offset,speed,targetSpeed){
  const car={...body,z:4.2,x:offset,model:"sport",speed};
  const q={...body,ambient:true,speed:targetSpeed};
  contact(car,{...car,z:4.02},sport,[q],now);
  assert.equal(car.rollAt,undefined);
  return q;
}
assert.equal(rear(.6,50,42).rollSide,undefined,"fast traffic with low closing speed");
assert.equal(rear(0,40,5).rollSide,undefined,"moderate straight rear hit");
assert.equal(rear(.6,40,5).rollSide,-1,"rear corner hit");
assert.equal(rear(0,53,8).rollSide,1,"extreme rear hit");

// Either the local manifold or the delayed report can arrive first.
const remote=Object.freeze({...body,driver:target,start});
const {car}=broadside({victim:remote});
assert.equal(car.push.impactRoll,1);
const source={...body,x:-2.87,driver:sender,start:4500,model:"sport",spec:sport,heading:90,speed:100/3.6};
const local={...body};
contact(local,{...local},sedan,[source],now);
assert.equal(local.rollSide,1);
assert(local.slide>12);
assert.equal(local.push.impactRoll,undefined,"no tip marker on the reciprocal report");
const ride={kind:"car",model:"sport",h:1,impactAt:now,...car.push};
const peers=new Map([[sender,{avatar:{x:49997,y:40000,daeguRide:ride}}]]);
const receive=(q,stamp=now+200)=>receiveImpact(q,{start},target,peers,stamp);
const late={...body};
contact(late,{...late},sedan,[{...source,speed:13}],now);
const slowKick=late.slide;
assert.equal(late.rollAt,undefined);
receive(late);
assert.equal(late.rollSide,1,"restore a missed tip after observing a slower snapshot");
assert.equal(late.slide,slowKick,"no second impulse");
const echo={...ride,impactTarget:sender,impactStart:source.start,impactX:-ride.impactX,impactRoll:-1};
receiveImpact(car,{start:source.start},sender,new Map([[target,{avatar:{x:50000,y:40000,daeguRide:echo}}]]),now+200);
assert.equal(car.rollAt,undefined,"never accept an echo of the outgoing tip");
const previous=local.slide;
receive(local);
assert.equal(local.slide,previous);
assert.equal(local.rollAt,now);
const delayed={...body};
receive(delayed);receive(delayed,now+350);
assert.equal(delayed.rollAt,now+200);
assert.equal(delayed.rollSide,1);
close(delayed.slide,car.push.impactX);
const stale={...body};
receive(stale,now+1100);
assert.equal(stale.rollAt,undefined);
delete ride.impactRoll;
const recoil={...body,speed:36};
receive(recoil);
assert.equal(recoil.rollAt,undefined);
assert(recoil.slide>12,"ordinary recoil keeps its momentum");
// Holding the brake must still permit sideways sliding on a real road.
Object.assign(delayed,{x:-5298.1,z:-2854.7,heading:252.522188,steer:0});
for(let i=0;i<12;i++)driveCar(delayed,1/60,0,0,true,[],now+200+i*1000/60);
assert(Math.hypot(delayed.x+5298.1,delayed.z+2854.7)>1&&!delayed.hit);
console.log("Struck-car bank, skid, recovery, cooldown and peer impact ownership passed.");
