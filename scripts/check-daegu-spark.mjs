import assert from "node:assert/strict";
import {spark,wheel,groundY,roofPoint,roofLocal,sparkDoor,gondola,windowAt,loadingSlot,wheelSeat,roofOpen,createSparkVisit}
  from "../public/daegu-spark.js";
import {places} from "../public/daegu-sites.js";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";
import {daeguWalkable} from "../public/daegu-layout.js";
import {venueFloor} from "../public/daegu-venue.js";
import {route} from "../public/daegu-path.js";

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+" ≠ "+b);
const deck=groundY+spark.height;
const starts=["park","square","dongseong","club","station","jungang","banwoldang","gyodong"];
assert.ok(daeguWalkable(localDaegu(sparkDoor)));
assert.equal(venueFloor(localDaegu(sparkDoor)),-1);
for(const key of starts){
  let a=daeguPoint(places[key]);
  const path=route(a,sparkDoor);
  assert.ok(path.length,key+" has no route");
  for(const b of path){
    const n=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/.18);
    for(let i=1;i<=n;i++){
      const p=localDaegu({x:a.x+(b.x-a.x)*i/n,y:a.y+(b.y-a.y)*i/n});
      assert.ok(daeguWalkable(p),key+" route crosses obstacle");
    }
    a=b;
  }
  close(a.x,sparkDoor.x);close(a.y,sparkDoor.y);
}

for(const [x,z] of [[-25,11.65],[4,-.25],[4,1.57],[31,5],[-42,-15],[42,15]]){
  const p=roofLocal(roofPoint(x,z));
  close(p.x,x);close(p.z,z);assert.ok(roofOpen(p.x,p.z));
}
for(const [x,z] of [[-25,8],[4,-3],[13.6,.5],[.2,-.4],[16,14.1],[29.7,4.62],[42.6,0],[0,-16]])
  assert.ok(!roofOpen(x,z));
close(wheelSeat({},0).h,deck+.04);

// Test all doors and the minute rollover, including a large room clock.
const period=wheel.period,pitch=period/wheel.count,epoch=period*Math.ceil(1.8e12/period);
assert.equal(pitch,6000);
for(let slot=0;slot<wheel.count;slot++){
  const t=epoch-slot*pitch;
  const bottom=gondola(t,slot),top=gondola(t+period/2,slot);
  close(bottom.x,wheel.x);close(bottom.y,.12);close(top.y,.12+2*wheel.radius);
  assert.equal(loadingSlot(t).slot,slot);
  for(const offset of [-2501,-2500,-2499,0,2499,2500,2501]){
    const expected=Math.abs(offset)<=2500;
    assert.equal(windowAt(t+offset,slot).open,expected);
    assert.equal(loadingSlot(t+offset).open,expected);
  }
  assert.equal(windowAt(t-2500,slot).left,5);
  assert.equal(windowAt(t-3500,slot).wait,1);
  const next=loadingSlot(t+pitch);
  assert.equal(next.slot,(slot+wheel.count-1)%wheel.count);
  const seats=new Set();
  for(let seat=0;seat<4;seat++){
    const p=wheelSeat({slot,seat},t),q=roofLocal(p);
    close(p.h,deck+bottom.y);close(Math.abs(q.z-bottom.z),.45);close(Math.abs(q.x-bottom.x),.67);
    seats.add(p.x+" "+p.y);
  }
  assert.equal(seats.size,4);
}

// Use real button handlers, the shared clock and a shared roster. The DOM
// surrogate is separate for each client so an old click can be replayed.
let now=epoch;
const roster=new Map(),north=roofPoint(0,0).heading;
function client(id){
  const me={...sparkDoor},button={hidden:true},notices=[];
  roster.set(id,{id,avatar:me});
  globalThis.document={getElementById(key){assert.equal(key,"daegu-spark");return button;}};
  let pan=north;
  const app=createSparkVisit({me,people:roster,session:()=>({id}),gameTime:()=>now,viewYaw:()=>pan,
    look:h=>{pan=h;},resetInput(){},focusGame(){},toast:text=>notices.push(text),wakeSync(){},runBlend:()=>1});
  function offer(free=true){
    app.update(free);
    return button.hidden?null:button.textContent;
  }
  function click(label){
    assert.equal(offer(),label);button.onclick();
  }
  function tick(keys=[],thumb=[0,0],dt=.05){
    return app.tick(now,dt,new Set(keys),thumb);
  }
  function walk(axis,target,touch=false){
    pan=north;
    for(let i=0;i<240;i++){
      const gap=target-roofLocal(me)[axis];
      if(Math.abs(gap)<1e-6){
        tick();assert.ok(!app.walking());return;
      }
      const x=axis==="x"?Math.sign(gap):0,z=axis==="z"?Math.sign(gap):0;
      const dt=Math.min(.07,Math.abs(gap)/5.72);
      now+=dt*1000;
      tick(touch?[]:[x?(x>0?"d":"a"):(z>0?"s":"w")],touch?[x,z]:[0,0],dt);
      const p=roofLocal(me);
      assert.ok(roofOpen(p.x,p.z)&&app.walking(),"blocked on route to "+axis+"="+target);
    }
    assert.fail("roof route timed out");
  }
  return {id,me,app,button,notices,offer,click,tick,walk};
}

