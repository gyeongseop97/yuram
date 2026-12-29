import assert from "node:assert/strict";
import {cityVisitors} from "../public/daegu-strollers.js";
import {excursions} from "../public/daegu-excursions.js";
import {places,daeguWalkable} from "../public/daegu-layout.js";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";
import {riverHire} from "../public/daegu-river.js";
import {gatStops,mountainAt} from "../public/palgong.js";
import {cablePeriod,cableClock} from "../public/daegu-cable.js";
import {spark,wheelSeat} from "../public/daegu-spark.js";
import {vehicle,onFloor} from "../public/daegu-cabin.js";
const clock=1795724489000;
for(const p of [places.kim,places.daegu,places.seomun,places.suseong,places.station,places.dureau]){
 const anchor=daeguPoint(p),list=cityVisitors(clock,anchor,[],false,[]);
 assert(list.length>4&&list.length<=26);
 assert.deepEqual(cityVisitors(clock,anchor,[],false,[]),list);
 assert(cityVisitors(clock,anchor,[],true,[]).length<=12);
 assert.equal(new Set(list.map(q=>q.id)).size,list.length);
}
const modes=new Set();
for(let t=clock;t<clock+90000;t+=300){
 const trip=excursions(t,daeguPoint(riverHire),[],false);
 for(const q of trip){
   const r=q.daeguRide;
   if(r?.driver)assert(trip.some(a=>a.id===r.driver));
   modes.add(r?.kind??"rent");
   assert(daeguWalkable(localDaegu(q)),q.id+" at "+t);
 }
}
for(const k of ["rent","moto","tandem","formula","cart"])assert(modes.has(k));
for(const p of gatStops){
 const list=excursions(clock,daeguPoint(p),[],false);
 assert(list.length>=3);
 for(const q of list){
   const pos=localDaegu(q);
   assert(mountainAt(pos.x,pos.z).d<1.6);
   assert.equal(q.look.back,"daypack");
 }
}
for(let i=0;i<2;i++)for(let t=0;t<2*cablePeriod;t+=1300){
 const car=cableClock(i,t),me={daeguRide:{kind:"cable",line:i,chair:5}};
 const riders=excursions(t,daeguPoint(car),[me],false).filter(p=>p.daeguRide?.line===i);
 assert.equal(riders.length,3);
 for(const q of riders){
   const r=q.daeguRide;
   assert.notEqual(r.chair,5);
   if(!car.at)assert(Number.isInteger(r.chair));
   const pose=onFloor(vehicle(r,t),r);
   assert.equal(q.x,pose.x);assert.equal(q.y,pose.y);assert.equal(r.h,pose.h);
 }
}
for(let t=clock;t<clock+35000;t+=370){
 const list=excursions(t,{...daeguPoint(spark),daeguRide:{kind:"spark"}},[{daeguRide:{kind:"spark",slot:0,seat:3}}],false);
 const seats=new Set(["0/3"]);
 for(const q of list){
   const r=q.daeguRide;
   if(r.slot==null)continue;
   const key=r.slot+"/"+r.seat;
   assert(!seats.has(key));seats.add(key);
   const seat=wheelSeat(r,t);
   assert.equal(q.x,seat.x);assert.equal(q.y,seat.y);assert.equal(r.h,seat.h);
 }
 assert(seats.size>=10);
}
console.log("City excursions, boarding clocks, seat priority, river loop and mountain paths passed.");