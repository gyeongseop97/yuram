import assert from "node:assert/strict";
import {integrateStride,absorbLanding,advanceGait} from "../public/foot-motion.js";
import {worldJumpFeet} from "../public/activities.js";

function run(hz){
  const body={vx:0,vy:0};
  let x=0,y=0;
  const advance=(sx,sy,air)=>{
    for(let i=0;i<hz/2;i++){
      integrateStride(body,sx,sy,1/hz,air);
      x+=body.x;y+=body.y;
    }
  };
  advance(6.675,0,false);
  const takeoff=x;
  advance(0,0,true);
  assert(x>takeoff+2.6&&x<takeoff+3.34);
  advance(0,6.675,true);
  assert(body.vx>0&&body.vy>5);
  return [x,y];
}
const reference=run(120);
for(const hz of [30,60,90]){
  const result=run(hz);
  assert(Math.hypot(result[0]-reference[0],result[1]-reference[1])<.001);
}
function land(drop,hz){
  const avatar={jump:1000,jumpOriginY:drop},body={};
  let peak=0,impacts=0;
  for(let i=0;i<hz*3;i++){
    const feet=Math.max(0,worldJumpFeet(avatar,1000+i*1000/hz));
    body.impact=0;
    const dip=absorbLanding(body,feet,feet,1/hz,true);
    if(body.impact)impacts++;
    assert(dip>=0&&dip<.18);
    peak=Math.max(peak,dip);
  }
  assert.equal(impacts,1);
  assert(body.compression<.00001);
  return peak;
}
for(const hz of [30,60,120]){
  const gentle=land(0,hz);
  assert(gentle>.09&&land(3,hz)>gentle);
}
function cadence(hz){
  const actor={phase:0,stride:0};
  for(const [speed,sprint] of [[2.58,0],[6.675,1],[0,0]]){
    for(let tick=0;tick<hz;tick++)advanceGait(actor,1/hz,speed,sprint,speed>0,false);
    assert(actor.phase>=0&&actor.phase<1);
    if(speed>0)assert(actor.stride>.99);
  }
  assert(actor.stride<.0001&&actor.cadence<.0001);
  return actor.phase;
}
for(const rate of [30,60,120])assert(Math.abs(cadence(rate)-cadence(60))<1e-8);
console.log("Stride integration, cadence, mid-air steering and landing response passed at 30–120 Hz.");
