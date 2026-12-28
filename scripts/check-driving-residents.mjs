import assert from "node:assert/strict";
import {gyeongjuStreets} from "../public/gyeongju-streets.js";
import {pohangStreets} from "../public/pohang-streets.js";
import {cornerWalks,hairpins} from "../public/street-kit.js";
for(const {net} of [gyeongjuStreets(),pohangStreets()]){
  for(const chain of net.chains){
    const fill=cornerWalks(chain,2.5);
    if(hairpins(chain).length)assert(fill.length,"missing corner pavement");
    for(const [a,b,c,d] of fill){
      for(const point of [a,b,c,d])assert(point.every(Number.isFinite));
      assert(Math.abs(Math.hypot(b[0]-a[0],b[1]-a[1])-2.62)<1e-5);
    }
  }
}
import {createTraffic} from '../public/daegu-traffic.js';
import {residentStreets} from '../public/daegu-resident-streets.js';
import {createResidentLife} from '../public/resident-life.js';
import {carRentals} from '../public/daegu-car.js';
const people=createResidentLife(residentStreets,'demo','daegu'),t=createTraffic(), visits=new Map(), ids=new Set(),cars=new Set(),back=new Set();
let i=0;
for(const p of carRentals.slice(0,4)){let now=1795724489000+i++*100000;for(let k=0;k<370;k++){
const veh=t(now+k*100,p,.1,[],people);assert.equal(new Set(veh.map(v=>v.motorist.id)).size,veh.length);
for(const v of veh){
if(v.walk){assert.equal(v.speed,0);assert(v.walk.progress>=0&&v.walk.progress<=1);}
assert.equal(people.motorist(v.motorist.serial)?.drivingCar,v.id);
assert(v.motorist.id.startsWith('resident-daegu-'));
ids.add(v.motorist.id);cars.add(v.id);
if(v.walk&&!visits.has(v.id))visits.set(v.id,[p.place,k,v.x,v.z,v.motorist.id]);
if(visits.has(v.id)&&!v.walk&&v.speed>1)back.add(v.id);
}}}

assert(visits.size>0&&back.size>0);
console.log("Walkway corners and driving residents",ids.size,visits.size,back.size);