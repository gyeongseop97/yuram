import assert from "node:assert/strict";
import {replyToWave} from "../public/resident-greeting.js";
import {createResidentLife} from "../public/resident-life.js";
import {hurryInRain} from "../public/resident-weather.js";
import {groupTrip} from "../public/resident-tour.js";
import {dailyPose} from "../public/resident-day.js";
import {passengerService} from "../public/resident-coach.js";
import {coastVisitors} from "../public/coast-visitors.js";
import {busAt} from "../public/bus-network.js";
import {BUS_COUNT} from "../public/sejong-bus.js";
import {excursions} from "../public/daegu-excursions.js";
import {cityBusAt} from "../public/daegu-transit.js";
import {residentStreets} from "../public/daegu-resident-streets.js";
import {taxiGuest,taxiBlush} from "../public/resident-taxi.js";
import {createTraffic,styles} from "../public/daegu-traffic.js";
import {buildTraffic} from "../public/daegu-traffic-scene.js";
import {createTrafficLink} from "../public/traffic-link.js";
import {Group} from "three";

const midnight=Date.UTC(2026,4,14,15);
const storage=new Map(),before=globalThis.localStorage;
globalThis.localStorage={getItem:key=>storage.get(key),setItem:(key,v)=>storage.set(key,v)};
try{
 const resident={},p={id:"a",x:311,y:228,nickname:"소풍"};
 const hello=(who,player,t)=>{
  const pose={id:"resident-seoul-8",x:312,y:228,heading:0};
  replyToWave(who,pose,[player],t+600);
  return pose;
 };
 for(let i=0;i<4;i++){
  const t=midnight+50000*i;p.wave=t;
  assert.equal(hello(resident,p,t).gesture.kind,i<3?"wave":"heart");
  assert.equal(hello(resident,p,t+100).gesture.kind,i<3?"wave":"heart");
 }
 assert.equal(resident.friend.count,4);
 const guest={...p,id:"b",nickname:"옆방",wave:midnight+160000};
 hello(resident,guest,guest.wave);
 assert.equal(resident.friends.size,2);
 const later=midnight+300000,again={};
 const me={...p,id:"c",wave:0};
 hello(again,me,later);
 const pose=hello(again,me,later+500);
 assert.equal(pose.gesture.kind,"heart");
 assert(pose.chat.text);
 assert(!hello({}, {...me,id:"d",nickname:"다른사람"},later+500).gesture);
}finally{
 if(before===undefined)delete globalThis.localStorage;
 else globalThis.localStorage=before;
}
let previous=-1,running=false;
for(let i=0;i<=100;i++){
 const p={x:i*.12,y:0,stepping:true};
 hurryInRain(p,{a:[0,0],b:[12,0],age:i*.08,leg:{start:0,end:8}},{rain:.9},1);
 assert(p.x>previous);running||=p.running;previous=p.x;
}
assert(running&&Math.abs(previous-12)<1e-6);

