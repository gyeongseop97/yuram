import assert from "node:assert/strict";
import {fishingSpot,fishingDock,newFishingLine,validFishingPose} from "../public/sea-fishing.js";
import {inWater} from "../public/pohang-layout.js";

function session(){
  let now=1700000000000;
  const line=newFishingLine(fishingDock,now,()=>.76);
  const avatar={...fishingSpot,coast:{mode:"walk"},fishing:line.pose};
  const step=(ms=20,steer=0)=>{
    now+=ms;line.tick(now,steer);assert(validFishingPose(avatar));
    if(["wait","bite","fight"].includes(line.pose.phase))assert(inWater(line.pose));
  };
  function until(phase){
    for(let i=0;i<3500&&line.pose.phase!==phase;i++)step();
    assert.equal(line.pose.phase,phase);
  }
  function cast(charge){
    line.press(now);step(charge);line.release(now);
    assert.equal(line.pose.phase,"cast");const distance=Math.hypot(line.pose.x-fishingDock.x,line.pose.z-fishingDock.z);
    until("wait");return distance;
  }
  return {line,step,until,cast,press:()=>line.press(now),release:()=>line.release(now),cancel:()=>line.release(now,true)};
}
const short=session(),long=session();short.line.aim(-100);long.line.aim(100);
assert(long.cast(1100)>short.cast(50)+10);const start=short.line.pose.x;
short.press();for(let i=0;i<25;i++)short.step();short.release();assert.notEqual(short.line.pose.x,start);
long.until("bite");long.until("miss");assert.equal(long.line.outcome,"missed");long.until("ready");
const cancelled=session();cancelled.press();cancelled.cancel();assert.equal(cancelled.line.pose.phase,"ready");
const strain=session();strain.cast(1000);strain.until("bite");strain.press();strain.until("miss");assert.equal(strain.line.outcome,"snapped");
const slack=session();slack.cast(900);slack.until("bite");slack.press();slack.release();slack.until("miss");assert.equal(slack.line.outcome,"escaped");
const pilot=session();pilot.cast(960);pilot.until("bite");pilot.press();let releases=0,paused=false;
for(let i=0;i<3500&&pilot.line.pose.phase==="fight";i++){
  if(!paused&&pilot.line.pose.tension>.72){pilot.release();paused=true;releases++;}
  if(paused&&pilot.line.pose.tension<.33){pilot.press();paused=false;}
  pilot.step(20,pilot.line.pose.surge?-1:0);
}
assert.equal(pilot.line.pose.phase,"caught");assert(releases>0);assert(pilot.line.fish.size>0);pilot.until("ready");pilot.cast(350);
assert(!validFishingPose({...fishingSpot,coast:{mode:"walk"},fishing:{...pilot.line.pose,x:Infinity}}));
assert(!validFishingPose({...fishingSpot,x:0,coast:{mode:"walk"},fishing:pilot.line.pose}));
console.log("Cast direction and distance, active lure, bites, handling tension, slack, catch and recast passed.");
