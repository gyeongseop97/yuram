import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {createClient} from "@libsql/client";
import {initializeDatabase} from "../database/initialize.mjs";
import {adaptDatabase} from "../server/database.mjs";
import {getRoomWeather} from "../server/room-weather.mjs";
import {api} from "../room.mjs";
import {advanceCars,newRide,rideDefinitions} from "../public/amusement-session.js";

import {slideArrivalTime} from "../public/beach-slide-motion.js";
import {wheelDock,wheelAngle,wheelLap} from "../public/park-wheel.js";
import {drakenPosition,rideForces} from "../public/ride-motion.js";
import {parkServices,parkWalkable,parkRoute,parkEntrance,parkDestinations,parkCounters,parkWashbasin} from "../public/gyeongju-world-layout.js";
import {cityBenches} from "../public/gyeongju-market.js";
import {gyeongjuPoint,localGyeongju} from "../public/region-coordinates.js";
const approaches=cityBenches.filter(b=>localGyeongju(b).x>6000).flatMap(b=>b.slots.map(s=>s.approach));
for(const p of [...parkDestinations,...parkCounters,...approaches,parkWashbasin]){
  assert(parkWalkable(localGyeongju(p))&&parkRoute(parkEntrance,localGyeongju(p)).length,p.name??"seat/sink approach");
}
const client=createClient({url:"file::memory:"}),db=adaptDatabase(client);
const token=()=>randomUUID().replaceAll("-","");
const view={pan:0,tilt:0,zoom:0},gate=kind=>{
  const ride=rideDefinitions.get(kind);
  return {...ride.point,parkStair:ride.approach.length>1?{id:kind,at:ride.approach.length-1}:null,
    ...(kind.startsWith("beach-")?{beachGear:{rentedSuit:true,suit:"tide",vest:true}}:{})};
};
async function send(endpoint,body,status=200){
  const response=await api(new Request("http://localhost/api/"+endpoint,{method:"POST",body:JSON.stringify(body)}),{DB:db});
  const data=await response.json();
  assert.equal(response.status,status,JSON.stringify(data));return data;
}
async function enter(nickname,code){
  const id=token(),key=token();
  const reply=await send("rooms",{action:code?"join":"create",code,nickname,id,key,avatar:gate("wheel"),view});
  return {room:reply.room,id,key,code:reply.code};
}
const act=(p,kind,command,spot=gate(kind))=>send("room",{...p,avatar:spot,view,amusement:{kind,...command}});
const join=()=>({action:"join",id:token()});
const leave=ticket=>({action:"leave",id:token(),ticket});
const look=p=>send("room",{...p,amusementWatch:true});
const realTime=Date.now;
let now=Math.floor(realTime()/18000)*18000+6500;
Date.now=()=>now;
try{
  await initializeDatabase(client);
  await getRoomWeather(db,now,async()=>new Response(null,{status:503}));
  const a=await enter("여울"),b=await enter("마루",a.code),guest=await enter("봄",a.code),other=await enter("솔");
  for(let t=0;t<140;t+=.025)assert(drakenPosition(t+.025)>=drakenPosition(t)-1e-12);
  assert.equal(drakenPosition(99),drakenPosition(102));assert.equal(drakenPosition(122),1);
  assert.equal(drakenPosition(75),drakenPosition(79));assert(rideForces("coaster",81).speed>.65);
  assert.equal(rideForces("coaster",77).speed,0);
  for(const {id:kind,capacity} of rideDefinitions.values()){
    now=(Math.floor(now/18000)+1)*18000+6500;
    if(kind!=="bumper"){
      assert.equal((await act(a,kind,join(),{...gate(kind),parkStair:null})).amusementResult,"far",kind+" from below");
      if(kind.startsWith("beach-"))assert.equal((await act(a,kind,join(),{...gate(kind),beachGear:null})).amusementResult,"far");
    }
    const dock=wheelDock(now),chosen=kind==="wheel"?dock.cabin*2+1:capacity-1,adjacent=chosen-1;
    const players=[a,b],commands=players.map(()=>({...join(),seat:chosen}));
    const attempts=await Promise.all(players.map((p,i)=>act(p,kind,commands[i])));
    assert.deepEqual(attempts.map(r=>r.amusementResult).sort(),["ok","seat_taken"],kind);
    const won=attempts.findIndex(r=>r.amusementResult==="ok"),lost=1-won;
    const taken=attempts[lost].amusementRides[0].riders;
    assert.deepEqual(taken.map(r=>[r.id,r.seat]),[[players[won].id,chosen]],kind);
    const neighbor={...join(),seat:adjacent};
    const next=await act(players[lost],kind,neighbor);
    assert.equal(next.amusementResult,"ok");
    assert.deepEqual(next.amusementRides[0].riders.map(r=>[r.id,r.seat]),[
      [players[won].id,chosen],[players[lost].id,adjacent]
    ]);
    const retry=await act(players[won],kind,commands[won]);
    assert.deepEqual(retry.amusementRides[0].riders,next.amusementRides[0].riders);
    await act(players[won],kind,leave(commands[won].id));
    const denied=await act(players[lost],kind,commands[lost]);
    assert.equal(denied.amusementResult,"seat_taken","retry replays the requested seat's original result");
    const fresh={...join(),seat:chosen},reclaimed=await act(guest,kind,fresh);
    assert.equal(reclaimed.amusementResult,"ok");
    assert.equal(reclaimed.amusementRides[0].riders.find(r=>r.id===guest.id).seat,chosen);
    await act(guest,kind,leave(fresh.id));
    await act(players[lost],kind,leave(neighbor.id));
    await send("room",{...a,avatar:gate(kind),view,amusement:{kind,...join(),seat:capacity}},400);
  }
  for(const invalid of [-1,.5,"1",null]){
    await send("room",{...a,avatar:gate("wheel"),view,amusement:{kind:"wheel",...join(),seat:invalid}},400);
  }
  for(const kind of rideDefinitions.keys()){
    now=(Math.floor(now/18000)+12)*18000+6500;
    // Wheel laps span visitor arrivals. Isolate each human-only scenario from those waiting parties.
    const a=await enter("여울"),b=await enter("마루",a.code),guest=await enter("봄",a.code);
    const dock=wheelDock(now),chosen=dock.cabin*2+1;
    await send("room",{...guest,avatar:gate(kind),view});
    const one=join(),two=join();
    const pair=await Promise.all([act(a,kind,one),act(b,kind,two)]);
    assert(pair.every(reply=>reply.amusementResult==="ok"));
    const [ride]=(await look(guest)).amusementRides;
    assert.equal(pair[0].amusementRides[0].starts,pair[1].amusementRides[0].starts);
    assert.deepEqual(ride.riders.map(r=>r.seat).sort((a,b)=>a-b),kind==="wheel"?[chosen-1,chosen]:[0,1]);
    assert.deepEqual((await act(a,kind,one)).amusementRides[0].riders,ride.riders);
    assert.deepEqual((await send("room",{...other,avatar:gate(kind),view,amusementWatch:true})).amusementRides,[]);
    const hands={id:token(),ticket:one.id,action:"hands",raised:true};
    assert.equal((await act(a,kind,hands)).amusementRides[0].riders.find(r=>r.id===a.id).raised,true);
    if(kind==="wheel"){
      assert.equal((await act(guest,kind,join())).amusementResult,"full");
      now+=2500;assert(!wheelDock(now).open);
      assert.equal((await act(a,kind,leave(one.id))).amusementResult,"moving");
      now+=3500;
      assert.equal((await act(guest,kind,{...join(),pass:dock.pass})).amusementResult,"moving");
      const nextCar=join();assert.equal((await act(guest,kind,nextCar)).amusementResult,"ok");
      assert.equal((await act(guest,kind,leave(nextCar.id))).amusementResult,"ok");
      for(let step=0;step<15;step++){now+=6000;await act(a,kind,{...hands,id:token()});await act(b,kind,{...hands,ticket:two.id,id:token()});}
      assert(wheelDock(now).open);assert.equal(wheelDock(now).cabin,dock.cabin);
      assert.equal(wheelAngle(now),wheelAngle(now-wheelLap));
      assert.equal((await act(a,kind,leave(one.id))).amusementResult,"ok");
      assert.equal((await act(b,kind,leave(two.id))).amusementResult,"ok");continue;
    }
    assert.equal(ride.starts,now+10000);now+=10000;
    assert.equal((await act(guest,kind,join())).amusementResult,"moving");
    if(kind.startsWith("beach-")){
      const def=rideDefinitions.get(kind);
      const displaced={...gate(kind),x:def.point.x+2,parkStair:null};
      assert.equal((await act(a,kind,leave(one.id),displaced)).amusementResult,"moving");
      assert((await look(guest)).amusementRides[0].riders.some(p=>p.id===a.id));
      const arrived=ride.starts+1000*Math.max(...ride.riders.map(r=>slideArrivalTime(kind,r.seat)));
      while(now+4000<arrived){
        now+=4000;
        await send("room",{...a,avatar:displaced,view,amusementWatch:true});
        await send("room",{...b,avatar:gate(kind),view});
        await send("room",{...guest,avatar:gate(kind),view});
      }
      now=arrived;
      assert(now<ride.ends);
      assert.equal((await act(a,kind,leave(one.id),displaced)).amusementResult,"ok");
      assert((await look(guest)).amusementRides.some(r=>r.kind===kind));
      now=ride.ends;
      assert(!(await look(guest)).amusementRides.some(r=>r.kind===kind));
      continue;
    }
    if(kind==="cups"){
      const spin={action:"spin",ticket:one.id,id:token()};
      assert.equal((await act(b,kind,spin)).amusementResult,"unavailable");
      const first=(await act(a,kind,spin)).amusementRides[0].cupMotion;
      assert.equal(first[0].at,now);assert.equal(first[1],null);
      assert.deepEqual((await act(a,kind,spin)).amusementRides[0].cupMotion,first);
      const pump={...spin,ticket:two.id,id:token(),delta:1.2};
      const next=(await act(b,kind,pump)).amusementRides[0].cupMotion;
      assert(next[0].speed>first[0].speed);assert.equal(next[0].hand,first[0].hand+1.2);
      assert.deepEqual((await act(b,kind,pump)).amusementRides[0].cupMotion,next);
      await send("room",{...b,avatar:gate(kind),view,amusement:{...pump,id:token(),delta:42,kind}},400);
    }
    if(kind==="bumper"){
      const drive=(ticket,seq,steer=0)=>({action:"drive",id:token(),ticket,seq,throttle:1,steer});
      const carA=ride.riders.find(r=>r.id===a.id).seat,carB=ride.riders.find(r=>r.id===b.id).seat;
      assert.equal((await act(b,kind,drive(one.id,1))).amusementResult,"ended");
      await Promise.all([act(a,kind,drive(one.id,2)),act(b,kind,drive(two.id,1))]);
      await act(a,kind,drive(one.id,1,1));
      now+=700;
      const seen=(await look(guest)).amusementRides[0].cars;
      assert.deepEqual((await look(b)).amusementRides[0].cars,seen);
      assert.equal(seen[carA].steer,0);
      for(const i of [carA,carB])assert(Math.hypot(seen[i].vx,seen[i].vz)>1);
    }
    const exit=leave(one.id);await act(a,kind,exit);
    assert.equal((await act(a,kind,join())).amusementResult,"moving");
    await act(b,kind,leave(two.id));
    assert(!(await look(guest)).amusementRides.some(r=>r.kind===kind));
  }
  assert.equal((await act(a,"wheel",join(),gate("coaster"))).amusementResult,"far");
  const locker=gyeongjuPoint(parkServices.find(s=>s.type==="locker").gate),held={kind:"churros",remaining:2,started:0};
  const deposit={id:token(),action:"deposit",slot:"item",kind:held.kind,remaining:2};
  const store=(avatar,inventory)=>send("room",{...a,avatar,view,inventory});
  assert((await store({...gate("cups"),item:held},deposit)).bagResult.error);
  const receipt=await store({...locker,item:held},deposit);
  const self=r=>r.walkers.find(p=>p.id===a.id).avatar;
  assert(receipt.bagResult.ok);assert.deepEqual(self(receipt).parkLocker,[held]);assert(!self(receipt).item);
  assert.deepEqual(self(await store(locker,deposit)).parkLocker,[held]);
  const watch=await send("room",{...b,avatar:locker,view});
  assert(!("parkLocker" in self(watch)));
  const returned=await store({...locker,bagClaim:deposit.id},{...deposit,action:"withdraw",id:token(),index:0});
  assert(returned.bagResult.ok);assert.deepEqual(self(returned).item,held);assert.deepEqual(self(returned).parkLocker,[]);
  // A visitor party can be the first to board without a human starting the ride.
  const tourist=await enter("산책객");
  let npcRide;
  for(let n=0;n<12&&!npcRide;n++){
    now=(Math.floor(now/18000)+1)*18000+1200;
    const snapshot=await send("room",{...tourist,avatar:gate("coaster"),view,amusementWatch:true});
    npcRide=snapshot.amusementRides.find(r=>r.kind!=="wheel"&&r.riders.some(p=>p.npc));
  }
  assert(npcRide?.waitingForRiders);assert(npcRide.riders.length<5);
  const observe=async()=> (await send("room",{...tourist,avatar:gate(npcRide.kind),view,amusementWatch:true})).amusementRides.find(r=>r.kind===npcRide.kind);
  now+=10001;npcRide=await observe();assert(npcRide.waitingForRiders);
  now=(Math.floor(now/18000)+1)*18000+1200;npcRide=await observe();
  assert.equal(npcRide.riders.length,4);assert(npcRide.waitingForRiders);
  const fifth=join();
  npcRide=(await act(tourist,npcRide.kind,fifth)).amusementRides.find(r=>r.kind===npcRide.kind);
  assert.equal(npcRide.riders.length,5);assert.equal(npcRide.starts-now,10000);
  npcRide=(await act(tourist,npcRide.kind,leave(fifth.id))).amusementRides.find(r=>r.kind===npcRide.kind);
  assert(npcRide.waitingForRiders);
  now=(Math.floor(now/18000)+1)*18000+1200;npcRide=await observe();
  assert(npcRide.riders.length>=5);assert.equal(npcRide.starts-now,10000);
  assert.equal(new Set(npcRide.riders.map(r=>r.seat)).size,npcRide.riders.length);
  now=npcRide.starts;assert.equal((await act(tourist,npcRide.kind,join())).amusementResult,"moving");
  now=npcRide.ends+6000;
  assert(!(await send("room",{...tourist,avatar:gate("coaster"),view,amusementWatch:true})).amusementRides.some(r=>r.starts===npcRide.starts));
  const session=newRide("bumper",now);
  session.riders=[{seat:0},{seat:1}];
  Object.assign(session.cars[0],{x:-.88,z:0,vx:4});
  Object.assign(session.cars[1],{x:.88,z:0,vx:-4});
  const copy=structuredClone(session);
  advanceCars(session,session.starts+40);
  assert(session.cars[0].vx<0&&session.cars[1].vx>0,"both occupied cars rebound");
  assert.equal(session.cars[0].bumpAt,session.starts+40);
  for(let t=40;t<=4000;t+=40)advanceCars(copy,copy.starts+t);
  advanceCars(session,session.starts+4000);
  assert.deepEqual(session.cars,copy.cars,"identical result at different rendering rates");
}finally{Date.now=realTime;client.close();}
console.log("Twelve shared rides passed: exact seat selection, simultaneous claims, automatic seating, retry, dispatch lock, wheel loading windows, hands up and two-driver collision.");
