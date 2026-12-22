import assert from "node:assert/strict";
import {driveCar} from "../public/daegu-car-motion.js";
import {carSpecs} from "../public/daegu-car.js";

// Isolate the steering rack on a constant-speed road sample. Reuse the
// same road coordinate to keep tyre grip and gradient fixed as yaw builds.
const origin={x:-5298.1,z:-2854.7,heading:252.522188};
function sweep(model,kph,dir,hz){
  const car={...origin,model,speed:kph/3.6,steer:0};
  let degrees=0;
  function tick(input){
    Object.assign(car,origin,{speed:kph/3.6});
    driveCar(car,1/hz,0,input,false);
    assert(!car.hit&&Math.abs(car.steer)<=.61);
    degrees+=car.heading-origin.heading;
  }
  for(let i=0;i<hz;i++){
    tick(dir);
    if(i+1===hz*.3&&kph===50)assert(Math.abs(degrees)>18,"city steering response");
    if(i+1===hz/10&&kph===120)assert(Math.abs(degrees)<1.6,"high speed tap");
  }
  const radius=carSpecs[model].axle/Math.abs(Math.tan(car.steer)),angle=degrees;
  for(let i=0;i<hz/10;i++)tick(-dir);
  assert(car.steer*dir<0,"prompt countersteer");
  for(let i=0;i<hz/5;i++)tick(0);
  assert(Math.abs(car.steer)<.013,"release");
  return {radius,angle};
}
for(const model of Object.keys(carSpecs)){
  for(const kph of [-12,20,30,50,80,120]){
    const {angle,radius}=sweep(model,kph,1,60);
    assert(angle*kph>0);
    if(kph===30)assert(radius<6);
    if(kph===50)assert(radius<13);
    if(kph===120)assert(radius>56);
    for(const hz of [20,30,60,120]){
      const left=sweep(model,kph,-1,hz);
      assert(Math.abs(left.angle+angle)<1.5,model+" steering rate");
      // At 20 Hz the car coasts for three physics steps before the
      // next speed sample. Compare radii at a relative tolerance.
      assert(Math.abs(left.radius/radius-1)<.01,model+" radius");
    }
  }
  const car={...origin,model,speed:50/3.6,steer:0};
  for(let i=0;i<30;i++){
    Object.assign(car,origin);
    driveCar(car,1/60,0,1,true);
  }
  assert(car.speed<10.9&&car.speed>0,"brake while turning");
}
console.log(Object.keys(carSpecs).length,"rental cars passed low-speed turns, highway taps, braking, reverse and countersteer at 20–120Hz.");
