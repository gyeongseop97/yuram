import assert from "node:assert/strict";
import {parks,roads,places,mounds,gyeongjuWalkable} from "../public/gyeongju-layout.js";
import {gyeongjuPlantings} from "../public/gyeongju-planting-layout.js";
import {gyeongjuStreets} from "../public/gyeongju-streets.js";
import {gyeongjuBikeDocks} from "../public/gyeongju-bike.js";
import {pohangStreets} from "../public/pohang-streets.js";
import {promenadeTrees,pitWidth,promenadeObstacle,beachSection} from "../public/pohang-planting-layout.js";
import {pier,dock,promenade} from "../public/pohang-layout.js";
import {coastObstacle} from "../public/coast-region.js";

const {net:city,busLane}=gyeongjuStreets();
const {trees,stationTrees,blocked}=gyeongjuPlantings(parks,roads,places.stationExit,mounds);
assert.equal(trees.length,677);
assert.equal(stationTrees.length,12);
for(const {x,z,height,bed} of trees){
 const radius=bed?Math.hypot(bed.width,bed.depth)/2+.13:height*.042+.13;
 assert(city.space(x,z)>radius,`Tree or raised bed in a street or path at ${x}, ${z}`);
 if(bed){
  const edge={x:x+.95*Math.cos(bed.yaw),z:z-.95*Math.sin(bed.yaw)};
  assert(blocked(edge)&&!gyeongjuWalkable(edge),"raised bed blocks its full footprint");
 }
}
for(const [x,z] of [[-6496.28,4185.6],[-6492.76,4190.51]]){
 assert(city.space(x,z)<0&&!blocked({x,z}),"old lane planting removed from collision grid");
}
// The approach ends before the line of station bollards, 1.6 m out from the doors.
for(const p of busLane.points){
 const forward=(p.x-places.stationExit.x)*Math.sin(2.53)+(p.z-places.stationExit.z)*Math.cos(2.53);
 assert(forward>1.6+busLane.width/2,"station hall or bollard across bus lane");
}
for(const rack of gyeongjuBikeDocks)for(const [i,a] of rack.footprint.entries()){
 const b=rack.footprint[(i+1)%rack.footprint.length];
 for(let j=0;j<=20;j++){
  const x=a.x+(b.x-a.x)*j/20,z=a.z+(b.z-a.z)*j/20;
  assert(city.space(x,z,s=>s.road.kind==="path")>.3,rack.name+" projects into traffic");
 }
}

const {net:coast,platforms}=pohangStreets();
const half=pitWidth/2,radius=Math.SQRT2*half;
assert.equal(promenadeTrees.length,30);
let closest=Infinity;
for(const {x,z,lampX} of promenadeTrees){
 const space=coast.space(x,z);
 closest=Math.min(closest,space);
 assert(space>radius+.2,`Tree grate protrudes into the road at ${z}`);
 assert(promenadeObstacle({x,z})&&coastObstacle({x,z},2.1),"tree trunk blocks walkers");
 if(lampX!=null){
  assert(coast.space(lampX,z)>.4&&promenadeObstacle({x:lampX,z}),"lamp stays behind kerb");
  assert(Math.abs(lampX-beachSection(z).red)>1.46+.23,"lamp outside cycle lane");
 }
 for(const dz of [-half,0,half]){
  const {red,end}=beachSection(z+dz);
  assert(Math.abs(x-red)>1.46+half&&x+half<end,"grate outside cycle lane and seawall");
 }
 for(const p of platforms){
  const u=(x-p.x)*p.tx+(z-p.z)*p.tz,v=(x-p.x)*p.nx+(z-p.z)*p.nz;
  assert(Math.hypot(Math.max(0,p.back-u,u-p.front),Math.max(0,p.from-v,v-p.to))>radius,p.stop.name);
 }
}
assert(!promenadeObstacle({x:343.7,z:-782}));
for(const {x,z} of [pier[0],{x:promenade(dock.z),z:dock.z}])assert(coast.space(x,z)>2.2,"pier approach clear");
console.log(`Clearance passed for ${trees.length} Gyeongju trees including ${stationTrees.length} raised beds, ${gyeongjuBikeDocks.length} racks and ${promenadeTrees.length} Pohang tree grates. Closest promenade trunk is ${closest.toFixed(2)} m from traffic.`);
