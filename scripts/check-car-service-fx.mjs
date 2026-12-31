import assert from "node:assert/strict";
import * as T from "three";
import {carEffects} from "../public/daegu-car-fx.js";
import {serviceTime} from "../public/vehicle-service.js";
import {serviceStations} from "../public/daegu-west-service.js";
import {carSpecs} from "../public/daegu-car.js";
import {surfaceAt} from "../public/daegu-art-grid.js";

const scene=new T.Group(),actor=new T.Group(),eye=new T.Vector3();
const chest=new T.Group();actor.add(chest);
let created=0,grips=0;
const fx=carEffects(scene,null,{
  create(){created++;return {group:actor,chest};},
  update(m,a,{floor}){
    actor.visible=true;actor.position.set(a.x-50000,floor,a.y-40000);
    chest.rotation.x=0;
  },
  gripTool(m,i,v){assert(Number.isFinite(v.length()));grips++;}
});
const car={group:new T.Group()},start=10000;
function show(model,kind,age,local=true){
  car.spec=carSpecs[model];
  fx.begin(eye,"low");
  fx.show(car,{model,service:{kind,at:start}},start+age,0,local);
  fx.finish();
}
show("bmw","wash",1500);
assert.equal(created,0,"No attendants away from a forecourt");
for(const p of serviceStations){
  for(const [index,model] of Object.keys(carSpecs).entries()){
    car.group.position.set(p.x-6,surfaceAt(p.x-6,p.z),p.z);
    car.group.rotation.y=index*.36;
    show(model,"fuel",1000,false);
    assert(!actor.visible||!created,"Cull at distance");
    for(const [kind,duration] of Object.entries(serviceTime)){
      let startPosition;
      for(const t of [0,.5,.89]){
        grips=0;show(model,kind,duration*t);
        assert(actor.visible&&grips===2);
        const tools=scene.getObjectByName("주유소 · 작업 도구");
        const [metal,water]=tools.children;
        assert(metal.visible&&metal.count<metal.instanceMatrix.count);
        assert.equal(water.visible,kind==="wash"&&t===.5);
        assert(water.count<water.instanceMatrix.count);
        for(const m of tools.children){
          assert(m.instanceMatrix.array.subarray(0,m.count*16).every(Number.isFinite));
        }
        if(!t)startPosition=actor.position.clone();
        if(t===.5)assert(startPosition.distanceTo(actor.position)>.1);
      }
      show(model,kind,duration);
      assert(!actor.visible,"Return worker after "+kind);
    }
  }
}
assert.equal(created,1,"Reuse staff across models, tools and station changes");
console.log("Service animations, both hands, crew reuse and distance culling passed");
