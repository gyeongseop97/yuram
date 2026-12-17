import assert from "node:assert/strict";
import {fishingDock,newFishingLine} from "../public/sea-fishing.js";

// Replay one short cast with the same fish and surge timing on every run.
const start=1700000000000;
function cast(effects){
  let seed=23,now=start;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const line=newFishingLine(fishingDock,start,198,random);
  function until(phase){
    while(line.pose.phase!==phase&&now<start+15000){
      now+=20;
      line.tick(now,0,effects);
    }
    assert.equal(line.pose.phase,phase);
    return now;
  }
  line.press(now);
  line.release(now+=20);
  const wait=until("wait"),bite=until("bite");
  line.press(now);
  const fight=until("caught")-bite;
  return {wait,bite,fight,fish:line.fish};
}

const buff=(name,until=Infinity)=>({factor:(stat,t)=>stat===name&&t<until?1.25:1});
const normal=cast();
for(const stat of ["bite","reel"]){
  const boosted=cast(buff(stat));
  assert.deepEqual(cast(buff(stat,start)),normal);
  assert.deepEqual(boosted.fish,normal.fish);
  assert.equal(boosted.wait,normal.wait);
  const [target,other]=stat==="bite"?["bite","fight"]:["fight","bite"];
  assert.equal(boosted[other],normal[other]);
  // Expiring partway through a phase must not grant the full benefit.
  const expires=(stat==="bite"?normal.wait:normal.bite)+500;
  const partial=cast(buff(stat,expires));
  assert(boosted[target]<partial[target]&&partial[target]<normal[target],stat);
}
console.log("Food effects on fish approach, reeling and mid-cast expiry passed.");
