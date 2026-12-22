import assert from "node:assert/strict";
import * as T from "three";
import {buildDuty} from "../public/drive-duty-scene.js";
import {makeRentalCar} from "../public/daegu-car-model.js";
import {buildBandstand} from "../public/daegu-busking-scene.js";
import {daeguWalkable} from "../public/daegu-layout.js";
import {localDaegu} from "../public/region-coordinates.js";
import {riverAudience,riverStage} from "../public/river-busking.js";
import {assignedCars,duties} from "../public/drive-contracts.js";
import {carFits} from "../public/daegu-car-motion.js";
import {drivingRoute} from "../public/daegu-navigation.js";

assert(daeguWalkable(localDaegu(riverAudience)));
for(const pose of Object.values(assignedCars)){
  assert(carFits(pose));
  assert(daeguWalkable(pose));
}
const scene=new T.Group(),camera=new T.PerspectiveCamera();
const river=buildBandstand(scene);
river(camera);
assert(!scene.children[0].visible);
camera.position.set(riverStage.x,0,riverStage.z);river(camera);
assert(scene.children[0].visible);
camera.position.set(0,0,0);
let seated=0;
const kit=buildDuty(scene,{
  create(){return {group:new T.Group()};},
  update(m,p,opt){
    if(opt.seat){seated++;assert(Number.isFinite(opt.seat.base));}
    assert(Number.isFinite(opt.floor));
  }
});
const tints=[0x3388da,0x222a32,0xcaa342];
for(const {id,stops} of duties){
  const model=assignedCars[id]?.model??"sedan";
  const rim=stops.length%3,car=makeRentalCar(tints[rim],model,rim);
  const state={me:{id:"1",...stops[0],heading:0,driveDuty:{id,step:1},daeguRide:{kind:"car",model},assignedDrive:1},peers:[],clock:Date.now()};
  const base=car.group.children.length;
  kit.begin(state,camera);
  seated=0;
  kit.attach(car,state.me,model,state);
  assert.equal(seated,stops[0].passengers);
  if(id==="tow")assert.equal(car.group.children.length,base+2);
  kit.detach(car);
  for(let i=1;i<stops.length;i++){
    const stop=stops[i],r=drivingRoute(stops[i-1],stop),tail=r.at(-1);
    assert(r.length>1,id+" route missing");
    const gap=Math.hypot(tail.x-stop.x,tail.y-stop.y);
    assert(gap<stop.radius,id+" → "+stop.name+" is "+gap+" m from check-in");
    console.log(id,stop.name,r.length,"points",gap.toFixed(2),"m from check-in");
  }
}
console.log("Vehicle dispatch points, duty rendering, stage visibility and all job routes passed.");
