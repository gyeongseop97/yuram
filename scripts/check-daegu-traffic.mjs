import assert from "node:assert/strict";
import {createTraffic} from "../public/daegu-traffic.js";
import {daeguWalkable} from "../public/daegu-layout.js";
import {carRentals} from "../public/daegu-car.js";

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const sim=createTraffic(),other=createTraffic();
const epoch=1795724489000;
let time=epoch,vehicles=0,samples=0,turns=0,near=0,brakes=0;
const districtCounts={};
for(const observer of carRentals){
  // Independent clients joining at the same time start from the same lanes.
  const start=sim(time+=8000,observer,0);
  assert.deepEqual(start,other(time,observer,0));
  const seen=new Set();
  let prev=new Map(start.map(v=>[v.id,{...v}]));
  districtCounts[observer.place]=start.length;
  for(let i=0;i<300;i++){
    const cars=sim(time+=100,observer,.1);
    assert.ok(cars.length<=26);
    assert.equal(new Set(cars.map(v=>v.id)).size,cars.length);
    for(let j=0;j<cars.length;j++){
      const v=cars[j],d=distance(observer,v);
      seen.add(v.id);
      assert.ok([v.x,v.z,v.h,v.heading,v.speed].every(Number.isFinite),v.id);
      assert.ok(v.speed>=0&&v.speed<18&&v.heading>=0&&v.heading<360);
      assert.equal(typeof v.braking,"boolean");
      assert.ok(daeguWalkable(v),v.id+" outside usable road");
      if(d<80)near++;
      if(v.braking)brakes++;
      const old=prev.get(v.id);
      if(old){
        const angle=Math.abs((v.heading-old.heading+540)%360-180);
        assert.ok(distance(old,v)<2&&angle<11.2,v.id+" abrupt move or turn");
        if(angle>1)turns++;
      }else assert.ok(d>87,v.id+" appeared near the observer");
      for(let k=0;k<j;k++){
        const q=cars[k];
        if(Math.abs(q.h-v.h)<2.6)assert.ok(distance(v,q)>2.5,v.id+" overlaps "+q.id);
      }
      samples++;
    }
    prev=new Map(cars.map(v=>[v.id,{...v}]));
  }
  vehicles+=seen.size;
}
assert.ok(samples>25000&&near>2000&&turns>300&&brakes>300);
assert.ok(districtCounts.station>=5&&districtCounts.jungang>=5&&districtCounts.suseong>=5);

// Give the user right of way. A stopped rental in the same lane must bring
// traffic to a standstill and allow it to resume when the lane clears.
const observer=carRentals.find(p=>p.place==="station");
const test=createTraffic();
time=epoch+8000;
const v=test(time,observer,0)[0],heading=v.heading*Math.PI/180;
const driver={x:v.x+18*Math.sin(heading),z:v.z-18*Math.cos(heading),h:v.h,heading:v.heading,speed:0};
for(let i=0;i<120;i++){
  test(time+=50,observer,.05,[driver]);
  assert.ok(distance(v,driver)>5.1);
}
assert.ok(v.braking&&v.speed<.15&&distance(v,driver)<7);
for(let i=0;i<30;i++)test(time+=50,observer,.05);
assert.ok(v.speed>3);
v.impactUntil=time+1000;
const contact={...v};
for(let i=0;i<19;i++)test(time+=50,observer,.05);
assert.ok(v.braking&&v.speed===0&&distance(contact,v)===0);
for(let i=0;i<26;i++)test(time+=50,observer,.05);
assert.ok(v.speed>2&&distance(contact,v)>1);
console.log("Daegu traffic OK",{districtCounts,vehicles,samples,near,turns,brakes});
