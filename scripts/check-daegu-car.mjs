import assert from "node:assert/strict";
import {createClient} from "@libsql/client";
import {initializeDatabase} from "../database/initialize.mjs";
import {adaptDatabase} from "../server/database.mjs";
import {getRoomWeather} from "../server/room-weather.mjs";
import {api} from "../room.mjs";
import {carRentals,maxCarSpeed,carSpec,carSpecs,cabinSeat} from "../public/daegu-car.js";
import {westParking} from "../public/daegu-west-service.js";
import {carFits,carExit,driveCar,drivingHeight} from "../public/daegu-car-motion.js";
import {roadUsers,receiveImpact} from "../public/daegu-contact.js";
import {createCarClient} from "../public/daegu-car-client.js";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";
import {registerDaegu} from "../public/daegu-region.js";
import {daeguWalkable,places} from "../public/daegu-layout.js";
import {route} from "../public/daegu-path.js";
import {contextKeyPages} from "../public/context-action-keys.js";

registerDaegu();
const noop=()=>{};
function driver(lot,model="suv",people=new Map(),id){
  const me={...lot.access,heading:lot.heading},buttons={};
  const old=globalThis.document;
  globalThis.document={createElement:()=>({dataset:{}}),getElementById:()=>({append:b=>{buttons[b.id]=b;}})};
  let now=Date.now(),pan=0;
  const ctrl=createCarClient({me,people,selfId:()=>id,selectModel:done=>done(model),available:()=>!me.bus&&!me.bike&&!me.daeguRide,toast:noop,gameTime:()=>now,session:()=>true,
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
import {rentalRecord} from "../public/daegu-car-resume.js";
import {overlap} from "../public/daegu-contact.js";
import {autopilot} from "../public/daegu-autodrive.js";
import {mountainPath,mountainRoad} from "../public/palgong.js";
{
  const lot=carRentals[0],pilot=driver(lot,"bmw");
  pilot.enter();pilot.step(60,["w"]);
  pilot.me.daeguRide.dent=-2;
  const record=JSON.parse(JSON.stringify(rentalRecord(pilot.me)));
  const loaded=driver(lot,"bmw");
  assert(loaded.ctrl.restore(record));
  assert.equal(loaded.me.daeguRide.dent,-2);
  assert.equal(loaded.me.x,record.x);assert.equal(loaded.me.y,record.y);
  assert.equal(loaded.me.daeguRide.model,"bmw");assert.equal(loaded.me.vx,0);
  assert(!rentalRecord({...pilot.me,daeguRide:{...pilot.me.daeguRide,driver:"other"}}));
  const peers=new Map([["other",{avatar:pilot.me}]]);
  const shifted=driver(lot,"bmw",peers);
  assert(shifted.ctrl.restore(record));
  const pose=p=>({...localDaegu(p),heading:p.heading});
  assert(!overlap(pose(shifted.me),carSpec("bmw"),pose(pilot.me),carSpec("bmw"),.4));
  assert(carFits({...pose(shifted.me),model:"bmw"}));
  const parked=driver(lot,"bmw");assert(parked.ctrl.restore({...record,driving:false}));
  assert.equal(parked.me.parkedCar.dent,-2);
  assert.equal(parked.me.parkedCar.x,record.x);assert(!parked.ctrl.driving());
  const path=[record,{x:record.x,y:record.y-100}];
  loaded.ctrl.engage({path,cue:{index:0}});loaded.step(40);
  assert(loaded.ctrl.automatic()&&loaded.me.vy<0);
  loaded.step(1,["a"]);assert(!loaded.ctrl.automatic());
  const local=localDaegu(record);
  const test={...local,heading:0,model:"bmw",speed:12};
  assert(autopilot(path)(test,[{...local,z:local.z-7}]).brake);
}
for(const at of [7400,17600,22500]){
  const a=mountainRoad.points.find(p=>p.s>at),b=mountainRoad.points.find(p=>p.s>at+510);
  const car={...a,x:a.x-a.dz*1.95,z:a.z+a.dx*1.95,model:"bmw",speed:0,steer:0};
  const assist=autopilot(mountainPath(car,b,true));
  let command;
  for(let i=0;i<720;i++){
    command=assist(car);if(command.reason)break;
    driveCar(car,.08,command.pedal,command.turn,command.brake,[],80*i);
    assert(!car.hit);
  }
  assert.match(command.reason,/도착/);
  assert(car.speed<.4);
}
// District transfers keep the same driver's seat, and support dismount and return.
{
  const d=driver(carRentals[0],"peak");
  d.enter();
  for(const i of [0,1,3]){
    assert(d.ctrl.travelPass(i));
    assert(localDaegu(d.me).z< -3100);
    d.step(2);
    d.press();assert(d.me.parkedCar);d.press();
    assert(d.ctrl.travelPass(null));
    assert.equal(d.me.daeguRide.model,"peak");
  }
}
// Renting from the curb edge must still leave the same F action in reach.
// Another player's stationary car may be beside the same stand.
{
  const lot=carRentals.find(p=>p.place==="dureau"),peers=new Map();
  const d=driver(lot,"evy",peers);
  d.me.x+=d.me.x-daeguPoint(lot).x;
  d.me.y+=d.me.y-daeguPoint(lot).y;
  d.press();
  peers.set("other",{id:"other",position:{...d.me},avatar:{daeguRide:{kind:"car",model:"peak",start:1}}});
  d.ctrl.update(true);
  assert.equal(d.buttons["daegu-car"].dataset.label,"타기");
  assert.equal(d.buttons["daegu-car-join"].dataset.label,"동승하기");
  d.press();assert(d.ctrl.driving());assert(!d.me.daeguRide.driver);
  d.press();assert(d.me.parkedCar);
  d.press();d.step(12,["w"]);assert(Math.hypot(d.me.vx,d.me.vy)>0);
}
// Include the automatic turn out of the Dongseong-ro 2·28 Park rental bay.
// A full gas pedal and W must produce the same launch through the entire turn.
const parkLot=carRentals.find(l=>l.place==="park");
for(const keys of [["w","s"],["ArrowUp","ArrowDown"]]){
  const car=driver(parkLot,"sport");car.enter();
  car.step(103,[keys[0]]);
  assert(Math.hypot(car.me.vx,car.me.vy)>12);
  car.step(118,keys);
  assert(car.me.daeguRide.braking&&Math.hypot(car.me.vx,car.me.vy)===0,"opposing keys stop the car");
}
// Compare the assisted merge and the straight-line benchmark separately.
// The dedicated parking space now starts across the kerb from this lane.
const parkLane={...daeguPoint({x:152,z:-95.96}),heading:10.09,h:drivingHeight(152,-95.96)+.008};
for(const [model,target] of [["sport",3],["gt",2.4],["cross",7.1]])for(const rate of [10,20,60,120])for(const merge of [true,false]){
  const keyboard=driver(parkLot,model),mobile=driver(parkLot,model);
  const gas={split:true,turn:0,power:1,brake:false,drift:false};
  const w=new Set(["w"]),empty=new Set(),start=Date.now();
  for(const d of [keyboard,mobile]){
    if(merge)d.enter();
    else{
      assert(d.ctrl.restore({...parkLane,id:parkLot.id,model,driving:true}));
      assert.equal(d.me.x,parkLane.x);assert.equal(d.me.y,parkLane.y);
    }
  }
  let assisted=false,hundred;
  for(let i=1;i<=(target+1)*rate;i++){
    const time=start+i*1000/rate;
    keyboard.ctrl.tick(time,1/rate,w,[0,0]);
    mobile.ctrl.tick(time,1/rate,empty,[0,0],false,gas);
    for(const key of ["x","y","vx","vy","heading"])assert.equal(mobile.me[key],keyboard.me[key],key);
    assisted||=Math.abs(mobile.me.daeguRide.steer)>.01;
    if(Math.hypot(mobile.me.vx,mobile.me.vy)*3.6>=100){hundred=i/rate;break;}
  }
  assert.equal(assisted,merge,model+" parking exit assist");
  assert(Number.isFinite(hundred),model+" accelerates through the merge at "+rate+" Hz");
  if(!merge)assert(Math.abs(hundred-target)<.05+1/rate,model+" 0–100 at "+rate+" Hz");
  if(rate===60)console.log("2·28 Park",merge?"exit":"road",model,"W and pedal:",hundred.toFixed(2)+" s to 100 km/h");
}
// A full diagonal on the round mobile stick should command the same
// throttle, steering and chase-camera turn as the corresponding key pair.
for(const model of Object.keys(carSpecs))for(const dir of [-1,1]){
  const keyboard=driver(carRentals[1],model),touch=driver(carRentals[1],model);
  keyboard.enter();touch.enter();
  keyboard.step(72,["w",dir>0?"d":"a"]);
  touch.step(72,[],[dir*Math.SQRT1_2,-Math.SQRT1_2]);
  for(const key of ["x","y","vx","vy","heading"])assert(Math.abs(keyboard.me[key]-touch.me[key])<1e-6,key);
  assert(dir*touch.me.daeguRide.steer>.3&&Math.abs(touch.me.daeguRide.steer)<=.61);
}
assert.equal(new Set(carRentals.map(d=>d.id)).size,carRentals.length);
for(const l of carRentals){
  assert.ok(carFits(l)&&daeguWalkable(carExit(l))&&daeguWalkable(localDaegu(l.access)),l.name);
  const arrival=l.place==="gangjeong"?westParking:places[l.place];
  assert.ok(route(daeguPoint(arrival),l.access).length,l.id+" walk route");
  const {me,enter,ctrl,press,step,buttons}=driver(l);
  me.bike={};ctrl.update(true);assert.ok(buttons["daegu-car"].hidden);delete me.bike;
  enter();step(151,["w"]);
  assert.ok(Math.hypot(me.x-l.x-50000,me.y-l.z-40000)>8,l.id+" departure");
  press("-brake");step(90);assert.equal(Math.hypot(me.vx,me.vy),0);
  press();assert.ok(me.parkedCar&&!ctrl.driving()&&daeguWalkable(localDaegu(me)));
  press();step(48,[],[.5,-.75]);assert.ok(me.daeguRide.steer>.12&&Math.hypot(me.vx,me.vy)>1);
  ctrl.setBrake(true);step(32);ctrl.setBrake(false);step(14,["ArrowDown"]);
  assert.ok(me.vx*Math.sin(me.heading*Math.PI/180)-me.vy*Math.cos(me.heading*Math.PI/180)<0);
  ctrl.setBrake(true);step(12);
  const ticket=me.daeguRide;
  press("-rescue");assert.equal(me.daeguRide,ticket);assert.equal(me.daeguRide.steer,0);
  press();assert.ok(me.parkedCar&&daeguWalkable(localDaegu(me)));
  Object.assign(me,carRentals.at(-1).access);press("-return");assert.ok(!me.parkedCar);
}
for(const p of [{x:13,z:20},{x:13,z:-4800},{x:2075,z:4550},{x:1069,z:785}]){
  assert.ok(!carFits({...p,heading:0}));
}
// Drive off the old lane edge and brake on the pavement. Test crashes at
// the actual west facade of the mall, not at the former invisible kerb.
const shoulder={...carRentals[0],heading:95,speed:13,steer:0};
driveCar(shoulder,.9,1,0,false);assert.ok(!shoulder.hit&&shoulder.x>carRentals[0].x+10);
const facade={x:-5,z:20,heading:90,steer:0};
const collision={...facade,speed:13};
driveCar(collision,.9,1,0,false);assert.ok(collision.hit&&collision.speed===0&&collision.slide===0&&carFits(collision));
for(const [model,spec] of Object.entries(carSpecs)){
  const pilot=driver(carRentals[2],model);
  pilot.enter();pilot.step(Math.max(408,Math.ceil(spec.hundred*45)),["ArrowUp"]);
  assert.ok(Math.hypot(pilot.me.vx,pilot.me.vy)*3.6>70); // Top speed is covered in check-daegu-driving.
  const crash={...facade,model,speed:spec.kph/3.6};
  driveCar(crash,.9,1,0,false);assert.ok(crash.hit&&carFits(crash));
  for(const lot of carRentals){
    const car=driver(lot,model);car.enter();car.step(spec.hundred>10?192:140,[],[0,-1]);assert.ok(Math.hypot(car.me.vx,car.me.vy)>6,lot.id+" "+model);
  }
}

// Independent rental clients on a straight road, starting with the
// bumpers 6 mm apart. Exchange snapshots at 10 Hz, not on every frame.
function pushLine(rate,pedal,brake=false,lag=false,count=2){
  const heading=252.522188,theta=heading*Math.PI/180,dx=Math.sin(theta),dz=-Math.cos(theta);
  function entry(key,model,offset){
    const id=key.repeat(32),people=new Map(),u=driver(carRentals[2],model,people,id);
    const start=daeguPoint({x:-5298.1+offset*dx,z:-2854.7+offset*dz});
    u.press();Object.assign(u.me.parkedCar,start,{heading});Object.assign(u.me,start);u.press();
    return {...u,people,id,start};
  }
  const rear=entry("e","suv",0),line=[rear];
  const first=(carSpec("suv").length+carSpec("sedan").length)/2+.006;
  for(let i=1;i<count;i++)line.push(entry(i===1?"b":i.toString(16),"sedan",first+(i-1)*(carSpec("sedan").length+.006)));
  const front=line.at(-1);
  function send({id,me},receiver){
    const peer=receiver.people.get(id)??{id};
    peer.avatar=structuredClone(me);receiver.people.set(id,peer);
  }
  const distance=u=>(u.me.x-u.start.x)*dx+(u.me.y-u.start.y)*dz;
  const stamp=Date.now();
  let previous=0,travel=0,packet;
  const history=[];
  // Press for six seconds, then release. Allow time for that release to
  // reach the last client, including on slow room snapshots.
  for(let n=0;n<8*rate;n++){
    if(lag){
      // Motion frames arrive more often than room data. Model 120 ms
      // frames and 420 ms snapshots with an extra 333 ms room delay.
      history.push(line.map(u=>structuredClone(u.me)));
      for(const u of line)for(const [i,v] of line.entries())if(u!==v){
        if(n%25===0)send({id:v.id,me:history[Math.max(0,n-20)][i]},u);
        if(n%7===0){
          const peer=u.people.get(v.id),pose=history[Math.max(0,n-5)][i];
          peer.position=pose;
          peer.live={frames:[{...pose,car:pose.daeguRide.model,at:stamp+Math.max(0,n-5)*1000/rate}]};
        }
      }
    }else if(n%(rate/10)===0)for(const u of line)for(const v of line)if(u!==v)send(u,v);
    for(const u of line){
      for(const {id,avatar,position} of u.people.values()){
        const p=position??avatar,r=avatar.daeguRide;
        roadUsers.push({...localDaegu(p),h:r.h,heading:p.heading,driver:id,start:r.start,vx:p.vx,vz:p.vy,spec:carSpec(r.model)});
      }
      u.ctrl.setBrake(u===line[1]&&brake);
      u.ctrl.tick(stamp+n*1000/rate,1/rate,new Set(),[0,u===rear&&n<6*rate?-pedal:0]);
      roadUsers.length=0;
    }
    if(rear.me.daeguRide.pressTarget&&!packet)packet=structuredClone(rear.me);
    if(n===6*rate-1)travel=distance(front);
    if(n===6*rate)assert.equal(rear.me.daeguRide.pressTarget,undefined,"release ends pressure immediately");
    for(const u of line)assert(!u.me.daeguRide.impactAt,"continuous pressure should be silent");
    for(let i=1;i<count;i++){
      const gap=distance(line[i])-distance(line[i-1])+.006;
      assert(gap>=-.005&&(n>=6*rate||gap<1.2),"keep bumper contact without overlap "+[count,i,n,gap]);
    }
    if(!brake&&(n+1)%rate===0&&n<6*rate&&(count===2||n>=3*rate)){
      assert(distance(front)>previous,"keep moving while pressed");
      previous=distance(front);
    }
  }
  assert.equal(packet.daeguRide.pressTarget,line[1].id);
  assert.equal(packet.daeguRide.pressStart,line[1].me.daeguRide.start);
  for(const u of line)assert.equal(u.me.daeguRide.pressTarget,undefined,"release ends pressure");
  return {travel,packet};
}
const delayed=pushLine(60,.4,false,true);
assert(delayed.travel>6);
console.log("Delayed multiplayer 40% throttle (m):",delayed.travel.toFixed(2));
const low=pushLine(60,.2),normal=pushLine(60,.4),full=pushLine(60,1),resist=pushLine(60,1,true);
assert(low.travel>1&&normal.travel>8&&full.travel>20&&resist.travel<.1);
for(const rate of [20,120])assert(Math.abs(pushLine(rate,.4).travel-normal.travel)<.1);
console.log("Front car travel in 6 s at 20%, 40%, 100% throttle and 100% against held brakes (m):",
  [low,normal,full,resist].map(p=>p.travel.toFixed(2)).join(", "));
for(const [count,pedal,brake,lag] of [[4,.4,false,false],[6,1,false,false],[4,1,true,false],[4,1,false,true]]){
  const {travel}=pushLine(60,pedal,brake,lag,count);
  console.log("Queue front after 6 s",{count,pedal,brake,lag,metres:travel.toFixed(3)});
  assert(brake?travel<.01:travel>1);
}
// A stale echo of our own avatar must not keep the queue moving. Place it
// exactly behind the current car to ensure geometry alone would pass.
{
  const sender=normal.packet,r=sender.daeguRide,a=sender.heading*Math.PI/180;
  const id=r.pressTarget,ride={start:r.pressStart};
  const p=localDaegu(sender),offset=(carSpec(r.model).length+carSpec("sedan").length)/2;
  const car={x:p.x+offset*Math.sin(a),z:p.z-offset*Math.cos(a),heading:sender.heading,h:r.h,model:"sedan",speed:0};
  const sample=(peer,patch={})=>receiveImpact(car,ride,id,new Map([[peer,{avatar:{...sender,daeguRide:{...r,...patch}}}]]),r.pressAt);
  sample("e");assert.equal(car.pusher,"e");
  sample(id);assert.equal(car.pusher,null);
  sample("e",{braking:true});assert.equal(car.pusher,null);
  sample("e",{pressAt:r.pressAt-1000});assert.equal(car.pusher,null);
}

const client=createClient({url:"file::memory:"}),db=adaptDatabase(client);
try{
  await initializeDatabase(client);
  await getRoomWeather(db,Date.now(),async()=>new Response(null,{status:503}));
  const view={pan:0,tilt:0,zoom:0},owner={id:"e".repeat(32),key:"1".repeat(32)},guest={id:"b".repeat(32),key:"2".repeat(32)};
  // Use the long 2·28 Park approach for the moving snapshot. Dongdaegu's
  // new rental is in the station car park, with a turn at the far end.
  const {me,enter,step,ctrl,press}=driver(parkLot,"bmw");
  async function post(path,body,status=200){
    const reply=await api(new Request("http://localhost/api/"+path,{method:"POST",body:JSON.stringify(body)}),{DB:db});
    const data=await reply.json();assert.equal(reply.status,status,JSON.stringify(data));return data;
  }
  const {room,code}=await post("rooms",{...owner,view,avatar:me,action:"create",nickname:"차량 점검"});
  await post("rooms",{...guest,view,avatar:me,action:"join",code,nickname:"관찰자"});
  enter();step(286,["w"]);
  assert.ok(Math.hypot(me.vx,me.vy)>17);
  const sync=async()=>{
    await post("room",{room,...owner,avatar:me,view});
    return (await post("room",{room,...guest})).walkers.find(p=>p.id===owner.id).avatar;
  };
  assert.deepEqual((await sync()).daeguRide,me.daeguRide);
  await post("room",{room,...owner,avatar:{...me,bike:{dock:"dg-park"}},view},400);
  await post("room",{room,...owner,avatar:{...me,vx:maxCarSpeed+1},view},400);
  ctrl.setBrake(true);step(168);press();
  assert.deepEqual((await sync()).parkedCar,me.parkedCar);
  Object.assign(me,carRentals[0].access);press("-return");
  const returned=await sync();assert.ok(!returned.parkedCar&&!returned.daeguRide);
  const pressure=normal.packet.daeguRide;
  await post("room",{room,...owner,avatar:normal.packet,view});
  const echoed=(await post("room",{room,...guest})).walkers.find(p=>p.id===owner.id).avatar;
  assert.deepEqual(echoed.daeguRide,pressure);
  for(const extra of [{pressX:4,pressZ:4},{pressStart:undefined},{pressTarget:"bogus"}]){
    await post("room",{room,...owner,avatar:{...normal.packet,daeguRide:{...pressure,...extra}},view},400);
  }
  await post("room",{room,...owner,avatar:me,view});
  const friends=[guest,...["c","d","f"].map(n=>({id:n.repeat(32),key:n.repeat(32)}))];
  for(const [i,p] of friends.slice(1).entries()){
    await post("rooms",{...p,view,avatar:me,action:"join",code,nickname:"탑승"+i});
  }
  const spot=carRentals[2];
  const avatarOf=(res,p)=>res.walkers.find(row=>row.id===p.id).avatar;
  const send=(user,avatar,carBoard,status=200)=>post("room",{room,...user,view,avatar,carBoard},status);
  for(const type of ["suv","box","cross"]){
    const camper=driver(spot,type),m=camper.me;
    camper.enter();
    const service={kind:{suv:"fuel",box:"fix",cross:"wash"}[type],at:Date.now()};
    Object.assign(m.daeguRide,{controls:63,hornAt:Date.now(),service});
    await send(owner,m);
    assert.deepEqual(avatarOf(await post("room",{room,...guest}),owner).daeguRide.service,service);
    for(const change of [{controls:-1},{controls:64},{controls:4.1},{hornAt:"x"},{washAt:-30},
       {service:{kind:"wash",at:-1}},{service:{kind:"other",at:service.at}},{service:{kind:"fix"}}]){
      await send(owner,{...m,daeguRide:{...m.daeguRide,...change}},undefined,400);
    }
    delete m.daeguRide.service;
    // A client still running the previous release may send its wash time.
    await send(owner,{...m,daeguRide:{...m.daeguRide,washAt:service.at}});
    await send(owner,m);
    camper.press();const exit={x:m.x,y:m.y};
    camper.press("-hatch");assert.equal(m.parkedCar.hatch,true);
    await send(owner,m);
    camper.press("-camp");assert.equal(m.daeguRide.kind,"camp");
    await send(owner,m);
    camper.press("-camp");assert(m.daeguRide.sleep);
    await send(owner,m);
    assert.equal(avatarOf(await post("room",{room,...guest}),owner).daeguRide.sleep,true);
    for(const invalid of [{parkedCar:undefined},{x:m.x+9},{parkedCar:{...m.parkedCar,model:"sedan"}},{parkedCar:{...m.parkedCar,model:"gt"}},
      {daeguRide:{...m.daeguRide,sleep:1}}])await send(owner,{...m,...invalid},undefined,400);
    camper.press();assert.deepEqual({x:m.x,y:m.y},exit);
    camper.press("-hatch");assert(!m.parkedCar.hatch);camper.press();
    assert(camper.ctrl.driving()&&!m.parkedCar);
    await send(owner,me);
  }
  // Deliver a real collision through a room snapshot after a skipped
  // render frame. The stopped peer should move once and report its new pose.
  const friendsInView=new Map();
  const moving=driver(spot,"sedan"),waiting=driver(spot,"sport",friendsInView,guest.id);
  moving.enter();waiting.press();
  const angle=spot.heading*Math.PI/180;
  const place=daeguPoint({x:spot.x+9*Math.sin(angle),z:spot.z-9*Math.cos(angle)});
  Object.assign(waiting.me.parkedCar,place);Object.assign(waiting.me,place);
  waiting.press();
  const other=waiting.me.daeguRide;
  const target={...localDaegu(waiting.me),heading:spot.heading,h:other.h,spec:carSpec(other.model),driver:guest.id,start:other.start};
  await send(guest,waiting.me);
  let elapsed=0;
  while(!moving.me.daeguRide.impactTarget&&elapsed++<210){
    roadUsers.push(target);
    moving.step(1,["w"]);
    roadUsers.length=0;
  }
  const impact=moving.me.daeguRide;
  assert.equal(impact.impactTarget,guest.id);
  await send(owner,{...moving.me,daeguRide:{...impact,impactX:17}},null,400);
  const tip={...impact,impactX:14,impactZ:0,impactRoll:-1};
  await send(owner,{...moving.me,daeguRide:tip});
  assert.equal(avatarOf(await post("room",{room,...guest}),owner).daeguRide.impactRoll,-1);
  for(const patch of [{impactRoll:2},{impactX:2},{impactTarget:undefined}]){
    await send(owner,{...moving.me,daeguRide:{...tip,...patch}},null,400);
  }
  await send(owner,moving.me);
  const received=avatarOf(await post("room",{room,...guest}),owner);
  assert.deepEqual(received.daeguRide,impact);
  waiting.step(elapsed+4);
  friendsInView.set(owner.id,{id:owner.id,avatar:received,position:received});
  waiting.step(1);
  const pushed=Math.hypot(waiting.me.vx,waiting.me.vy);
  assert(pushed>1);
  waiting.step(8);
  assert(Math.hypot(waiting.me.vx,waiting.me.vy)<pushed);
  assert(Math.hypot(waiting.me.x-place.x,waiting.me.y-place.y)>.2);
  await send(guest,waiting.me);
  moving.step(55);assert.equal(moving.me.daeguRide.impactTarget,undefined);
  await send(owner,me);await send(guest,me);

  // A convertible hits the occupied sedan from the left. The two clients
  // and the server must agree on the same side and recovery clock.
  {
    const pilot=driver(spot,"sedan"),d=pilot.me;
    pilot.enter();await send(owner,d);
    const rider=driver(spot,"sedan",new Map([[owner.id,{avatar:d,position:d,id:owner.id}]]));
    rider.press();
    const ticket=rider.ctrl.request();
    rider.ctrl.receive(avatarOf(await send(guest,rider.me,ticket),guest),ticket);
    roadUsers.push({x:spot.x-2.87*Math.cos(angle),z:spot.z-2.87*Math.sin(angle),h:d.daeguRide.h,
      heading:spot.heading+90,speed:100/3.6,driver:friends[1].id,start:1234,spec:carSpec("sport")});
    try{pilot.step(1);}finally{roadUsers.length=0;}
    const {rollAt,rollSide}=d.daeguRide;
    assert(Number.isFinite(rollAt)&&rollSide===1);
    for(const patch of [{rollAt:-1},{rollAt:undefined},{rollSide:undefined},{rollSide:0},{rollSide:"1"}]){
      await send(owner,{...d,daeguRide:{...d.daeguRide,...patch}},null,400);
    }
    pilot.step(105,["w","a"]);pilot.ctrl.update(true);
    assert(pilot.buttons["daegu-car"].hidden&&pilot.buttons["daegu-car-rescue"].hidden);
    assert(d.daeguRide.braking&&!d.daeguRide.steer&&Math.hypot(d.vx,d.vy)<.1);
    rider.step(1);
    for(const p of [rider.me,avatarOf(await send(owner,d),guest)]){
      assert.equal(p.daeguRide.rollAt,rollAt);assert.equal(p.daeguRide.rollSide,rollSide);
      assert.equal(p.x,d.x);assert.equal(p.y,d.y);
    }
    pilot.step(55);pilot.ctrl.update(true);rider.step(1);
    assert(!pilot.buttons["daegu-car"].hidden);
    for(const p of [d,rider.me,avatarOf(await send(owner,d),guest)]){
      assert.equal(p.daeguRide.rollAt,undefined);assert.equal(p.daeguRide.rollSide,undefined);
    }
    const before=d.daeguRide.start;
    pilot.press("-rescue");
    rider.step(1);
    for(const p of [d,rider.me,avatarOf(await send(owner,d),guest)]){
      assert.equal(p.daeguRide.start,before);
      assert.equal(p.x,d.x);assert.equal(p.y,d.y);assert.equal(p.heading,d.heading);
      if(p!==d)assert.equal(p.daeguRide.seat,1);
      assert.equal(p.daeguRide.impactAt,undefined);
      assert.equal(p.daeguRide.rollAt,undefined);
    }
    pilot.step(45,["w"]);assert(Math.hypot(d.vx,d.vy)>1);
    await send(owner,me);await send(guest,me);
  }
  for(const model of Object.keys(carSpecs)){
    const driverCar=driver(spot,model),d=driverCar.me;
    driverCar.enter();
    await send(owner,d);
    const near={...spot.access,heading:90},request={driver:owner.id,start:d.daeguRide.start};
    const distantGuest={...me,...carRentals[0].access};
    const far=await send(guest,distantGuest,request);assert.ok(!avatarOf(far,guest).daeguRide);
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
    for(const signals of [1,2,3,0]){
      d.daeguRide.controls=signals;d.daeguRide.wiper=signals%3;
      const seat=avatarOf(await send(owner,d),guest).daeguRide;
      rider.ctrl.tick(Date.now(),.016,new Set(),[0,0]);
      for(const ride of [seat,rider.me.daeguRide]){
        assert.equal(ride.controls,signals,model+" mirror driver's signals");
        assert.equal(ride.wiper,signals%3,model+" mirror driver's wiper switch");
      }
    }
    const cabin=async change=>{
      rider.ctrl.cabinAction(change);
      const action=rider.ctrl.request();
      assert.deepEqual(action,{...request,...change});
      const reply=await send(guest,rider.me,action);
      rider.ctrl.receive(avatarOf(reply,guest),action);
      assert(!rider.ctrl.request());
      assert.equal(rider.me.daeguRide.driver,owner.id);
      return reply;
    };
    await cabin({pane:true});
    assert.equal(rider.me.daeguRide.pane,true);
    assert.equal(avatarOf(await send(owner,d),guest).daeguRide.pane,true);
    await send(guest,rider.me,{...request,pane:12},400);
    await send(guest,rider.me,{...request,pane:true,seat:1},400);
    await send(guest,rider.me,{...request,seat:0},400);
    await send(guest,rider.me,{...request,seat:carSpec(model).capacity},400);
    if(carSpec(model).capacity>2){
      await cabin({seat:3});
      assert.equal(rider.me.daeguRide.seat,3);
      assert.equal(avatarOf(await send(owner,d),guest).daeguRide.seat,3);
    }
    for(const p of friends.slice(1))await send(p,near,request);
    if(carSpec(model).capacity>2){
      await cabin({seat:1});
      assert.equal(rider.me.daeguRide.seat,3,"cannot take another passenger's seat");
    }
    const full=await send(owner,d);
    const rows=friends.map(p=>avatarOf(full,p)).filter(p=>p.daeguRide);
    assert.equal(rows.length,carSpec(model).capacity-1);
    assert.equal(new Set([d,...rows].map(p=>JSON.stringify(cabinSeat(p.daeguRide)))).size,carSpec(model).capacity);
    driverCar.step(408,["w"]);
    const moved=await send(owner,d);
    rider.ctrl.tick(Date.now(),.016,new Set(["s"]),[1,1]);
    await cabin({pane:false});
    assert.equal(rider.me.daeguRide.pane,false);
    if(carSpec(model).capacity>2){
      rider.ctrl.cabinAction({seat:1});assert.equal(rider.ctrl.request(),null);
      await send(friends[1],near);
      assert.equal(avatarOf(await send(guest,rider.me,{...request,seat:1}),guest).daeguRide.seat,3);
    }
    for(const p of [avatarOf(moved,guest),rider.me]){
      assert.equal(p.x,d.x);assert.equal(p.y,d.y);assert.equal(p.heading,d.heading);
    }
    await send(owner,{...d,vx:carSpec(model).kph/3.6,vy:10},undefined,400);
    const frame={seq:Date.now(),at:Date.now(),car:model,vx:d.vx,vy:d.vy,heading:d.heading,blocked:false,running:false};
    frame.drift=.62;frame.steer=-.32;
    const motion={x:d.x,y:d.y,frame};
    await post("room",{room,...owner,motion:{...motion,frame:{...frame,drift:1.01}}},400);
    const limit=carSpec(model).kph/3.6;
    await post("room",{room,...owner,motion:{...motion,frame:{...frame,vx:limit+.1,vy:0}}},400);
    await send(owner,{...d,daeguRide:{...d.daeguRide,drift:-.1}},undefined,400);
    await post("room",{room,...owner,motion});
    const live=await post("room",{room,...guest,motion:{x:d.x,y:d.y}});
    assert.ok(live.frames.some(s=>s.id===owner.id&&s.car===model&&s.drift===.62&&s.steer===-.32));
    await post("room",{room,...owner,motion:{...motion,frame:{...frame,seq:frame.seq+1,vx:limit,vy:0}}});
    const fastest=await post("room",{room,...guest,motion:{x:d.x,y:d.y}});
    assert.ok(fastest.frames.some(s=>s.id===owner.id&&s.car===model&&s.vx===limit));
    rider.press();rider.press();assert.ok(!rider.ctrl.driving());
    await send(guest,rider.me);
    const retry=await send(guest,{x:d.x,y:d.y,heading:0},request);
    assert.ok(!avatarOf(retry,guest).daeguRide);
    // Braking time varies with speed after the same 408-frame run-up.
    const stopTime=Math.hypot(d.vx,d.vy)/carSpec(model).brake+.35;
    driverCar.ctrl.setBrake(true);driverCar.step(Math.ceil(60*stopTime));
    assert.equal(Math.hypot(d.vx,d.vy),0,model+" must stop before parking");
    driverCar.press();assert.ok(d.parkedCar&&!d.daeguRide,model+" parked");
    const parked=await send(owner,d);
    for(const p of friends)assert.ok(!avatarOf(parked,p).daeguRide);
  }
  console.log(Object.keys(carSpecs).length,"car types: authenticated live frames, seat limits, boarding, alighting and driver departure passed.");
  console.log("Passed",carRentals.length,"Daegu hire sites, walking approaches, keyboard and stick controls, brakes, reverse, parking, recovery, collision, peer snapshots and cross-site return.");
}finally{client.close();}
