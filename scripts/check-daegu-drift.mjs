import assert from "node:assert/strict";
import {driveCar} from "../public/daegu-car-motion.js";
import {carSpecs} from "../public/daegu-car.js";
import {velocity} from "../public/daegu-contact.js";
import {drawLiveMotion} from "../public/motion-stream.js";

const start={x:-5298.1,z:-2854.7,heading:252.522188,steer:0};
const delta=(a,b)=>(a-b+540)%360-180;
// Compare actual travel direction, not just visual yaw. At 60 km/h a
// committed slide should put the car on the way back in a few lanes.
function hairpin(model,hz,dir,pedal){
  const c={...start,model,speed:60/3.6};
  let yaw=0,track=0,last=c.heading,path=last,width=0;
  const a=start.heading*Math.PI/180;
  for(let i=0;i<hz*1.6;i++){
    const slide=i<hz*.8;
    driveCar(c,1/hz,pedal,slide?dir:0,false,[],i*1000/hz,slide);
    assert(!c.hit);
    const v=velocity(c),bearing=Math.atan2(v.x,-v.z)*180/Math.PI;
    yaw+=dir*delta(c.heading,last);last=c.heading;
    track+=dir*delta(bearing,path);path=bearing;
    width=Math.max(width,dir*((c.x-start.x)*Math.cos(a)+(c.z-start.z)*Math.sin(a)));
    if(i+1===hz*.5)assert(track>65&&track<98,"corner entry");
  }
  assert(yaw>146&&yaw<190&&Math.abs(track-yaw)<.15,"controlled drift exit");
  assert(!c.drift&&width<16.5);
  if(model==="sport")assert(Math.abs(track-180)<6&&width<10.5,"sport hairpin");
  return track;
}
for(const model of Object.keys(carSpecs))for(const dir of [-1,1]){
  for(const pedal of [0,1]){
    const angle=hairpin(model,60,dir,pedal);
    for(const hz of [20,30,120])assert(Math.abs(hairpin(model,hz,dir,pedal)-angle)<2);
  }
  const c={...start,model,speed:60/3.6};
  driveCar(c,.35,1,dir,false,[],0,true);
  const startSpeed=Math.hypot(c.speed,c.slide);
  for(let i=0;i<Math.ceil(60*(startSpeed/carSpecs[model].brake+.38));i++)driveCar(c,1/60,1,dir,true,[],0,true);
  assert(startSpeed>12&&!c.hit&&!c.drift&&!c.slide&&!c.speed,"brake wins over a powered slide");
}
function run(model,hz,dir){
  const car={...start,model,speed:50/3.6},plain={...car};
  const dt=1/hz;
  for(let i=0;i<hz*.5;i++){
    driveCar(car,dt,1,dir,false,[],i*dt*1000,true);
    driveCar(plain,dt,1,dir,false);
    assert(!car.hit&&car.drift>=0&&car.drift<=1&&Math.abs(car.steer)<=.61);
    assert(Math.hypot(car.speed,car.slide)<=carSpecs[model].kph/3.6+.00001);
  }
  const v=velocity(car),slip=delta(car.heading,Math.atan2(v.x,-v.z)*180/Math.PI);
  assert(car.drift>.8&&slip*dir>19&&slip*dir<40,"body yaw leads velocity");
  assert((car.slide||0)*dir< -3&&plain.slide===0);
  assert(delta(car.heading,plain.heading)*dir>13);
  const {x,z,heading}=car;
  const correction={...car};
  for(let i=0;i<hz*.2;i++)driveCar(correction,dt,0,-dir,false,[],0,true);
  assert(correction.slipAngle*dir<0,"countersteer transfers grip");
  for(let i=0;i<hz;i++)driveCar(car,dt,0,0,false);
  assert(!car.drift&&!car.slipAngle&&Math.abs(car.slide)<.0001,"release");
  return {x,z,heading,slip};
}
for(const model of Object.keys(carSpecs)){
  for(const dir of [-1,1]){
    const base=run(model,60,dir);
    for(const rate of [20,30,120]){
      const sample=run(model,rate,dir);
      assert(Math.hypot(sample.x-base.x,sample.z-base.z)<.22,"frame rate consistency");
      assert(Math.abs(delta(sample.heading,base.heading))<1.5);
    }
    if(dir===1)console.log(model,"slip angle",base.slip.toFixed(1));
  }
  for(const [speed,turn,brake] of [[0,1,false],[2,1,false],[-5,1,false],[15,0,false],[15,1,true]]){
    const c={...start,speed,model};
    driveCar(c,.2,0,turn,brake,[],0,true);
    assert(!c.drift&&!c.slide);
  }
}
const car="sedan";
const person={avatar:{daeguRide:{kind:"car",model:car}},position:{x:0,y:0,heading:0},velocity:{},error:{},sample:{at:750},
  live:{frames:[{at:800,x:0,y:0,heading:0,vx:0,vy:-10,car,drift:0,steer:0},{at:1000,x:0,y:-2,heading:15,vx:3,vy:-9,car,drift:1,steer:.2}],interval:200,delay:100}};
assert(drawLiveMotion(person,1000,1/60));
assert(Math.abs(person.drawnCar.drift-.5)<.0001&&Math.abs(person.drawnCar.steer-.1)<.0001);
assert(drawLiveMotion(person,1750,1/60));
assert.equal(person.drawnCar.drift,0,"stop remote smoke on stale packets");
console.log("Drift controls, limits, left/right recovery and peer interpolation passed.");
