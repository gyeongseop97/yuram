import assert from "node:assert/strict";
import * as T from "three";
import {tyreSmoke} from "../public/daegu-car-smoke.js";
import {drawCars} from "../public/daegu-car-scene.js";
import {carSpecs} from "../public/daegu-car.js";
import {daeguPoint} from "../public/region-coordinates.js";

const label="daegu-tyre-smoke";
function clouds(parent){
  const mesh=parent.getObjectByName(label);
  if(!mesh?.visible)return [];
  const {attributes:{position,color},drawRange}=mesh.geometry;
  const list=[];
  for(let i=0;i<drawRange.count/6;i++){
    const origin=new T.Vector3(),point=new T.Vector3();
    for(let j=0;j<4;j++)origin.add(point.fromBufferAttribute(position,4*i+j));
    origin.multiplyScalar(.25);
    const alpha=color.getW(4*i),radius=point.distanceTo(origin);
    assert([...origin,alpha,radius].every(Number.isFinite));
    assert(alpha>0&&alpha<1&&radius>0);
    list.push({origin,alpha,radius});
  }
  return list;
}

// Exercise the actual rental scene, including its terrain alignment, poses,
// rear wheel hard points, suppressed passenger clone and remote interpolation.
for(const [model,heading] of [["sport",0],["suv",90],["sedan",231]]){
  const parent=new T.Group(),draw=drawCars(parent),camera=new T.PerspectiveCamera();
  const ride={id:"car-park",kind:"car",model,drift:1,steer:.14,start:900};
  const driver={id:"pilot",daeguRide:ride,heading};
  const passenger={id:"guest",daeguRide:{...ride,driver:driver.id},heading};
  const me=model==="suv"?passenger:driver,peers=me===driver?[passenger]:[driver];
  const angle=heading*Math.PI/180;
  for(let i=0;i<=10;i++){
    const x=3000+Math.sin(angle)*i*.36,z=-1100-Math.cos(angle)*i*.36;
    const p=daeguPoint({x,z});
    Object.assign(driver,p);Object.assign(passenger,p);
    camera.position.set(x,3,z+6);
    draw({clock:1000+i*1000/60,me,peers},camera,.5,"high");
  }
  const car=parent.children.find(o=>o.name==="유람 렌터카 "+carSpecs[model].name);
  assert(car);
  const puffs=clouds(parent),mesh=parent.getObjectByName(label);
  assert(puffs.length>=10&&puffs.length<=16,"one stream per wheel, no duplicate for passenger");
  assert(mesh.parent===parent&&mesh.material.transparent&&!mesh.material.depthWrite&&mesh.material.depthTest);
  for(const tyre of car.children.slice(-4).filter(v=>v.position.z<0)){
    const patch=tyre.position.clone();patch.y=.075;
    patch.applyQuaternion(car.quaternion).add(car.position);
    assert(puffs.some(p=>p.origin.distanceTo(patch)<.54),model+" smoke at both rear wheels");
  }
  // A view change rotates the billboards without moving existing centres.
  camera.rotation.set(.3,1.8,.2);
  draw({clock:1000+10*1000/60,me,peers},camera,.5,"high");
  const rotated=clouds(parent);
  assert.equal(rotated.length,puffs.length);
  assert(rotated.every((p,i)=>p.origin.distanceTo(puffs[i].origin)<.001));
  // Return the shell immediately. The independent smoke still expands.
  delete driver.daeguRide;delete passenger.daeguRide;
  draw({clock:1280,me,peers},camera,.5,"high");
  assert(clouds(parent)[0].radius>puffs[0].radius);
  draw({clock:2200,me,peers},camera,.5,"high");
  assert.equal(mesh.visible,false);
}

function trial(hz,quality,drift=1,drivers=1){
  const parent=new T.Group(),smoke=tyreSmoke(parent),camera=new T.PerspectiveCamera();
  const fleet=Array.from({length:drivers},()=>({spec:carSpecs.sport,group:new T.Group()}));
  const ride={start:0,steer:.1,drift};
  function frame(t,x,z){
    camera.position.set(x,2,z+5);
    smoke.begin(t,camera,quality);
    fleet.forEach((car,i)=>{
      car.group.position.set(x+i*2,0,z);
      smoke.emit(car,ride);
    });
    smoke.draw(camera,.5);
  }
  for(let i=0;i<=hz;i++)frame(i*1000/hz,0,-25*i/hz);
  const trail=clouds(parent);
  if(drift<=0||!trail.length)return {count:trail.length};
  const mesh=parent.getObjectByName(label);
  assert(parent.children.length===1&&mesh.geometry.drawRange.count===trail.length*6);
  const peak=Math.max(...trail.map(v=>v.alpha));
  if(drivers===1){
    assert(trail.some(p=>p.origin.z>-15),"trail stays behind moving car");
    // No smoke ribbon across a teleport, a gap in the stream or a new ride.
    frame(1020,20,-25);
    assert(clouds(parent).every(p=>Math.abs(p.origin.x)<3));
    frame(1300,9,-25);
    assert(clouds(parent).every(p=>Math.abs(p.origin.x)<3));
    ride.start=1330;frame(1330,10,-25);
    assert(clouds(parent).every(p=>Math.abs(p.origin.x)<3));
    for(let i=1;i<=60;i++)frame(1330+i*20,10,-25);
    assert.equal(mesh.visible,false,"no new puffs when stopped with a stale drift packet");
    for(let i=1;i<=8;i++)frame(2530+i*20,10,-25-i*.5);
    assert(mesh.visible,"mesh reused when drift resumes");
    frame(100,0,0);
    assert(!mesh.visible,"clear after clock rewind");
  }
  return {count:trail.length,peak};
}
const counts=[20,60,120].map(hz=>trial(hz,"high").count);
assert(Math.min(...counts)>55&&Math.max(...counts)-Math.min(...counts)<10,"stable density across frame rates");
assert.equal(trial(60,"high",0).count,0);
const faint=trial(60,"high",.34);
assert(faint.peak<.24&&faint.count<counts[1]);
const bounds=["low","medium","high"].map(q=>trial(60,q,1,8).count);
assert(bounds[0]<=50&&bounds[1]<=102&&bounds[2]<=184);
assert(bounds[0]<bounds[1]&&bounds[1]<bounds[2]);
const match=globalThis.matchMedia;
try{
  globalThis.matchMedia=q=>({matches:q.includes("pointer")});
  assert(trial(60,"high",1,8).count<=102,"mobile budget");
  globalThis.matchMedia=()=>({matches:true});
  assert.equal(trial(60,"high").count,0,"reduced motion");
}finally{
  if(match)globalThis.matchMedia=match;
  else delete globalThis.matchMedia;
}
console.log("Daegu smoke passed. 20/60/120 Hz",counts,"8 drivers low/medium/high",bounds);
