import assert from "node:assert/strict";
import * as T from "three";
import {makeRentalCar} from "../public/daegu-car-model.js";
import {makeCarMirrors} from "../public/daegu-car-mirrors.js";
import {vehiclePower,accumulateWear,serviceNear} from "../public/daegu-car-tools.js";
import {humps,suspension,tyreRise} from "../public/daegu-car-road.js";
import {carSpecs,carRentals,canCamp} from "../public/daegu-car.js";
import {serviceStations} from "../public/daegu-west-service.js";

for(const model of Object.keys(carSpecs)){
  const car=makeRentalCar(0x1778bb,model),part=name=>car.group.getObjectByName(name);
  const update=(flags,t,hatch)=>car.update(2,.2,false,0,flags,t,2,null,0,0,hatch);
  update(1,12,false);
  assert(part("turn-left").visible&&!part("turn-right").visible);
  update(2,12,false);
  assert(!part("turn-left").visible&&part("turn-right").visible);
  update(63,48,true);
  assert(part("turn-left").visible&&part("turn-right").visible);
  assert(!part("door-glass").visible);
  assert.equal(!!part("cabriolet")?.visible,model==="sport");
  assert.equal(!!part("camp-mat")?.visible,canCamp(model));
  if(canCamp(model))assert(part("tailgate").rotation.x>1.7&&!part("rear-bench").visible);
  car.group.updateMatrixWorld(true);
  for(const o of car.group.children){
    assert(o.geometry.getAttribute("position").array.every(Number.isFinite));
    assert(o.matrixWorld.elements.every(Number.isFinite));
  }
  update(3,570,false);
  assert(!part("turn-left").visible&&!part("turn-right").visible);
  assert(part("door-glass").visible&&!part("cabriolet")?.visible&&!part("camp-mat")?.visible);
}
assert(humps.length===4);
for(const {x,z,s,c} of humps){
  const v=carSpecs.suv,h=Math.atan2(s,c)*180/Math.PI;
  assert(tyreRise(x,z)>.09);
  for(const dir of [-1,1]){
    const {front,rear,pitch}=suspension(x+s*v.axle*.5*dir,z-c*v.axle*.5*dir,h,v);
    assert(Math.sign(pitch)===dir&&Math.abs(front-rear)>.09);
  }
}
const stats={condition:100,fuel:100,dust:0};
assert.equal(vehiclePower(stats),1);
accumulateWear(stats,2000,1,.5);
assert(stats.condition<100&&stats.fuel<100&&stats.dust>0);
accumulateWear(stats,70000,1,1);
assert(stats.fuel===0&&stats.dust===100&&vehiclePower(stats)>.1&&vehiclePower(stats)<=.25);
for(const site of [...carRentals,...serviceStations])assert.equal(serviceNear(site).id,site.id);

const mirrors=makeCarMirrors(T),world=new T.Scene();
world.fog=new T.Fog(0x111111,1,100);
let target=null,count=0;
const renderer={
  domElement:{clientWidth:1280,clientHeight:720},shadowMap:{needsUpdate:true},info:{autoReset:true},autoClear:true,
  getRenderTarget:()=>target,setRenderTarget:t=>{target=t;},
  render(scene,camera){
    if(camera.isPerspectiveCamera){
      assert(target&&scene===world&&!this.shadowMap.needsUpdate);
      count++;
    }else{
      assert(!this.autoClear&&!this.info.autoReset&&scene.children.length===3);
      const top=scene.children[0];
      assert((1-top.position.y-top.scale.y)*360>60);
    }
  }
};
for(const t of [0,15,30,78,90])mirrors.refresh(renderer,world,t,"high",false,0,0,0,0,1);
assert(count===2&&!target&&world.background===null&&renderer.shadowMap.needsUpdate);
mirrors.draw(renderer);assert(renderer.autoClear&&renderer.info.autoReset);
mirrors.dispose();
console.log("Mirror cadence and restoration, controls, gate and bed, suspension, fuel and service sites passed.");
