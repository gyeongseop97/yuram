import assert from "node:assert/strict";
// Observe the original queue, independently of where cars are rented.
import {driveCar} from "../public/daegu-car-motion.js";
import {createTraffic,styles,trafficNetwork} from "../public/daegu-traffic.js";
import {slideQueue} from "../public/daegu-pileup.js";
import {overlap} from "../public/daegu-contact.js";

// Real four-car red-light queue on Keunjang-ro, Seomun Market. The last
// two used to overlap by 1.22 m while the leading two never moved.
// Keep the headway, arrival phase and cruising speed of this approach
// fixed in this test process. Reindexing a split road changes all three
// ambient values. Cars still approach, brake and queue on their own.
const approaches=new Set();
for(const pieces of trafficNetwork().values())for(const {e} of pieces){
  if(e.b.x===-1447.2&&e.b.z===-167.2&&e.lane===1&&e.uz<-.98)approaches.add(e.route);
}
assert.equal(approaches.size,1);
const [approach]=approaches;
Object.assign(approach,{speed:13.7,spacing:45,phase:12});
function push(rate,speed,duration){
  const sim=createTraffic(),observer={x:-1475.59,z:-58.18};
  let cars,time;
  for(let i=0;i<=305;i++)cars=sim(time=1795725798550+i*100,observer,.1);
  // The northbound lane veers west towards the back of the queue.
  const row=cars.filter(c=>Math.abs(c.x+1446.8+.052*(c.z+147))<.65&&c.z> -153&&c.z< -129).sort((a,b)=>a.z-b.z);
  assert.equal(row.length,4);assert(row.every(c=>c.speed<.1));
  const tail=row.at(-1),dx=row[0].x-tail.x,dz=row[0].z-tail.z;
  const a=Math.atan2(dx,-dz),ux=Math.sin(a),uz=-Math.cos(a);
  const rear={model:"suv",x:tail.x-4.5*ux,z:tail.z-4.5*uz,h:tail.h,heading:a*180/Math.PI,speed,steer:0};
  const along=q=>q.x*ux+q.z*uz,start=row.map(along);
  for(let i=1;i<=duration*rate;i++){
    const now=time+i*1000/rate;
    driveCar(rear,1/rate,1,0,false,cars,now);
    cars=sim(now,observer,1/rate,[rear]);
    for(let k=1;k<row.length;k++){
      const p=row[k-1],q=row[k];
      assert((overlap(p,p.spec,q,q.spec)?.depth??0)<.015,"no crushed bumpers");
    }
  }
  const travel=row.map((q,k)=>along(q)-start[k]);
  assert(travel.every(d=>d>3),"push reaches every car");
  for(let i=1;i<=260;i++)cars=sim(time+duration*1000+i*50,observer,.05);
  assert(row.every((q,k)=>along(q)>start[k]+travel[k]+7),"traffic resumes after release");
  return travel.map(n=>n.toFixed(2));
}
console.log("Four-car push from front to back (m)",push(60,10,3),push(20,0,5));

// Already touching bumpers. The solver must not depend on draw order or
// impose a second car limit. Use the entire nearby traffic budget.
const a=3*Math.PI/180,ux=Math.sin(a),uz=-Math.cos(a);
const spec=styles[0],make=i=>({x:-1447+ux*i*spec.length,z:-135+uz*i*spec.length,
  heading:3,spec,h:-6,speed:0,vx:0,vz:0});
function fullRow(reverse,block){
  const cars=Array.from({length:26},(_,i)=>({speed:0,car:make(i)}));
  Object.assign(cars[0].car,{kickX:14*ux,kickZ:14*uz,impactUntil:5000});
  const fixed=Object.freeze(make(cars.length));
  slideQueue(reverse?cars.slice().reverse():cars,block?[fixed]:[],1000,.05);
  const distances=cars.map(({car:p},i)=>(p.x-make(i).x)*ux+(p.z-make(i).z)*uz);
  if(block)assert(Math.max(...distances)<.002,"solid end constraint travels back through the queue");
  else{
    assert(Math.min(...distances)>.02,"a kick reaches even the last bumper");
    assert(Math.max(...distances)-Math.min(...distances)<.001);
  }
}
for(const reverse of [true,false])for(const block of [true,false])fullRow(reverse,block);
for(const variant of ["other floor","separating","gap"]){
  const p=make(0),q=make(1);
  if(variant==="other floor")q.h+=5;
  if(variant==="gap")q.z-=.28;
  const d=variant==="separating"?-1:1;
  Object.assign(p,{kickX:d*ux,kickZ:d*uz,impactUntil:2000});
  slideQueue([{car:p},{car:q}],[],1000,.05);
  assert(!q.impactUntil,variant);
}
console.log("All 26 vehicles, reverse draw order, fixed obstacles, decks and separation passed.");
