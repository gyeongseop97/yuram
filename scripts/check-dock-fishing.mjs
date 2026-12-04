import assert from "node:assert/strict";
import {fishingDock,newFishingLine,validFishingPose,nearFishingWater} from "../public/sea-fishing.js";
import {inWater,shore,station} from "../public/pohang-layout.js";
import {pavilionPoint,pavilionYaw} from "../public/pohang-pavilion-layout.js";
import {coastPoint} from "../public/region-coordinates.js";
import {BAG_SIZE,inventoryAction,validSavedHand,belongings} from "../public/walk-inventory.js";
const rod={kind:"fishingRod",remaining:1,started:0};

function session(foot=fishingDock,heading=198){
  let now=1700000000000;
  const line=newFishingLine(foot,now,heading,()=>.76);
  const avatar={...coastPoint(foot),secondItem:rod,coast:{mode:"walk"},fishing:line.pose};
  const step=(ms=20,steer=0)=>{
    now+=ms;line.tick(now,steer);assert(validFishingPose(avatar));
    if(["cast","wait","bite","fight"].includes(line.pose.phase)){
      assert(inWater(line.pose));assert(inWater({x:line.pose.fishX,z:line.pose.fishZ}));
    }
  };
  function until(phase){
    for(let i=0;i<3500&&line.pose.phase!==phase;i++)step();
    assert.equal(line.pose.phase,phase);
  }
  function cast(charge){
    line.press(now);step(charge);line.release(now);
    assert.equal(line.pose.phase,"cast");const distance=Math.hypot(line.pose.x-foot.x,line.pose.z-foot.z);
    until("wait");return distance;
  }
  return {line,avatar,step,until,cast,press:()=>line.press(now),release:()=>line.release(now),cancel:()=>line.release(now,true)};
}
const short=session(),long=session();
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
assert(!validFishingPose({...pilot.avatar,fishing:{...pilot.line.pose,x:Infinity}}));
assert(!validFishingPose({...pilot.avatar,x:0}));assert(!validFishingPose({...pilot.avatar,secondItem:null}));
assert(!validFishingPose({...pilot.avatar,coast:{mode:"swim"}}));
for(const z of [-580,-315,-70,70,240]){
  const p={x:shore(z)-2,z};
  assert(nearFishingWater(p));const drift=session(p,270);
  drift.press();drift.release();assert.equal(drift.line.outcome,"dry");
  assert.equal(drift.line.pose.phase,"ready");drift.line.aim(540);assert.equal(drift.line.pose.bearing,90);
  drift.cast(670);drift.until("bite");drift.press();drift.step(100);
}
const pier=session(pavilionPoint(13,0),90-pavilionYaw*180/Math.PI);
assert(nearFishingWater(pavilionPoint(13,0)));pier.cast(980);pier.until("bite");
const quay=session({x:558,z:-71},270);quay.cast(700);quay.until("bite");
assert(!nearFishingWater(station));
const inland=session(station,90);inland.press();inland.release();assert.equal(inland.line.outcome,"dry");
const coffee={kind:"coffee",remaining:2,started:0},owner={secondItem:coffee,bag:[]};
const equip=action=>inventoryAction(owner,{kind:"fishingRod",action},1700000000000);
assert(!equip("equipRod"));assert.deepEqual(owner.bag,[coffee]);assert.deepEqual(owner.secondItem,rod);
assert(!equip("equipRod"));assert.equal(owner.bag.length,1);assert(validSavedHand(owner.secondItem,"secondItem"));
assert(!validSavedHand(rod,"item"));assert.deepEqual(belongings({bag:[rod]}).bag,[]);
assert(equip("give"));assert(!equip("stowRod"));assert.equal(owner.secondItem,null);
owner.bag=Array(BAG_SIZE).fill(coffee);owner.secondItem=coffee;
assert(equip("equipRod"));assert.deepEqual(owner.secondItem,coffee);
owner.secondItem=null;assert(!equip("equipRod"));assert(!equip("stowRod"));assert.equal(owner.bag.length,BAG_SIZE);
console.log("Right-hand gear, five beach sites, both piers, offshore quay, landward retries, fight, catch and recast passed.");
