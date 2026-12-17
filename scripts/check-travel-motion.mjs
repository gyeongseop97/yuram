import assert from "node:assert/strict";
import {cycleInput,bicyclePose} from "../public/bike-controls.js";
import {ankleHeight,lateralBeat,supportHeight} from "../public/foot-motion.js";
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

// A diagonal and a right-angle turn should trace the same curve whether
// rendered at full rate, on a slow phone, or during an occasional long frame.
for(const scooter of [false,true]){
  function ride(times){
    let heading=350,x=0,y=0;
    const state={power:1,turn:0};
    for(const [goal,stick] of [[35,1],[125,1],[80,.58],[260,.8]]){
      for(const dt of times){
        const v=cycleInput(state,heading,Math.sin(goal*rad)*stick,-Math.cos(goal*rad)*stick,dt,scooter);
        assert(Math.hypot(v.x,v.y)<=1+1e-8);
        assert(Math.abs(diff(v.heading,heading))*rad<=(scooter?7.2:6.6)*dt+1e-8);
        x+=v.x*dt;y+=v.y*dt;heading=v.heading;
      }
    }
    return {x,y,heading};
  }
  const ref=ride(Array(120).fill(1/120));
  for(const times of [Array(30).fill(1/30),Array(60).fill(1/60),Array(10).fill([.016,.051,.033]).flat()]){
    const moved=ride(times);
    assert(Math.hypot(moved.x-ref.x,moved.y-ref.y)<.003);
    assert(Math.abs(diff(moved.heading,ref.heading))<.1);
  }
  const state={power:1};
  const v=cycleInput(state,0,1,-1,1/60,scooter);
  const bearing=Math.atan2(v.x,-v.y)/rad;
  assert(bearing>0&&bearing<v.heading&&v.heading<1.5);
  assert.equal(cycleInput(state,v.heading,0,0,1/60,scooter),null);
  assert.equal(state.turn,0);
  const u={power:1,turn:0};
  let heading=0;
  for(let i=0;i<9;i++){
    const n=cycleInput(u,heading,i%2?.01:-.01,1,1/60,scooter);
    assert(diff(n.heading,heading)>0);heading=n.heading;
  }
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
// The resting knee should stay soft without sinking into a crouch.
for(const [halfWidth,stance] of [[.089,.122],[.104,.103]]){
  const hip={x:-halfWidth,y:-.014};
  const height=(phase,sway=1)=>supportHeight(.361+.343,hip,stance,phase,sway);
  const rest=height(0,0);
  const extension=Math.hypot(rest+hip.y-ankleHeight(0),stance-halfWidth);
  const bend=Math.acos((extension**2-.361**2-.343**2)/(2*.361*.343))/rad;
  assert(bend>1&&bend<3);
  assert(rest-height(.25)<.002&&height(.25)>height(0));
  for(let i=0;i<=120;i++){
    const phase=i/120;
    assert.equal(height(phase,0),rest);
    assert(Math.abs(height(phase)-height(phase+.5))<1e-10);
    assert(Math.abs(height(phase)-height(phase+1/120))<.0012);
  }
}
// Walking should leave a small, symmetric weight shift and fade into
// the original running gait without affecting stride or foot placement.
for(let i=0;i<=120;i++){
  const phase=i/120;
  const walk=lateralBeat(phase,1,0),run=lateralBeat(phase,1,1);
  assert(Math.abs(walk+lateralBeat(phase+.5,1,0))<1e-10);
  assert(Math.abs(walk)<=.35);
  assert(Math.abs(lateralBeat(phase,0,0))<1e-10);
  assert(Math.abs(run-Math.sin(2*Math.PI*phase))<1e-10);
  assert(Math.abs(lateralBeat(phase,1,.5)-(walk+run)/2)<1e-10);
}
assert(lateralBeat(.25,1,0)>.25);
console.log("Travel motion checks passed");
