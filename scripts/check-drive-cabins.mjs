import assert from "node:assert/strict";
import * as T from "three";
import {makeRentalCar} from "../public/daegu-car-model.js";
import {cockpitLayout} from "../public/vehicle-cabins.js";
import {cockpitDisplays} from "../public/drive-cockpit.js";
import {carSpecs} from "../public/daegu-car.js";

const canvases=[];
globalThis.document={createElement:()=>{
  const labels=[];
  const c=new Proxy({fillText(text){labels.push(String(text));},
    createLinearGradient(){return {addColorStop(){}};}},
    {get:(o,k)=>o[k]??(()=>{})});
  canvases.push(labels);
  return {getContext:()=>c};
}};
const panel=cockpitDisplays();
for(const model of ["trek","shuttle","rally","apex"]){
  const car=makeRentalCar(0x48bbca,model),v=carSpecs[model];
  car.spec=v;
  car.group.updateMatrixWorld(true);
  const solid=car.group.children.filter(m=>m.visible&&!m.material?.transparent);
  // Match the first-person eye in world3d, not the inspection camera.
  const eye=new T.Vector3(v.seatX,v.seatY+.705,v.frontZ-.026);
  const ray=new T.Raycaster(eye,new T.Vector3(0,0,1));
  assert.equal(ray.intersectObjects(solid).length,0,model+" clear windshield");
  for(const [x,y,z,w,h] of cockpitLayout(model,v)){
    for(const j of [-.36,0,.36])for(const i of [-.4,-.2,0,.2,.4]){
      const to=new T.Vector3(x+i*w,y+v.seatY+Math.cos(.205)*j*h,z+v.frontZ+Math.sin(.205)*j*h).sub(eye);
      ray.far=to.length()-.002;ray.ray.direction.copy(to).normalize();
      const hit=ray.intersectObjects(solid)[0];
      assert(!hit,model+" LCD obstructed by "+hit?.object.name);
    }
  }
  const p={x:0,y:0,vx:0,vy:-20,heading:0,daeguRide:{model,controls:0}};
  panel.show(car,p,1000,.1);
  assert.equal(canvases.length,2,"displays reused between vehicles");
  const [gauge,map]=canvases;
  assert(gauge.includes("72")&&gauge.includes("km/h"));
  assert(gauge.some(m=>model==="shuttle"?m==="D":/^D\d+$/.test(m)),model+" transmission");
  assert(map.length);
  gauge.length=map.length=0;
  panel.show(car,p,1010,.1);
  assert(!gauge.length&&!map.length,"no upload inside the display throttle interval");
  p.vy=2;p.daeguRide.braking=true;
  panel.show(car,p,1100,.9);
  assert(gauge.includes("R")&&gauge.includes("BRAKE"),model+" reverse/brake feedback");
  gauge.length=map.length=0;
  panel.hide();
  assert(!car.group.getObjectByName("cockpit").parent.visible);
}
console.log("Four new cabins, 120 LCD sight lines, forward view, live speed, gears and display reuse passed");
