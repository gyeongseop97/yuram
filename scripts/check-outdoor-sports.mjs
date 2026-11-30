import assert from "node:assert/strict";
import {rink,onRink,createSportRide,advanceSkater,iceTrick,iceEvent,advanceHill,hillPoint,hillHeight,hillLength,gates,hillLane,laneHalfWidth,crossScale,onSledLane,sledTopSpeed} from "../public/outdoor-sports.js";
import {replyToWave} from "../public/resident-greeting.js";
import {gyeongjuWalkable} from "../public/gyeongju-layout.js";
import {localGyeongju} from "../public/region-coordinates.js";

const ice=createSportRide("skate"),p={...rink,sport:"skate"},zero={x:0,y:0};
let t=5000;
function skate(n,input){for(let i=0;i<n;i++){advanceSkater(ice,p,1/60,input,t);t+=1000/60;assert(onRink(p));}}
skate(115,{x:1,y:0});
const speed=ice.speed,where=p.x;skate(12,zero);
assert(p.x>where&&ice.speed<speed&&ice.speed>5);
skate(2,{x:-1,y:0});assert.equal(iceEvent(p,t).kind,"fall");
assert(!iceTrick(ice,p,"spin",t));skate(100,zero);
for(const kind of ["spin","hop"]){assert(iceTrick(ice,p,kind,t));assert.equal(iceEvent(p,t).kind,kind);skate(85,zero);}
Object.assign(p,{x:rink.x+rink.rx-1,y:rink.y});ice.vx=8;ice.vy=0;
skate(7,zero);assert.equal(iceEvent(p,t).kind,"fall");
const luge=createSportRide("luge"),cart={};
let done=false,collided=false,turns=0,lastDir=0,length=0;
for(let s=1;s<=hillLength;s++){
 const lane=hillLane("luge",s),dz=lane-hillLane("luge",s-1),dir=Math.sign(dz);
 if(dir&&lastDir&&dir!==lastDir)turns++;
 if(dir)lastDir=dir;
 length+=Math.hypot(1,dz);
 const outer=laneHalfWidth("luge")*crossScale("luge",s);
 assert(lane-outer> -31&&lane+outer<hillLane("sled",s)-laneHalfWidth("sled"));
}
assert(turns>=10&&length>hillLength*1.25&&laneHalfWidth("luge")<3);
for(let i=0;i<16000&&!done;i++){
 const before=luge.speed,contact=luge.contact;
 done=advanceHill(luge,cart,1/60,{x:i<160?0:i<850?1:0,y:0});
 if(!contact&&luge.contact&&luge.speed<before*.65)collided=true;
 assert(Number.isFinite(cart.heading)&&gyeongjuWalkable(localGyeongju(cart)));
}
assert(done&&collided&&luge.gate===gates.length);
const braking=createSportRide("luge");braking.speed=6;
advanceHill(braking,{},.1,{x:0,y:1});assert(braking.speed<6);
const sled=createSportRide("sled"),withInput=createSportRide("sled"),rider={},steering={};
let launchSpeed=0;
for(let i=0;i<5000;i++){
 const atEnd=advanceHill(sled,rider,1/60,zero);
 advanceHill(withInput,steering,1/60,{x:Math.sin(i),y:1});
 assert(onSledLane(rider)&&gyeongjuWalkable(localGyeongju(rider))&&rider.heading===270);
 assert.deepEqual(steering,rider);assert.equal(withInput.speed,sled.speed);
 if(i===119)launchSpeed=sled.speed;
 if(atEnd)break;
}
assert.equal(sled.s,hillLength);assert.equal(sled.gate,0);assert.equal(sled.peakSpeed,sledTopSpeed);
assert(launchSpeed>12&&sled.speed<3&&sled.elapsed<20);
console.log("Sled peak",sled.peakSpeed*3.6,"km/h; finish",sled.elapsed.toFixed(1),"s. Luge",length.toFixed(1),"m,",turns,"direction changes.");
const npc={},pose={x:300,y:225,heading:0,stepping:true},start=10000;
const player={x:301,y:225,gesture:{kind:"wave",at:start}};
replyToWave(npc,pose,[player],start);assert(!pose.gesture);
replyToWave(npc,pose,[player],start+600);assert.equal(pose.gesture.kind,"wave");assert(pose.greetingLook<0);
for(const peer of [{...player,x:320},{...player,gesture:{kind:"clap",at:start}}]){
 const target={x:300,y:225,heading:0};replyToWave({},target,[peer],start+600);assert(!target.gesture);
}
assert(gyeongjuWalkable(localGyeongju(hillPoint(0))));
console.log("Passed greeting, skating inertia, falls, two tricks, mountain access, downhill acceleration, collision slowdown, braking and both race finishes.");
