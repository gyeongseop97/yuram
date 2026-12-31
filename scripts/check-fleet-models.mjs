import assert from "node:assert/strict";
import {Group} from "three";
import {createResidentLife} from "../public/resident-life.js";
import {residentStreets} from "../public/daegu-resident-streets.js";
import {carSpecs,carRentals,isElectric} from "../public/daegu-car.js";
import {thumbnail} from "../public/daegu-car-choice.js";
import {listPrice} from "../public/drive-garage.js";
import {createTraffic,styles} from "../public/daegu-traffic.js";
import {trafficGeometry} from "../public/daegu-traffic-geometry.js";
import {createTrafficLink} from "../public/traffic-link.js";
import {daeguPoint} from "../public/region-coordinates.js";
import {skidMarks} from "../public/daegu-skid-marks.js";

const city=createResidentLife(residentStreets,"fleet","daegu"),seen=new Set();
const sim=createTraffic(),source=createTrafficLink(),observer=createTrafficLink();
let clock=1795724489000;
for(const eye of carRentals){
  clock+=5000;
  source.reset("a");observer.reset("b");
  const me=daeguPoint(eye),fleet=sim(clock,eye,0,[],city);
  source.combine(fleet,clock,me,0,styles,city);
  const packet=source.packet(clock,me);
  assert(packet.cars.every(r=>r[10]>=0));
  observer.receive({...me,id:"a",at:clock,seq:1,traffic:packet});
  for(const v of observer.combine([],clock,me,.02,styles,city)){
    const original=fleet.find(c=>c.id===v.id);
    assert.equal(v.motorist.id,original.motorist.id);
    assert.equal(v.spec,original.spec);
    assert.equal(original.motorist.id,city.motorist(v.motorist.serial).id);
    seen.add(v.spec.model);
  }
}
assert.deepEqual(seen,new Set(Object.keys(carSpecs)));
assert.deepEqual(new Set(Object.keys(carSpecs).filter(isElectric)),new Set(["gt","evy","shuttle"]));
for(const [id,seats,top] of [["trek",2,1.92],["shuttle",4,1.96],["rally",4,1.524],["apex",2,1.303]]){
 const v=styles.find(spec=>spec.model===id);
 assert.equal(v.capacity,seats);
 assert.equal(v.top,top);
 assert(seen.has(id),id+" in replicated traffic");
}
for(const name of seen){
  assert(listPrice[name]>0);
  assert.match(thumbnail(name),/^<svg/);
  const a=trafficGeometry(name,false),b=trafficGeometry(name,true);
  assert.equal(a.v.seatX,carSpecs[name].seatX);
  assert.equal(a.v.L*2,carSpecs[name].length);
  assert.equal(a.windows,b.windows);
  assert(b.body.index.count<a.body.index.count*.5);
  assert(a.body.attributes.panel.count===a.body.attributes.position.count);
  assert.equal(b,trafficGeometry(name,true));
}
const scene=new Group(),trail=skidMarks(scene),car={heading:0,spec:carSpecs.sport,group:new Group(),contacts:{rl:0,rr:0}};
const ride={start:1,steer:.2,drift:.9};
function draw(t,z){
  car.group.position.z=z;
  trail.begin(t,{position:car.group.position},"low");trail.emit(car,ride);trail.draw();
}
draw(1,0);draw(41,-1);
const marks=scene.getObjectByName("daegu-skid-marks");
assert.equal(marks.geometry.drawRange.count,12);
draw(81,-50);ride.start=2;draw(121,-51);
assert.equal(marks.geometry.drawRange.count,12);
for(let i=1;i<200;i++)draw(121+i*20,-51-i*.45);
assert.equal(marks.geometry.drawRange.count,128*6);
draw(10000,-142);assert(!marks.visible);
console.log(seen.size,"rental body styles and NPC identities replicated. Skid ribbons capped, disconnected and faded.");