const crew=Array.from({length:5},(_,i)=>client("visitor"+i));
const [lead,,,,fifth]=crew;
for(const c of crew){
  assert.equal(c.offer(false),null);
  c.me.bus={};assert.equal(c.offer(),null);delete c.me.bus;
  c.click("7층 옥상으로");
  assert.ok(c.app.active());close(c.me.daeguRide.h,deck+.04);
  assert.equal(c.offer(),"1층으로");
  if(c===lead){
    c.walk("x",31);c.walk("z",5,true);assert.equal(c.offer(),"기념사진 찍기");
    assert.match(c.app.title(),/포토존/);c.walk("z",11.65);
  }
  c.walk("x",4);c.walk("z",-.25,true);
  for(let i=0;i<15;i++)c.tick(["ArrowUp"]);
  assert.ok(!c.app.walking()&&roofLocal(c.me).z> -1.18,"wheel barriers");
  c.walk("z",-.25);
}
now=epoch+period;
assert.equal(lead.offer(),"관람차 타기");
now+=2501;lead.button.onclick();
assert.ok(lead.me.daeguRide.slot==null&&lead.offer()===null,"stale click after door closure");
now+=pitch-2501;
assert.equal(lead.offer(),"관람차 타기");
now+=pitch;lead.button.onclick();
assert.ok(lead.me.daeguRide.slot==null,"stale click cannot board a different cabin");
const boarding=now,slot=loadingSlot(now).slot;
for(const [i,c] of crew.slice(0,4).entries()){
  c.click("관람차 타기");
  assert.equal(c.me.daeguRide.seat,i);
  assert.equal(c.me.daeguRide.slot,slot);
  assert.equal(c.offer(),"내리기");
}
assert.equal(fifth.offer(),null);assert.match(fifth.app.title(),/만석/);
fifth.button.onclick();assert.ok(fifth.me.daeguRide.slot==null);
now+=pitch;
lead.button.onclick();assert.equal(lead.me.daeguRide.slot,slot,"no exit in midair");
fifth.click("관람차 타기");assert.notEqual(fifth.me.daeguRide.slot,slot);
now=boarding+period/2;
for(const c of crew.slice(0,4)){
  c.tick(["d","s"]);assert.equal(c.offer(),null);
  close(c.me.daeguRide.h,deck+.12+2*wheel.radius);
  const target=wheelSeat(c.me.daeguRide,now);
  close(target.x,c.me.x);close(target.y,c.me.y);
}
now=boarding+period;
lead.tick();assert.equal(fifth.offer(),null);
lead.click("내리기");
assert.ok(lead.app.active()&&lead.me.daeguRide.slot==null);
close(roofLocal(lead.me).z,1.57);
lead.walk("z",11.65,true);lead.walk("x",-25);
lead.click("1층으로");assert.ok(!lead.app.active());
close(lead.me.x,sparkDoor.x);close(lead.me.y,sparkDoor.y);
lead.click("7층 옥상으로");assert.ok(lead.app.active());
lead.walk("x",4,true);lead.walk("z",-.25);
now=boarding+2*period;
lead.click("관람차 타기");assert.equal(lead.me.daeguRide.seat,0);

// Late arrival of another peer's state. The later occupant moves to a
// vacant seat or, if all four were already taken, back to the deck.
roster.set("first",{id:"first",avatar:{daeguRide:{kind:"spark",slot,start:boarding,seat:0}}});
lead.tick();assert.ok(lead.me.daeguRide.slot==null);
assert.match(lead.notices.at(-1),/만석/);
roster.delete("first");lead.click("관람차 타기");
roster.delete(crew[3].id);
roster.set("early",{id:"early",avatar:{daeguRide:{kind:"spark",slot,start:boarding,seat:0}}});
lead.tick();assert.equal(lead.me.daeguRide.seat,3);
console.log("Spark Land:",starts.length,"walkable street approaches,",wheel.count,
  "gondolas, rooftop walk, timing, four seats, overflow, disembarkation and re-entry passed.");
