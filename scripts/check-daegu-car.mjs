import assert from "node:assert/strict";
import {createClient} from "@libsql/client";
import {initializeDatabase} from "../database/initialize.mjs";
import {adaptDatabase} from "../server/database.mjs";
import {getRoomWeather} from "../server/room-weather.mjs";
import {api} from "../room.mjs";
import {carRentals,maxCarSpeed,carSpec,carSpecs,cabinSeat} from "../public/daegu-car.js";
import {carFits,carExit,driveCar} from "../public/daegu-car-motion.js";
import {createCarClient} from "../public/daegu-car-client.js";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";
import {registerDaegu} from "../public/daegu-region.js";
import {daeguWalkable,places} from "../public/daegu-layout.js";
import {route} from "../public/daegu-path.js";
import {contextKeyPages} from "../public/context-action-keys.js";

registerDaegu();
const noop=()=>{};
function driver(lot,model="suv",people=new Map()){
  const me={...lot.access,heading:lot.heading},buttons={};
  const old=globalThis.document;
  globalThis.document={createElement:()=>({dataset:{}}),getElementById:()=>({append:b=>{buttons[b.id]=b;}})};
  let now=Date.now(),pan=0;
  const ctrl=createCarClient({me,people,selectModel:done=>done(model),available:()=>!me.bus&&!me.bike&&!me.daeguRide,toast:noop,gameTime:()=>now,session:()=>true,
    resetInput:noop,focusGame:noop,look:h=>{pan=h;},turnView:deg=>{pan+=deg;},wakeSync:noop,cancelTravel:noop});
  if(old)globalThis.document=old;else delete globalThis.document;
  const step=(n,keys=[],thumb=[0,0])=>{
    for(let i=0;i<n;i++){
      ctrl.tick(now+=16,1/60,new Set(keys),thumb);
      assert.ok(carFits({...localDaegu(me),heading:me.heading,model}));
      assert.ok(Math.abs((pan-me.heading+540)%360-180)<1e-6);
    }
  };
  function press(suffix=""){
    ctrl.update(true);
    const b=buttons["daegu-car"+suffix];
    assert.ok(!b.hidden,lot.id+suffix+" available");b.onclick();
  }
  const enter=()=>{
    ctrl.update(true);
    const hands=[{id:"use-item"},{id:"use-second-item"}];
    const page=contextKeyPages([...hands,...Object.values(buttons)])[0];
    assert.equal(page.F.id,"daegu-car");assert.equal(page.Q,hands[0]);assert.equal(page.E,hands[1]);
    press();assert.ok(me.parkedCar&&!ctrl.driving());
    press();assert.ok(!me.parkedCar&&ctrl.driving());
  };
  return {me,ctrl,buttons,step,press,enter};
}
assert.equal(new Set(carRentals.map(d=>d.id)).size,carRentals.length);
for(const l of carRentals){
  assert.ok(carFits(l)&&daeguWalkable(carExit(l))&&daeguWalkable(localDaegu(l.access)),l.name);
  assert.ok(route(daeguPoint(places[l.place]),l.access).length,l.id+" walk route");
  const {me,enter,ctrl,press,step,buttons}=driver(l);
  me.bike={};ctrl.update(true);assert.ok(buttons["daegu-car"].hidden);delete me.bike;
  enter();step(94,["w"]);
  assert.ok(Math.hypot(me.x-l.x-50000,me.y-l.z-40000)>8,l.id+" departure");
  press("-brake");step(62);assert.equal(Math.hypot(me.vx,me.vy),0);
  press();assert.ok(me.parkedCar&&!ctrl.driving()&&daeguWalkable(localDaegu(me)));
  press();step(30,[],[.5,-.75]);assert.ok(me.daeguRide.steer>.12&&Math.hypot(me.vx,me.vy)>1);
  ctrl.setBrake(true);step(20);ctrl.setBrake(false);step(14,["ArrowDown"]);
  assert.ok(me.vx*Math.sin(me.heading*Math.PI/180)-me.vy*Math.cos(me.heading*Math.PI/180)<0);
  ctrl.setBrake(true);step(12);
  press("-rescue");assert.ok(me.parkedCar&&daeguWalkable(localDaegu(me)));
  Object.assign(me,carRentals.at(-1).access);press("-return");assert.ok(!me.parkedCar);
}
for(const p of [{x:13,z:20},{x:13,z:-4800},{x:2075,z:4550},{x:1069,z:785}]){
  assert.ok(!carFits({...p,heading:0}));
}
const collision={...carRentals[0],heading:95,speed:13,steer:0};
driveCar(collision,.9,1,0,false);assert.ok(collision.hit&&collision.speed===0&&carFits(collision));
for(const [model,spec] of Object.entries(carSpecs)){
  const pilot=driver(carRentals[2],model);
  pilot.enter();pilot.step(408,["ArrowUp"]);
  assert.equal(Math.round(Math.hypot(pilot.me.vx,pilot.me.vy)*3.6),spec.kph);
  const crash={...carRentals[0],model,heading:95,speed:spec.kph/3.6,steer:0};
  driveCar(crash,.9,1,0,false);assert.ok(crash.hit&&carFits(crash));
  for(const lot of carRentals){
    const car=driver(lot,model);car.enter();car.step(68,[],[0,-1]);assert.ok(Math.hypot(car.me.vx,car.me.vy)>6);
  }
}

