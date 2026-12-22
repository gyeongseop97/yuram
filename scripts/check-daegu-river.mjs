import assert from "node:assert/strict";
import {createClient} from "@libsql/client";
import {initializeDatabase} from "../database/initialize.mjs";
import {adaptDatabase} from "../server/database.mjs";
import {getRoomWeather} from "../server/room-weather.mjs";
import {api} from "../room.mjs";
import {daeguWalkable} from "../public/daegu-layout.js";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";
import {arc,arcDoor,plaza,boulevard,riverHire,riverPosition,riverFleet} from "../public/daegu-river.js";
import {createRiver,alignRiver} from "../public/daegu-river-client.js";

for(const p of [...plaza,...boulevard])assert.ok(daeguWalkable(p),p.name);
assert.equal(daeguWalkable(arc),false);
const players=new Map();
const make=(id,point=riverHire)=>{
  const me={...daeguPoint(point),id},people=new Map(),actions={};
  let rental="cart";
  const hook=()=>{};
  const v=createRiver({me,people,gameTime:()=>1000,session:()=>({id}),ready:()=>!me.daeguRide,runBlend:()=>0,viewYaw:()=>0,
    selectRide:done=>done(rental),focusGame:hook,look:hook,wakeSync:hook,toast:hook,turnView:hook,resetInput:hook,economy:{buy:kind=>me.drink=kind}},
    (key,press)=>{const a=actions[key]={press};return name=>a.name=name;},()=>({x:1,y:0}));
  const actor={me,people,tick:(go=false)=>v.tick(1016,.04,new Set(go?["w"]:[]),[0,0]),update:()=>v.update(true),
    choose:(extra=false,model="cart")=>{rental=model;v.update(true);const a=actions[extra?"river-extra":"river"];assert.ok(a.name);a.press();},
    drive:(keys=[],pad,dt=1/60)=>v.tick(1016,dt,new Set(keys),[0,0],pad),title:v.title,actions};
  for(const p of players.values()){
    p.people.set(id,{id,avatar:me,position:me});
    people.set(p.me.id,{id:p.me.id,avatar:p.me,position:p.me});
  }
  players.set(id,actor);
  return actor;
};
const d=make("a"),b=make("b"),c=make("c"),e=make("d"),extra=make("e");
for(const p of [d,b,c,e])p.choose();
const riders=[d,b,c,e].map(p=>p.me);
assert.deepEqual(riders.map(p=>p.daeguRide.seat),[0,1,2,3]);
assert.equal(new Set(riders.map(p=>JSON.stringify(riverPosition(p,p.daeguRide)))).size,4);
extra.update();assert.equal(extra.actions.river.name,"탈것 대여");
for(let j=0;j<15;j++)d.tick(true);
b.tick();assert.equal(b.me.y,d.me.y);
const drawn={...c.me};alignRiver(drawn,id=>players.get(id).me);assert.equal(drawn.y,d.me.y);
d.choose();b.tick();assert.equal(b.me.daeguRide,undefined);
players.clear();
const front=make("f"),rear=make("g");
front.choose(false,"tandem");rear.choose();assert.equal(rear.me.daeguRide.seat,1);
rear.tick(true);front.tick();assert.ok(Math.hypot(front.me.vx,front.me.vy)>.1);
for(let i=0;i<2200;i++)front.tick(true);
assert.ok(daeguWalkable(localDaegu(front.me)));
const visitor=make("h",arcDoor);
visitor.choose();assert.equal(visitor.me.daeguRide.kind,"arc");
for(let i=0;i<75;i++)visitor.tick();
visitor.choose();assert.equal(visitor.me.drink,"coffee");
visitor.choose(true);assert.equal(visitor.me.daeguRide,undefined);assert.ok(daeguWalkable(localDaegu(visitor.me)));
console.log("Gangjeong plaza, 4 seats, shared tandem power, alignment, roof, coffee and exit passed");

