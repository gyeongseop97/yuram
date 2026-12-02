import {boardingStep,boardingHeight,canBoard,rideDefinitions} from "../public/park-boarding.js";
import {beachEntryBlocked,beachRentalPoint} from "../public/california-beach-layout.js";
import {slideArrivalTime,slidePhase,slideProgress,slideSpeed,slideSplashTime} from "../public/beach-slide-motion.js";
import assert from "node:assert/strict";
import { beachEntrance, beachPoolGates, beachRides, inCaliforniaBeach } from "../public/california-beach-layout.js";
import { beachRiver, beachRiverLength, beachWaterAt, riverOffset } from "../public/california-beach-water.js";
import { inSwimmingDepth, playerWater } from "../public/california-beach-play.js";
import { parkRoute, parkSolid } from "../public/gyeongju-world-layout.js";
import { gyeongjuPoint,localGyeongju } from "../public/region-coordinates.js";

for (const site of [...beachPoolGates, ...beachRides]) {
  assert(inCaliforniaBeach(site.gate));
  assert.equal(beachWaterAt(site.gate), null, site.name);
  assert(parkRoute(beachEntrance, site.gate).length, site.name);
}
for (const [kind, x, z] of [["wave", 6331, 272], ["river", 6299, 239], ["kids", 6369, 266]]) {
  const point = {x, z};
  const w = beachWaterAt(point, 2500);
  assert.equal(w.kind, kind);
  assert.equal(inSwimmingDepth(w), kind === "wave");
  assert.deepEqual(w, beachWaterAt(point, 130500));
  assert.deepEqual(w, playerWater(gyeongjuPoint(point), 2500));
  assert.equal(playerWater({...gyeongjuPoint(point), seat: 0}, 2500), null);
  assert.equal(parkSolid(point, .4), false);
}
assert(!inSwimmingDepth(beachWaterAt({x:6331, z:250}, 0)));
for (const bend of beachRiver) {
  const bank = riverOffset(bend, bend.half + 1.25);
  assert.equal(beachWaterAt(bank, 600), null, "river exit is dry");
  assert(!parkSolid(bank, .4), "river exit is clear");
}
const gear={rentedSuit:true,suit:"tide",vest:true};
assert(!beachEntryBlocked(beachRentalPoint,null));
for(const def of rideDefinitions.values()){
  const path=def.approach;
  let actor={...path[0],beachGear:gear};
  if(path.length===1){assert(canBoard(def,actor));continue;}
  assert(!canBoard(def,actor));assert(!canBoard(def,{...def.point,beachGear:gear}));
  if(def.id.startsWith("beach-")){
    for(const partial of [null,{suit:"tide",vest:true},{rentedSuit:true,suit:"tide"},{vest:true}])assert(beachEntryBlocked(def.point,partial));
    assert(!beachEntryBlocked(def.point,gear));
  }
  for(const route of [path,[...path].reverse()]){
    for(let i=1;i<route.length;i++){
      const a=route[i-1],b=route[i],steps=Math.ceil(Math.hypot(a.x-b.x,a.y-b.y)/.12);
      for(let j=1;j<=steps;j++){
        const u=j/steps,next={x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u};
        actor={...actor,...next,parkStair:boardingStep(actor,next)};
        assert(Math.abs(boardingHeight(actor)-(a.height+(b.height-a.height)*u))<.04,def.id+" staircase "+i);
      }
    }
    assert.equal(canBoard(def,actor),route===path);
  }
}
for(const ride of beachRides){
  const exit=localGyeongju(ride.exit);
  assert(inCaliforniaBeach(exit)&&!parkSolid(exit,.4)&&!beachWaterAt(exit,0),ride.name+" dry exit");
  assert(parkRoute(exit,ride.gate).length,ride.name+" can walk back to queue");
  for(let seat=0;seat<ride.capacity;seat++){
    const splash=slideSplashTime(ride.id,seat),arrive=slideArrivalTime(ride.id,seat);
    assert(splash<arrive&&arrive+2<=ride.duration,ride.name+" full runout before unloading");
    const progress=t=>slideProgress(ride.id,t,seat);
    let previous=progress(0),peak=0;
    for(let tick=1;tick<=ride.duration*60;tick++){
      const t=tick/60,current=progress(t);
      assert(current>=previous-1e-8&&current<=1,ride.name+" forward progress");
      peak=Math.max(peak,slideSpeed(ride.id,t,seat));previous=current;
    }
    assert(peak>8,ride.name+" descent");
    assert.equal(slidePhase(ride.id,splash,seat),"착수");
    assert.equal(slidePhase(ride.id,ride.duration,seat),"하차장");
    assert.equal(slideSpeed(ride.id,ride.duration,seat),0);
    assert.equal(slideSpeed(ride.id,0,seat),0);
  }
}
assert(slideProgress("beach-twist",2.5,0)>slideProgress("beach-twist",0,0));
assert.equal(slideProgress("beach-twist",2.5,1),slideProgress("beach-twist",0,1));
let x = 6299, z = 239, distance = 0;
for (let i = 0; i < 6000; i++) {
  const w = beachWaterAt({x, z}, i * 100);
  assert.equal(w?.kind, "river", "current keeps an idle tube afloat");
  x += w.vx * .1;
  z += w.vz * .1;
  distance += Math.hypot(w.vx, w.vz) * .1;
}
assert(distance > beachRiverLength * 3);
console.log("Verified pool thresholds, clock synchronization, dry river exits, connected entrances and 600 seconds of tube drift.");
