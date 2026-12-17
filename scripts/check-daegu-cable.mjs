import assert from "node:assert/strict";
import {createDaeguTravel} from "../public/daegu-travel.js";
import {receivePeople,smoothPeople} from "../public/people.js";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";
import {daeguWalkable} from "../public/daegu-layout.js";
import {lineOpen,route} from "../public/daegu-path.js";
import {surfaceAt} from "../public/daegu-art-grid.js";
import {lookout,offset,ridge,local} from "../public/daegu-apsan.js";
import {cableBase,cableTop} from "../public/daegu-sites.js";
import {cableClock,cableDoor,cableEntrance,cableExit,cableBounds,cableLabels,
  cablePeriod,cableDwell,cableSeats} from "../public/daegu-cable.js";

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} ≠ ${b}`);
for(const label of cableLabels)assert.ok(daeguWalkable(label),label.name);
assert.ok(cableSeats.length>=2);
for(const seat of cableSeats){
  assert.ok(seat.y>0&&seat.y<.6&&Math.abs(seat.v)>cableBounds.v[1]);
  assert.ok(cableSeats.every(q=>seat===q||Math.hypot(seat.u-q.u,seat.v-q.v)>.73));
}
for(const q of [cableBase,cableTop]){
  for(const t of [2300,cablePeriod+2300]){
    const car=cableEntrance(q,t),p=cableExit(car),door=cableDoor(car);
    assert.equal(car.at,q===cableBase?"apsan":"summit");
    assert.equal(car.open,true);near(car.doors,1);
    assert.equal(cableEntrance(p,t).open,true);
    assert.equal(cableEntrance(offset(q,0,3),t),null);
    near(p.h,car.h);
    const a=local(q,car.x,car.z);
    near(a.v,0);
    assert.ok(a.u*door.u<0&&Math.abs(door.u)<cableBounds.u[1]);
    assert.ok(lineOpen(p,q));
    if(q===cableTop)for(const [from,to] of [[p,lookout],[lookout,p]]){
      const path=route(daeguPoint(from),daeguPoint(to)).map(localDaegu);
      assert.ok(path.length);
      assert.ok(path.every((b,i)=>lineOpen(i?path[i-1]:from,b)));
      near(path.at(-1).x,to.x);near(path.at(-1).z,to.z);
    }
  }
  for(const t of [0,cableDwell-650,cableDwell,cablePeriod-10]){
    assert.equal(cableEntrance(q,t).open,false);
  }
  assert.equal(cableEntrance(q,cableDwell).line,cableEntrance(q,cablePeriod+2300).line);
}
assert.ok(ridge.every((b,i)=>!i||lineOpen(ridge[i-1],b)));
for(let time=0;time<=2*cablePeriod;time+=40){
  const cars=[0,1].map(line=>cableClock(line,time));
  near(cars[0].t+cars[1].t,1);
  for(const p of cars){
    const prev=cableClock(p.line,time-40);
    assert.ok(Math.hypot(p.x-prev.x,p.z-prev.z,p.h-prev.h)<.9);
    if(p.at===null){assert.equal(p.open,false);near(p.doors,0);}
    for(const u of [-1.84,1.84])for(const v of [-2.4,2.4]){
      const q=offset(p,u,v);
      assert.ok(p.h>=surfaceAt(q.x,q.z),`car below terrain at ${p.t}`);
    }
  }
}
console.log("Apsan round trip, both portals, seats, terrain clearance and summit trail OK");

// Two independent clients, including one joining mid-dwell. No travel command
// is sent while waiting, moving a chair or watching an entire cycle pass.
let clock=2000;
function passenger(id){
  const me={id,...daeguPoint(cableBase),heading:252},people=new Map(),buttons=new Map();
  let pan=252;
  globalThis.document={createElement(){return {dataset:{}}},getElementById:()=>({append(b){buttons.set(b.id,b)}})};
  const travel=createDaeguTravel({me,people,gameTime:()=>clock,viewYaw:()=>pan,
    movePlayerTo:p=>Object.assign(me,p),look:h=>pan=h,resetInput(){},focusGame(){},toast(){},wakeSync(){},session:()=>true});
  const tick=(key,ms=0)=>{
    if(key)pan=me.daeguRide.yaw;
    travel.tick(clock,ms/1000,new Set(key?[key]:[]),[0,0]);travel.update(true);
  };
  const press=key=>{
    const b=buttons.get("daegu-"+key);assert.equal(b.hidden,false);b.onclick();tick();
  };
  const read=other=>{
    receivePeople(people,[{id:other.me.id,avatar:structuredClone(other.me),view:{pan:0,tilt:0,zoom:0},updated:clock}],id,clock);
    smoothPeople(people,.016,clock,120,null,travel.sample);
  };
  tick();
  return {me,travel,tick,press,read,people,buttons};
}
const a=passenger("A"),b=passenger("B");
a.press("ride");clock+=4000;b.tick();
assert.equal(b.me.daeguRide,undefined);
b.press("ride");assert.equal(a.me.daeguRide.unit,b.me.daeguRide.unit);
for(let i=0;i<5;i++){clock+=100;a.tick("w",100);b.tick("w",100);}
a.press("seat");b.press("seat");
a.read(b);b.read(a);a.tick();b.tick();
assert.ok(a.me.daeguRide.chair!=null&&b.me.daeguRide.chair==null);
for(let i=0;i<4;i++){clock+=100;b.tick("a",100);}
b.press("seat");assert.notEqual(a.me.daeguRide.chair,b.me.daeguRide.chair);
a.read(b);
clock=36000;a.tick();b.tick();
smoothPeople(a.people,.016,clock,240,null,a.travel.sample);
const peer=a.people.get("B").position;
near(peer.x,b.me.x);near(peer.y,b.me.y);near(peer.daeguRide.h,b.me.daeguRide.h);
assert.equal(b.buttons.get("daegu-ride").hidden,true);
clock=cablePeriod+2700;b.tick();b.press("seat");
for(let i=0;i<5;i++){clock+=100;b.tick("s",100);}
b.press("ride");assert.ok(!b.me.daeguRide);assert.ok(Math.hypot(b.me.x-50000-cableTop.x,b.me.y-40000-cableTop.z)<1);
a.tick();assert.equal(a.me.daeguRide.chair,5);
clock=2*cablePeriod+1800;a.tick();near(a.me.daeguRide.h,cableClock(0,clock).h);
assert.equal(a.me.daeguRide.kind,"cable");
console.log("Two cable passengers, late boarding, shared seating and manual summit exit passed.");