for(const kind of ["formula","moto","cart"]){
  const spec=riverFleet[kind],runs=[];
  for(const hz of [20,60,120]){
    players.clear();
    const pilot=make("p"),passenger=make("r"),friend=make("s");
    pilot.choose(false,kind);assert.equal(pilot.me.daeguRide.kind,kind);
    passenger.update();assert.equal(passenger.actions.river.name,"동승하기");
    assert.equal(passenger.actions["river-extra"].name,"탈것 대여");
    passenger.choose();assert.equal(passenger.me.daeguRide.driver,"p");
    const seats=[pilot,passenger].map(({me})=>riverPosition(me,me.daeguRide));
    assert.notDeepEqual(seats[0],seats[1]);
    if(kind!=="cart"){
      friend.update();assert.equal(friend.actions.river.name,"탈것 대여");
      friend.choose(false,kind);assert.ok(Math.hypot(friend.me.x-pilot.me.x,friend.me.y-pilot.me.y)>3.3);
      friend.choose();
    }
    const gas={split:true,power:1,turn:0};
    for(let i=0;i<hz*3;i++)pilot.drive(hz===60?["w"]:[],hz===60?null:gas,1/hz);
    const speed=3.6*Math.hypot(pilot.me.vx,pilot.me.vy);
    assert.ok(speed>=spec.kph-.1&&speed<=spec.kph+.01,kind+" "+speed);
    assert.ok(pilot.title().includes(spec.name));
    runs.push(localDaegu(pilot.me));
    pilot.drive([],{...gas,turn:1});assert.ok(pilot.me.daeguRide.steer>0);
    passenger.tick();assert.equal(passenger.me.daeguRide.steer,pilot.me.daeguRide.steer);
    assert.equal(passenger.me.heading,pilot.me.heading);
    for(let i=0;i<120;i++)pilot.drive([],{split:true,power:0,turn:0,brake:true});
    assert.equal(Math.hypot(pilot.me.vx,pilot.me.vy),0);
    pilot.drive([],{...gas,power:-1});assert.ok(Math.hypot(pilot.me.vx,pilot.me.vy)>0);
    pilot.choose();passenger.tick();assert.equal(passenger.me.daeguRide,undefined);
    assert.ok(daeguWalkable(localDaegu(passenger.me)));
  }
  for(const p of runs)assert.ok(Math.hypot(p.x-runs[0].x,p.z-runs[0].z)<.15);
  console.log(kind,spec.kph,"km/h, separate launch bays, passenger, steering, braking and reverse passed");
}

// Snapshot and high-rate motion use different endpoints and velocity checks.
const client=createClient({url:"file::memory:"}),DB=adaptDatabase(client);
try{
  await initializeDatabase(client);
  await getRoomWeather(DB,Date.now(),async()=>new Response(null,{status:503}));
  const view={pan:0,tilt:0,zoom:0},owner={id:"a".repeat(32),key:"1".repeat(32)},guest={id:"b".repeat(32),key:"2".repeat(32)};
  const initial={...daeguPoint(riverHire),heading:0};
  async function post(path,body,status=200){
    const reply=await api(new Request("http://localhost/api/"+path,{method:"POST",body:JSON.stringify(body)}),{DB});
    const data=await reply.json();assert.equal(reply.status,status,JSON.stringify(data));return data;
  }
  const {room,code}=await post("rooms",{...owner,view,avatar:initial,action:"create",nickname:"운전자"});
  await post("rooms",{...guest,view,avatar:initial,action:"join",code,nickname:"동승자"});
  let seq=0;
  for(const [kind,spec] of Object.entries(riverFleet)){
    const start=Date.now(),ride={kind,start,seat:0,h:-27,steer:.8,pedal:false};
    const me={...initial,vx:0,vy:-spec.kph/3.6,daeguRide:ride};
    const friend={...me,daeguRide:{...ride,driver:owner.id,seat:1}};
    await post("room",{room,...owner,view,avatar:me});
    await post("room",{room,...guest,view,avatar:friend});
    await post("room",{room,...guest,view,avatar:{...friend,daeguRide:{...friend.daeguRide,seat:spec.seats.length}}},400);
    await post("room",{room,...owner,view,avatar:{...me,vx:2}},400);
    const frame={seq:++seq,at:start,river:kind,start,vx:0,vy:me.vy,heading:0,steer:.8,blocked:false,running:false};
    const motion={x:me.x,y:me.y,frame};
    await post("room",{room,...owner,motion:{...motion,frame:{...frame,steer:1.1}}},400);
    await post("room",{room,...owner,motion:{...motion,frame:{...frame,vx:2}}},400);
    await post("room",{room,...owner,motion});
    const live=await post("room",{room,...guest,motion:{x:me.x,y:me.y}});
    assert.ok(live.frames.some(s=>s.id===owner.id&&s.river===kind&&s.steer===.8&&s.start===start));
  }
  console.log("All four driver and passenger snapshots, motion frames, seat and speed limits passed");
}finally{client.close();}