for(const city of ["seoul","pohang","gyeongju","daegu"]){
 const graph=await import("../public/"+city+"-resident-streets.js");
 const g=graph.default??graph.residentStreets;
 const life=createResidentLife(g,"friends",city);
 const commuters=g.homes.map((_,i)=>life.motorist(i)).filter(p=>p.routine);
 const pairs=commuters.filter(p=>p.routine.meet);
 assert(pairs.some(p=>p.routine.meet.kind==="date"));
 assert(pairs.some(p=>p.routine.meet.kind==="friends"));
 for(const a of pairs){
  const m=a.routine.meet,b=pairs.find(p=>p.id===m.with);
  assert.equal(b.routine.meet.with,a.id);
  const clock=midnight+(m.start+1500)*1000;
  const p=dailyPose(g.nodes,a,clock),q=dailyPose(g.nodes,b,clock);
  assert.equal(p.leg.action,"meet");assert.equal(q.leg.action,"meet");
  const gap=Math.hypot(p.x-q.x,p.y-q.y);
  assert(gap>.91&&gap<1.15);
  if(p.leg.plan===2){
   const departure=dailyPose(g.nodes,a,midnight+(p.leg.end+.01)*1000);
   assert.equal(departure?.leg.glasses,2);
  }
 }
 for(const a of commuters)for(let day=0;day<7;day++){
  dailyPose(g.nodes,a,midnight+day*86400000);
  for(const l of a.schedule.legs){
   assert(l.end>=l.start);
   if(l.action==="meet")assert.equal(l.end-l.start,2700);
   if(l.action==="walk"&&l.a!==l.b)assert(g.nodes[l.a][2].includes(l.b),city+" invalid route");
  }
 }
 const tour=[1,5,9].map(i=>life.motorist(g.homes.length+i));
 const isPortal=(a,b)=>g.portals.some(([x,y])=>x===a&&y===b||x===b&&y===a);
 const poses=tour.map(p=>groupTrip(g.nodes,p.guide,p,12,32,isPortal));
 assert(poses.every(p=>p?.leg.group));
 assert(Math.hypot(poses[0].x-poses[2].x,poses[0].y-poses[2].y)<2.1);
 for(let i=1;i<12;i+=2){
  const p=life.motorist(g.homes.length+i);
  let previous;
  for(let t=2;t<598;t++){
   const q=groupTrip(g.nodes,p.guide,p,19,t,isPortal);
   assert(q,city+" station walk");
   if(previous)assert(Math.hypot(q.x-previous.x,q.y-previous.y)<2.6);
   previous=q;
  }
 }
 console.log(city,pairs.length/2,"appointments, three rail companions");
}
for(const city of ["pohang","gyeongju","daegu"]){
 const route=city==="pohang"?coastVisitors.busRoute:null;
 const passengers=passengerService(city,route);
 const anchor=t=>city==="daegu"?{x:50000+cityBusAt(0,t).x,y:40000+cityBusAt(0,t).y}:
  route?route.at(0,t):busAt(BUS_COUNT,t);
 const actors=(t,players=[])=>{
  if(city==="gyeongju")t+=Date.UTC(2026,0,1);
  return city==="daegu"?excursions(t,anchor(t),players,false):passengers(t,anchor(t),players,3);
 };
 const boarding=actors(6900).find(p=>p.stepping&&p.coachStep!=null&&
   p.id.startsWith("coach-"+city+"-"+(city==="gyeongju"?BUS_COUNT:0)+"-"));
 assert(boarding,city+" boarding");
 const seated=actors(13700).find(p=>p.id===boarding.id);
 assert(seated,city+" seated");
 const seat=p=>p.bus?.seat??p.coast?.chair??p.daeguRide?.chair;
 assert.equal(seat(seated),1);
 const shifted=actors(13700,[seated]).find(p=>p.id===boarding.id);
 assert.notEqual(seat(shifted),seat(seated));
 let leaves=false;
 for(let t=14500;t<500000;t+=750){
  if(actors(t).some(p=>p.id===boarding.id&&p.coachStep!=null&&p.stepping)){leaves=true;break;}
 }
 assert(leaves,city+" alighting");
 console.log(city,"boarded, yielded a seat and alighted");
}

// Real late-night taxis. The same resident must never be sitting at the
// wheel, standing in the street and riding in the back at the same time.
const eye={x:-136.87,z:-203.76},player={x:50000+eye.x,y:40000+eye.z};
const night=Date.UTC(2026,10,23,13);
const city=createResidentLife(residentStreets,"demo","daegu");
const sim=createTraffic({scheduled:true});
const fleet=sim(night,eye,0,[],city);
const cabs=fleet.filter(c=>taxiGuest(c)!=null);
assert(cabs.length>0);
assert(cabs.some(c=>taxiBlush(c)));
const ids=fleet.map(c=>c.motorist.serial).concat(cabs.map(c=>taxiGuest(c)));
assert.equal(ids.length,new Set(ids).size);
for(const cab of cabs){
 const r=city.motorist(taxiGuest(cab));
 assert.equal(r.ridingTaxi,cab.id);
 assert(!r.drivingCar);
 assert.equal(taxiBlush(cab),r.tipsyUntil>night);
}
let visit,now;
for(let i=1;i<200;i++){
 now=night+i*100;
 visit=sim(now,eye,.1,[],city).find(c=>taxiGuest(c)!=null&&c.walk?.moving);
 if(visit)break;
}
assert(visit&&visit.motorist.action==="park"&&visit.speed===0);
const owner=createTrafficLink(),peer=createTrafficLink();
owner.reset("one");peer.reset("two");
owner.combine([visit],now,player,.016,styles);
const traffic=owner.packet(now,player);
assert.equal(traffic.cars[0].length,19);
assert(traffic.cars[0][9]>=0&&traffic.cars[0][9]<=4194303);
peer.receive({id:"one",seq:1,at:now,traffic,...player});
const copy=peer.combine([],now,player,.016,styles,city)[0];
assert.equal(taxiGuest(copy),taxiGuest(visit));
assert(copy.walk.moving);
const scene=new Group(),poses=[];
const draw=buildTraffic(scene,null,{create:()=>({group:new Group()}),update:(model,p)=>poses.push(p)});
draw([copy],{position:copy},now);
assert.equal(poses[0].id,"resident-daegu-"+taxiGuest(visit));
assert(poses[0].stepping);
assert(scene.children.some(mesh=>mesh.userData.trafficPart==="driver"&&mesh.count===1));
sim.suspend();
for(const c of cabs)assert(!city.motorist(taxiGuest(c)).ridingTaxi);
console.log(cabs.length,"late taxis, back seat identity, curb stop, walking and remote observer");
