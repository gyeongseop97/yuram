import assert from "node:assert/strict";
import {Group,PerspectiveCamera} from "three";
import {createResidentLife} from "../public/resident-life.js";
import {residentStreets} from "../public/daegu-resident-streets.js";
import {arcBay} from "../public/daegu-parking.js";
import {buildTraffic} from "../public/daegu-traffic-scene.js";
import {createTraffic} from "../public/daegu-traffic.js";

const sim=createTraffic(),city=createResidentLife(residentStreets,"demo","daegu");
const eye={x:-136.87,z:-203.76},time=1795724489000;
const none={driver(){},finishTrips(){}};
for(const p of [eye,arcBay(1,6)])assert.equal(sim(time,p,0,[],none).length,0);
const initial=sim(time,eye,0,[],city);
assert.equal(initial.length,26);
const fleet=initial.map((v,i)=>({...v,x:eye.x+(i%3-1)*3,z:eye.z-5*Math.floor(i/3),heading:180}));
const group=new Group(),draw=buildTraffic(group,null,{
  create(){return {group:new Group()};},update(){}
});
const count=role=>group.children.reduce((n,q)=>n+(q.userData.trafficPart===role?q.count:0),0);
for(const quality of ["low","medium","high","low"]){
  for(const [i,cars] of [fleet,fleet.slice(0,1),fleet,[]].entries()){
    draw(cars,{position:eye},time+i*100,quality);
    const full=group.children.filter(q=>q.visible&&q.name.startsWith("운전자 ")).length;
    assert.equal(full+count("driver"),cars.length);
    assert.equal(count("windows"),cars.length);
    assert(full<=({low:2,medium:3,high:5})[quality]);
  }
}
const cam=new PerspectiveCamera(58,1.7,.1,500);
cam.position.set(eye.x,initial[0].h+1,eye.z);
const pair=[-1,1].map((side,i)=>({...fleet[i],x:eye.x,z:eye.z+side*25,h:initial[0].h,walk:null}));
draw(pair,cam,time);
assert.equal(count("windows"),1);
cam.rotation.y=Math.PI;
draw(pair,cam,time+100);
assert.equal(count("windows"),1);
draw(pair,cam,time+200,"high",0,true);
assert.equal(count("windows"),2,"rear view retains the car behind");
sim.suspend();
for(const v of fleet)assert(!city.motorist(v.motorist.serial).drivingCar);
for(const p of [eye,arcBay(1,6)]){
  const cars=sim(time+200,p,0,[],city);
  assert(cars.length>0);
  for(const v of cars)assert.equal(city.motorist(v.motorist.serial).drivingCar,v.id);
}
// Live schedules are intentionally separate from the full-capacity stress test.
for(const [hour,limit,job] of [[5,15,2],[8,26,0],[12,23,1],[23,18,0]]){
  const live=createTraffic({scheduled:true});
  const clock=Date.UTC(2026,10,23,hour-9);
  const cars=live(clock,eye,0,[],city);
  assert(cars.length>0&&cars.length<=limit);
  for(const c of cars)assert(c.motorist);
  assert(cars.some(c=>c.job===job),JSON.stringify({hour,jobs:cars.map(c=>c.job)}));
  draw(cars.map((c,i)=>({...c,x:eye.x,z:eye.z-i*.5,indicator:3})),{position:eye},clock,"high");
  live.suspend();
}
console.log("All 26 drivers present across camera changes and quality tiers; no cars without residents.");
