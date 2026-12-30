import assert from "node:assert/strict";
import {createClient} from "@libsql/client";
import {initializeDatabase} from "../database/initialize.mjs";
import {adaptDatabase} from "../server/database.mjs";
import {exchangeMotion} from "../server/motion.mjs";
import {trafficLink as guest,createTrafficLink} from "../public/traffic-link.js";
import {createTraffic,styles} from "../public/daegu-traffic.js";
import {daeguPoint} from "../public/region-coordinates.js";
import {contact} from "../public/daegu-contact.js";
import {carSpec} from "../public/daegu-car.js";
import {arcBay} from "../public/daegu-parking.js";
const epoch=1795724489000;
for(const [eye,n] of [[arcBay(1,6),8],[{x:-11966,z:2932},2]]){
  const traffic=createTraffic(),seen=new Map();
  for(let step=0;step<6400;step++){
    const cars=traffic(epoch+100*step,eye,.1);
    for(const p of cars)if(p.parking){
      if(!seen.has(p.id))seen.set(p.id,{driver:p.motorist.id,actions:new Set(),visits:0});
      const record=seen.get(p.id);
      assert.equal(record.driver,p.motorist.id);
      record.actions.add(p.motorist.action);
      if(p.walk&&!record.outside)record.visits++;
      record.outside=!!p.walk;
      if(p.walk)assert.equal(p.speed,0);
      assert(Number.isFinite(p.x+p.z+p.h+p.heading+p.vx+p.vz));
    }
  }
  assert.equal(seen.size,n);
  for(const {actions,visits} of seen.values()){
    for(const a of ["drive","park","walk","reverse"])assert(actions.has(a));
    assert(visits>=5,"parking aisle deadlock");
  }
}
const client=createClient({url:"file::memory:"}),db=adaptDatabase(client);
const traffic=createTraffic(),owner=createTrafficLink(),third=createTrafficLink();
const origin={x:-136.87,z:-203.76},cars=traffic(epoch,origin,0);
const target=cars.reduce((a,b)=>Math.hypot(a.x-origin.x,a.z-origin.z)<Math.hypot(b.x-origin.x,b.z-origin.z)?a:b);
const a=target.heading*Math.PI/180,point=daeguPoint(target),driver={...point,daeguRide:{kind:"car",model:"sport"}};
try{
  await initializeDatabase(client);
  for(const id of ["a","b","c","d"]){
    await client.execute({sql:"INSERT INTO walkers(room,id,updated,avatar,view,player_key) VALUES(?,?,?,?,?,?)",
      args:[id==="d"?"else":"main",id,epoch,JSON.stringify(driver),"{}",id+"-key"]});
  }
  let seq=0;
  async function send(id,at,batch,key=id+"-key"){
    return exchangeMotion(db,{room:id==="d"?"else":"main",id,key,motion:{...point,traffic:true,
      frame:batch?{seq:++seq,at,heading:0,vx:0,vy:0,running:false,blocked:false,traffic:batch,
        ...(id==="b"?{car:"sport",steer:0,drift:0}:{})}:undefined}},at);
  }
  owner.reset("a");guest.reset("b");third.reset("c");
  Object.assign(target,{job:2,indicator:3,beep:true});
  owner.combine(cars,epoch,point,.016,styles);
  const packet=owner.packet(epoch,point);
  assert(packet.cars.length>0&&JSON.stringify(packet).length<4200);
  await send("a",epoch,packet);
  const old=(await send("b",epoch)).fleets[0];
  assert(old);guest.receive(old);
  assert(guest.covered(epoch,driver));
  assert.equal((await send("d",epoch)).fleets.length,0);
  assert.equal((await send("c",epoch,null,"wrong-key")).fleets.length,0);
  const replica=guest.combine([],epoch,driver,.016,styles).find(v=>v.id===target.id);
  assert(replica&&replica.paintIndex===target.paintIndex);
  assert.equal(replica.motorist.coat,target.motorist.coat);
  assert.deepEqual([replica.job,replica.indicator,replica.beep,replica.spec.width],[2,3,true,2.18]);
  assert.equal(guest.packet(epoch,driver).cars.length,0,"do not echo authoritative traffic");
  const nose=d=>({x:replica.x-d*Math.cos(a),z:replica.z-d*Math.sin(a),heading:replica.heading+90});
  const spec=carSpec("sport"),car={...nose(3.5),model:"sport",spec,speed:48,h:replica.h};
  assert(contact(car,nose(2.85),spec,[replica],epoch+1));
  const response=await send("b",epoch+20,guest.packet(epoch+20,driver));
  assert.equal(response.fleets[0].id,"a");
  const strike=(await send("a",epoch+32)).fleets[0];
  assert.equal(strike.traffic.hits.length,1);
  owner.receive(strike);
  assert(target.kickX!=null&&target.rollAt===epoch+1);
  traffic(epoch+100,origin,.1);
  owner.receive({...strike,seq:strike.seq+1});
  assert.equal(target.kickX,undefined,"duplicate impact");
  owner.combine(cars,epoch+100,point,.1,styles);
  await send("a",epoch+100,owner.packet(epoch+100,point));
  for(const link of [guest,third]){
    const update=(await send(link===guest?"b":"c",epoch+100)).fleets.find(f=>f.id==="a");
    link.receive(update);link.receive(old);
    let body;
    for(let i=0;i<20;i++)body=link.combine([],epoch+100,point,.02,styles).find(v=>v.id===target.id);
    assert.equal(body.rollAt,target.rollAt);
    assert.equal(body.rollSide,target.rollSide);
    assert(Math.hypot(body.x-target.x,body.z-target.z)<.02);
    assert.equal(link.combine([],epoch+1900,point,.02,styles).length,0);
    assert(!link.covered(epoch+1900,point));
  }
  await send("a",epoch+300,{cars:[[1,2]],hits:[]});
  assert(!(await send("c",epoch+300)).fleets.some(v=>v.id==="a"));
  console.log("Traffic: three sessions, roll, stale/replayed frames, isolation, ten parking trips;",packet.cars.length,"cars",JSON.stringify(packet).length,"bytes");
}finally{client.close();}