const client=createClient({url:"file::memory:"}),db=adaptDatabase(client);
try{
  await initializeDatabase(client);
  await getRoomWeather(db,Date.now(),async()=>new Response(null,{status:503}));
  const view={pan:0,tilt:0,zoom:0},owner={id:"e".repeat(32),key:"1".repeat(32)},guest={id:"b".repeat(32),key:"2".repeat(32)};
  const {me,enter,step,ctrl,press}=driver(carRentals[0]);
  async function post(path,body,status=200){
    const reply=await api(new Request("http://localhost/api/"+path,{method:"POST",body:JSON.stringify(body)}),{DB:db});
    const data=await reply.json();assert.equal(reply.status,status,JSON.stringify(data));return data;
  }
  const {room,code}=await post("rooms",{...owner,view,avatar:me,action:"create",nickname:"차량 점검"});
  await post("rooms",{...guest,view,avatar:me,action:"join",code,nickname:"관찰자"});
  enter();step(188,["w"]);
  assert.ok(Math.hypot(me.vx,me.vy)>17);
  const sync=async()=>{
    await post("room",{room,...owner,avatar:me,view});
    return (await post("room",{room,...guest})).walkers.find(p=>p.id===owner.id).avatar;
  };
  assert.deepEqual((await sync()).daeguRide,me.daeguRide);
  await post("room",{room,...owner,avatar:{...me,bike:{dock:"dg-park"}},view},400);
  await post("room",{room,...owner,avatar:{...me,vx:maxCarSpeed+1},view},400);
  ctrl.setBrake(true);step(128);press();
  assert.deepEqual((await sync()).parkedCar,me.parkedCar);
  Object.assign(me,carRentals[0].access);press("-return");
  const returned=await sync();assert.ok(!returned.parkedCar&&!returned.daeguRide);
  const friends=[guest,...["c","d","f"].map(n=>({id:n.repeat(32),key:n.repeat(32)}))];
  for(const [i,p] of friends.slice(1).entries()){
    await post("rooms",{...p,view,avatar:me,action:"join",code,nickname:"탑승"+i});
  }
  const spot=carRentals[2];
  const avatarOf=(res,p)=>res.walkers.find(row=>row.id===p.id).avatar;
  const send=(user,avatar,carBoard,status=200)=>post("room",{room,...user,view,avatar,carBoard},status);
  for(const model of Object.keys(carSpecs)){
    const driverCar=driver(spot,model),d=driverCar.me;
    driverCar.enter();
    await send(owner,d);
    const near={...spot.access,heading:90},request={driver:owner.id,start:d.daeguRide.start};
    const far=await send(guest,me,request);assert.ok(!avatarOf(far,guest).daeguRide);
    const forged={...near,daeguRide:{...d.daeguRide,driver:owner.id,seat:1}};
    assert.ok(!avatarOf(await send(guest,forged),guest).daeguRide);
    await send(guest,{...forged,daeguRide:{...forged.daeguRide,seat:4}},undefined,400);
    await send(owner,d,request,400);
    const host={id:owner.id,avatar:d,position:d};
    const rider=driver(spot,model,new Map([[owner.id,host]]));
    rider.press();assert.deepEqual(rider.ctrl.request(),request);
    const passengerData=await send(guest,rider.me,rider.ctrl.request());
    rider.ctrl.receive(avatarOf(passengerData,guest),request===rider.ctrl.request()?request:rider.ctrl.request());
    assert.equal(rider.me.daeguRide.seat,1);
    const changed={...rider.me,daeguRide:{...rider.me.daeguRide,seat:carSpec(model).capacity-1}};
    assert.equal(avatarOf(await send(guest,changed),guest).daeguRide.seat,1);
    for(const p of friends.slice(1))await send(p,near,request);
    const full=await send(owner,d);
    const rows=friends.map(p=>avatarOf(full,p)).filter(p=>p.daeguRide);
    assert.equal(rows.length,carSpec(model).capacity-1);
    assert.equal(new Set([d,...rows].map(p=>JSON.stringify(cabinSeat(p.daeguRide)))).size,carSpec(model).capacity);
    driverCar.step(408,["w"]);
    const moved=await send(owner,d);
    rider.ctrl.tick(Date.now(),.016,new Set(["s"]),[1,1]);
    for(const p of [avatarOf(moved,guest),rider.me]){
      assert.equal(p.x,d.x);assert.equal(p.y,d.y);assert.equal(p.heading,d.heading);
    }
    await send(owner,{...d,vx:carSpec(model).kph/3.6,vy:10},undefined,400);
    const frame={seq:Date.now(),at:Date.now(),car:model,vx:d.vx,vy:d.vy,heading:d.heading,blocked:false,running:false};
    const motion={x:d.x,y:d.y,frame};
    await post("room",{room,...owner,motion});
    const live=await post("room",{room,...guest,motion:{x:d.x,y:d.y}});
    assert.ok(live.frames.some(s=>s.id===owner.id&&s.car===model));
    rider.press();rider.press();assert.ok(!rider.ctrl.driving());
    await send(guest,rider.me);
    const retry=await send(guest,{x:d.x,y:d.y,heading:0},request);
    assert.ok(!avatarOf(retry,guest).daeguRide);
    driverCar.ctrl.setBrake(true);driverCar.step(190);driverCar.press();
    const parked=await send(owner,d);
    for(const p of friends)assert.ok(!avatarOf(parked,p).daeguRide);
  }
  console.log("SUV 125, sedan 145, convertible 200 km/h: authenticated live frames, 4/4/2 seat limits, boarding, alighting and driver departure passed.");
  console.log("Passed",carRentals.length,"Daegu hire sites, walking approaches, keyboard and stick controls, brakes, reverse, parking, recovery, collision, peer snapshots and cross-site return.");
}finally{client.close();}
