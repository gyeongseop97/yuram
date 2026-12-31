import assert from "node:assert/strict";
import * as T from "three";
import {carEffects} from "../public/daegu-car-fx.js";
import {distribution,headlamps} from "../public/headlamp.js";
import {carSpecs,carRentals} from "../public/daegu-car.js";
import {makeRentalCar} from "../public/daegu-car-model.js";
import {serviceStations} from "../public/daegu-west-service.js";
import {serviceStart,serviceStep,serviceStats,attachStats,serviceTime,parkStats} from "../public/vehicle-service.js";

const scene=new T.Scene(),projectors=headlamps(scene),lit=()=>scene.children.filter(c=>c.isSpotLight&&c.visible);
assert(distribution(0,.018,true)>.85&&distribution(0,.018,false)<.001);
assert(distribution(0,-.045,false)>.5&&distribution(.65,0,true)===0);
for(const [key,spec] of Object.entries(carSpecs)){
  const car=makeRentalCar(0x31568a,key);
  car.group.position.set(-2678,8,-281);car.group.rotation.set(.02,1.08,.03);
  assert(car.lenses.height>.24&&car.lenses.height<1.6&&car.lenses.front>spec.length*.35,key);
  projectors.aim(car,10,1,false,"high");
  const lamps=lit();assert.equal(lamps.length,2);
  const low=lamps[0].map;
  scene.updateMatrixWorld(true);
  for(const l of lamps){
    l.shadow.updateMatrices(l);
    assert(l.castShadow&&l.distance===67);
    const source=car.group.worldToLocal(l.position.clone());
    assert(source.z>car.lenses.front&&Math.abs(source.x)<spec.width/2);
    const uv=l.target.position.clone().applyMatrix4(l.shadow.matrix);
    assert(Math.abs(uv.x-.5)<.001&&Math.abs(uv.y-.5)<.001);
  }
  projectors.aim(car,20,1,true,"medium");assert.equal(lit().length,1);
  assert(lit()[0].map!==low&&lit()[0].distance>120);
  projectors.aim(car,25,1,false,"low");assert(!lit()[0].castShadow);
  projectors.off();assert.equal(lit().length,0);
}
assert.equal(scene.children.filter(c=>c.isSpotLight).length,2);
// One bounded projector set for bystanders and passengers, independent of
// player iteration order. A remote high beam cannot override our own switch.
{
  const group=new T.Group(),fx=carEffects(group),eye=new T.Vector3();
  const testCar=x=>{
    const car=makeRentalCar(0x123456,"sedan");
    car.group.position.x=x;return car;
  };
  const near=testCar(10),far=testCar(24),unlit=testCar(5);
  const lights=()=>group.children.filter(c=>c.isSpotLight&&c.visible);
  fx.begin(eye,"high");
  fx.show(far,{controls:4},100,1,false);
  fx.show(near,{lamps:1},100,1,false);
  fx.finish();
  assert.equal(lights().length,2);assert(lights().every(l=>l.distance===67&&l.position.x<12));
  for(const localFirst of [false,true]){
    fx.begin(eye,"high");
    if(localFirst)fx.show(unlit,{lamps:2},200,1,true);
    fx.show(near,{controls:4},200,1,false);
    if(!localFirst)fx.show(unlit,{lamps:2},200,1,true);
    fx.finish();assert.equal(lights().length,0);
  }
  fx.begin(eye,"medium");
  fx.show(near,{lamps:1},300,1,false);
  fx.show(far,{controls:4},300,1,true);
  fx.finish();assert.equal(lights().length,1);assert(lights()[0].position.x>22);
  fx.begin(eye,"high");fx.finish();assert.equal(lights().length,0);
}
for(const lot of carRentals)for(const kind of Object.keys(serviceTime)){
  assert.equal(serviceStart({...lot,speed:0},kind,1000),null);
}
for(const p of serviceStations)for(const kind of Object.keys(serviceTime)){
  const car={...p,speed:0},stats={fuel:30,dust:64,condition:50};
  const job=serviceStart(car,kind,1000);assert.equal(job.end,1000+serviceTime[kind]);
  assert.equal(serviceStart({...car,speed:1},kind,10),null);
  assert.equal(serviceStep(job,car,stats,job.end-1),"busy");
  assert.equal(serviceStep(job,{...car,z:p.z+22},stats,job.end),"cancel");
  assert.deepEqual(stats,{fuel:30,dust:64,condition:50});
  assert.equal(serviceStep(job,car,stats,job.end),"done");
  assert.deepEqual(stats,{fuel:kind==="fuel"?100:30,dust:kind==="wash"?0:64,condition:kind==="fix"?100:50});
  const parked={};attachStats(car,stats);parkStats(car,parked);
  assert.deepEqual(serviceStats(parked),stats);
}
console.log("Fleet optics, bounded lighting and station-only service passed.");
