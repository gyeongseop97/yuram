import assert from "node:assert/strict";
import {cycleInput,bicyclePose} from "../public/bike-controls.js";
import {ankleHeight} from "../public/foot-motion.js";
import {pavingContact} from "../public/paving-contact.js";

const rad=Math.PI/180;
const diff=(a,b)=>(a-b+540)%360-180;
for(const hz of [30,60,120]){
  for(const [start,goal] of [[0,90],[90,0],[359,1],[1,359],[0,180],[177,357]]){
    let heading=start,min=1;
    const state={power:1};
    for(let i=0;i<hz*2;i++){
      const result=cycleInput(state,heading,Math.sin(goal*rad),-Math.cos(goal*rad),1/hz);
      assert(Math.abs(diff(result.heading,heading))*rad<=6.6/hz+1e-9);
      assert(Math.abs(diff(goal,result.heading))<=Math.abs(diff(goal,heading))+1e-7);
      assert(Math.hypot(result.x,result.y)<=1.000001);
      min=Math.min(min,state.power);
      heading=result.heading;
    }
    assert(Math.abs(diff(goal,heading))<.01);
    if(Math.abs(diff(goal,start))===180)assert(min<.35);
    assert.equal(cycleInput(state,heading,0,0,1/hz),null);
    assert.equal(state.power,0);
  }
  const rider={};
  for(let i=0;i<hz;i++)bicyclePose(rider,4/hz,1/hz,9,true);
  assert(rider.handle>0&&rider.handle<=.42&&rider.bankAngle<0&&rider.bankAngle>=-.27);
  for(let i=0;i<hz;i++)bicyclePose(rider,0,1/hz,0,false);
  assert(Math.abs(rider.handle)+Math.abs(rider.bankAngle)<.001);
}

class Point {
  fromArray(a){ [this.x,this.y,this.z]=a;return this; }
}
const surface=pavingContact({Vector3:Point});
const quad=(x,y,tilt=0)=>surface.face([[x,y,-3],[x+4,y+tilt,-3],[x+4,y+tilt,3],[x,y,3]],[0,1,2,0,2,3]);
quad(-2,.023,.02);
quad(-2,1.03);
quad(-2,.85);
assert(Math.abs(surface.height(0,0,0)-.033)<1e-6);
assert(Math.abs(surface.height(-1,-1,0)-.028)<1e-6);
assert.equal(surface.height(0,0,1),1.03);
assert.equal(surface.height(2.001,0,0),0);
assert.equal(surface.height(0,0,.06),.06);
assert.equal(surface.height(-300,90,-1),-1);
for(let i=-65;i<=65;i++){
  const a=i/100;
  for(const [x,y] of [[-.126,.127],[.212,.127],[-.158,.119],[.244,.119]]){
    assert(ankleHeight(a)-y*.785*Math.cos(a)-x*.763*Math.sin(a)>.0019);
  }
}
console.log("Travel motion checks passed");
