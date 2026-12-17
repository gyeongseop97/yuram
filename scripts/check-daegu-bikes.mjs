import assert from "node:assert/strict";
import {createClient} from "@libsql/client";
import {initializeDatabase} from "../database/initialize.mjs";
import {adaptDatabase} from "../server/database.mjs";
import {getRoomWeather} from "../server/room-weather.mjs";
import {api} from "../room.mjs";
import {daeguBikeDocks as docks,insideDaeguBikeRack} from "../public/daegu-bike.js";
import {surfaceAt,cityGrid} from "../public/daegu-art-grid.js";
import * as layout from "../public/daegu-layout.js";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";
import {registerDaegu,enteringBikeInterior} from "../public/daegu-region.js";
import {route} from "../public/daegu-path.js";
import {nearBikeDock,bikePassengerPose} from "../public/sejong-bike.js";
import {canRideBikeSegment} from "../public/bike-movement.js";

registerDaegu();
const grid=cityGrid(layout);
const {daeguWalkable,places}=layout;
assert.equal(new Set(docks.map(d=>d.id)).size,docks.length);
assert.ok(enteringBikeInterior(daeguPoint({x:1,z:20}),daeguPoint({x:3,z:20})));
const byId=id=>docks.find(d=>d.id==="dg-"+id);
function checkRoute(start,dock){
  const path=route(start,dock.access);
  assert.ok(path.length,dock.name+" approach");
  let point=start;
  for(const q of path){
    assert.ok(canRideBikeSegment(point,q),dock.name+" access segment");point=q;
  }
  assert.ok(Math.hypot(point.x-dock.access.x,point.y-dock.access.y)<.01);
}
for(const d of docks){
  const centre=localDaegu(d),entry=localDaegu(d.access);
  assert.ok(insideDaeguBikeRack(centre)&&!daeguWalkable(centre),d.name+" rack");
  assert.ok(daeguWalkable(entry),d.name+" entrance");
  assert.equal(nearBikeDock(d.access,to=>canRideBikeSegment(d.access,to))?.id,d.id);
  const tile=grid.at(centre.x,centre.z);
  for(const p of d.footprint){
    assert.ok(Math.abs(surfaceAt(p.x,p.z)-surfaceAt(centre.x,centre.z))<.07,d.name+" grade");
    for(const r of tile.roads){
      const t=Math.max(0,Math.min(1,((p.x-r.a.x)*r.dx+(p.z-r.a.z)*r.dz)/r.len**2));
      assert.ok(Math.hypot(p.x-r.a.x-r.dx*t,p.z-r.a.z-r.dz*t)>=r.width*.5,d.name+" roadway");
    }
  }
  const id=d.id.slice(3).replace("east-station","station").replace("daegu-station","daegu").replace("lake","suseong");
  checkRoute(daeguPoint(places[id]),d);
  for(const other of docks)if(d!==other)checkRoute(other.access,d);
}
const client=createClient({url:"file::memory:"}),db=adaptDatabase(client);
try{
  await initializeDatabase(client);
  await getRoomWeather(db,Date.now(),async()=>new Response(null,{status:503}));
  const view={pan:0,tilt:0,zoom:0},driver={id:"e".repeat(32),key:"1".repeat(32)},guest={id:"b".repeat(32),key:"2".repeat(32)};
  const from=byId("dongseong"),mid=byId("park"),to=byId("daegu-station");
  const start={...from.access,heading:43},stop={...mid.access,heading:91},end={...to.access,heading:189};
  async function post(path,body){
    const reply=await api(new Request("http://localhost/api/"+path,{method:"POST",body:JSON.stringify(body)}),{DB:db});
    const data=await reply.json();assert.equal(reply.status,200,JSON.stringify(data));return data;
  }
  const {room,code}=await post("rooms",{...driver,view,avatar:start,action:"create",nickname:"자전거 점검"});
  await post("rooms",{...guest,view,avatar:start,action:"join",code,nickname:"동승 점검"});
  const sync=(user,avatar,bike)=>post("room",{room,...user,avatar,view,bike});
  const member=(data,user)=>data.walkers.find(p=>p.id===user.id).avatar;
  assert.equal((await sync(driver,start,{action:"take",dock:to.id})).transport.bike,"unavailable");
  assert.equal((await sync(driver,start,{action:"take",dock:from.id})).transport.bike,"taken");
  const id="f".repeat(32);
  assert.equal((await sync(guest,start,{action:"requestRide",id,driver:driver.id})).transport.bike,"requested");
  const consent=await sync(driver,start,{action:"acceptRide",id});
  assert.equal(consent.transport.bike,"accepted");
  assert.equal(member(consent,guest).bikeRide.driver,driver.id);
  const parked=await sync(driver,stop,{action:"park"});
  assert.equal(parked.transport.bike,"parked");
  const rider=member(parked,guest),rear=bikePassengerPose(stop);
  assert.equal(rider.bikeRide,undefined);
  assert.ok(Math.hypot(rider.x-rear.x,rider.y-rear.y)<.01);
  assert.ok(Math.hypot(rider.x-stop.x,rider.y-stop.y)<1);
  assert.equal((await sync(driver,stop,{action:"mount"})).transport.bike,"mounted");
  const returned=await sync(driver,end,{action:"return",dock:to.id});
  assert.equal(returned.transport.bike,"returned");assert.equal(member(returned,driver).bike,undefined);
  console.log("Daegu:",docks.length,"rack approaches,",docks.length*(docks.length-1),"routes, obstacles, room rental, tandem ride, parked passenger landing, remount and cross-dock return passed.");
}finally{client.close();}
