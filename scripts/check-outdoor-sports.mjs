import assert from "node:assert/strict";
import {rink,onRink,createSportRide,advanceSkater,iceTrick,iceEvent,advanceHill,hillPoint,hillHeight,hillLength,gates,hillLane,laneHalfWidth,crossScale,hillVelocityAllowance} from "../public/outdoor-sports.js";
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
function downhill(kind,input,hz=60){
 const ride=createSportRide(kind),p=hillPoint(0,hillLane(kind,0));let peak=0,maxSide=0;
 for(let i=0;i<hz*160;i++){
  const {x,y}=p,done=advanceHill(ride,p,1/hz,input(i/hz,ride));
  assert(hillVelocityAllowance(p,kind)>Math.max(Math.abs(p.x-x),Math.abs(p.y-y))*hz,"network motion on course");
  assert(gyeongjuWalkable(localGyeongju(p)));
  peak=Math.max(peak,ride.speed);maxSide=Math.max(maxSide,Math.abs(ride.lateral));
  if(done)return {...ride,peak,maxSide};
 }
 assert.fail(kind+" finish");
}
const direct=downhill("sled",()=>zero),light=downhill("sled",()=>({x:.4,y:0})),hard=downhill("sled",()=>({x:1,y:0}));
assert(direct.peak>25&&direct.speed<direct.peak*.13);
assert(direct.elapsed<light.elapsed&&light.elapsed<hard.elapsed&&direct.peak>light.peak&&light.peak>hard.peak);
assert.equal(direct.maxSide,0);assert(hard.maxSide>3&&hard.maxSide<laneHalfWidth("sled"));
assert.deepEqual(downhill("sled",()=>({x:0,y:1})),direct);
const left=createSportRide("sled"),right=createSportRide("sled");
for(let i=0;i<130;i++){
 const x=i<70?.6:-.6;
 advanceHill(left,{},1/60,{x,y:0});advanceHill(right,{},1/60,{x:-x,y:0});
 assert(Math.abs(left.lateral+right.lateral)<1e-9);assert.equal(left.speed,right.speed);
 if(i===69)assert(left.lateral<-.05);
}
assert(left.drift>0);
assert(downhill("luge",()=>zero).peak>11.8);
function lugeChange(s,steer,speed){
 const r=Object.assign(createSportRide("luge"),{s,steer,speed});
 advanceHill(r,{},.01,{x:steer,y:0});return r.speed-speed;
}
assert(lugeChange(3,0,18)>0&&lugeChange(30,1,18)<lugeChange(30,0,18)&&lugeChange(30,0,18)<0);
for(const hz of [30,120])assert(Math.abs(downhill("sled",()=>({x:.5,y:0}),hz).elapsed-downhill("sled",()=>({x:.5,y:0})).elapsed)<.12);
console.log("Sled straight / light / full steering (km/h):",...[direct,light,hard].map(r=>(3.6*r.peak).toFixed(1)));
const npc={},pose={x:300,y:225,heading:0,stepping:true},start=10000;
const player={x:301,y:225,gesture:{kind:"wave",at:start}};
replyToWave(npc,pose,[player],start);assert(!pose.gesture);
replyToWave(npc,pose,[player],start+600);assert.equal(pose.gesture.kind,"wave");assert(pose.greetingLook<0);
for(const peer of [{...player,x:320},{...player,gesture:{kind:"clap",at:start}}]){
 const target={x:300,y:225,heading:0};replyToWave({},target,[peer],start+600);assert(!target.gesture);
}
assert(gyeongjuWalkable(localGyeongju(hillPoint(0))));
console.log("Passed greeting, skating inertia, falls, two tricks, mountain access, downhill acceleration, collision slowdown, braking and both race finishes.");
