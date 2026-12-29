import assert from "node:assert/strict";
import {daeguPoint,inDaeguSpace} from "../public/region-coordinates.js";
import {nearbyGuide,summitWorship,coastWalkable} from "../public/daegu-region.js";
import {drivingRoute} from "../public/daegu-navigation.js";
import {route} from "../public/daegu-path.js";
import {gatStops} from "../public/palgong.js";
import {gatbawi as g,mountainAt,mountainPath,mountainRoad} from '../public/palgong.js';
import {autopilot} from '../public/daegu-autodrive.js';import {carFits,driveCar,carExit} from '../public/daegu-car-motion.js';
import {daeguWalkable} from '../public/daegu-layout.js';import {carSpecs} from '../public/daegu-car.js';import {registerDaegu} from '../public/daegu-region.js';registerDaegu();
const {lot,peak,temple,spur,join}=g;

assert(lot.s>4300&&lot.s<4500&&peak.s-lot.s>1500);
for(const p of spur){
 const world=daeguPoint(p);
 assert(inDaeguSpace(world)&&coastWalkable(world.x,world.y)&&daeguWalkable(p));
 if(p.index<=lot.index)assert(carFits({...p,model:"gt"}));
}
for(const model of Object.keys(carSpecs))assert(carExit({...lot,model}));
assert(!carFits({...temple,model:"gt"}));
for(const p of gatStops)assert.equal(nearbyGuide(daeguPoint(p))?.title,p.name);
assert(summitWorship(daeguPoint(peak))?.bow);
assert(!summitWorship(daeguPoint(lot)));
const station=daeguPoint({x:2863.1,z:-1104});
assert.deepEqual(drivingRoute(station,daeguPoint(peak)).at(-1),daeguPoint(lot));
assert.deepEqual(drivingRoute(daeguPoint(peak),station)[0],daeguPoint(lot));
const trek=route(daeguPoint(lot),daeguPoint(peak));
assert(trek.length>200);
assert(trek.every(p=>coastWalkable(p.x,p.y)));
const st=mountainRoad.points[join.index+64];
for(const [a,b,target] of [[st,peak,lot],[lot,st,st]]){
 const run=autopilot(mountainPath(a,b,true)),car={...a,heading:a.heading+180,speed:0,model:"bmw",steer:0};
 for(let i=0;i<12000;i++){
   const u=run(car,[],.06);
   if(u.reason)break;
   driveCar(car,.06,u.pedal,u.turn,u.brake,[],i*60);
   assert(!car.hit);
 }
 assert(Math.hypot(car.x-target.x,car.z-target.z)<6);
}
console.log("백안삼거리 양방향 진입·주차장 하차·관암사·관봉 도보 및 절하기 확인");
