import assert from "node:assert/strict";
import {createClient} from "@libsql/client";
import {initializeDatabase} from "../database/initialize.mjs";
import {adaptDatabase} from "../server/database.mjs";
import {getRoomWeather} from "../server/room-weather.mjs";
import {api} from "../room.mjs";
import {economyRequest} from "../server/economy.mjs";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";
import {daeguWalkable,benches,roads} from "../public/daegu-layout.js";
import {venueBenches} from "../public/daegu-venue.js";
import {route} from "../public/daegu-path.js";
import {carFits,driveCar,carExit} from "../public/daegu-car-motion.js";
import {carSpecs,carRentals} from "../public/daegu-car.js";
import {drivingRoute} from "../public/daegu-navigation.js";
import {surfaceAt} from "../public/daegu-art-grid.js";
import {counters,travelDistricts,coastName,enteringBikeInterior} from "../public/daegu-region.js";
import {riverHire} from "../public/daegu-river.js";
import {riverCafe,cafeCounter,cafeEntrance,cafeBarista,cafeInside,cafePoint,riverCafeBenches} from "../public/daegu-river-cafe.js";

const floor=surfaceAt(riverCafe.x,riverCafe.z)+.04,seats=riverCafeBenches(floor);
assert(counters.includes(cafeCounter));
assert(travelDistricts["강정보"].includes(cafeEntrance));
assert.equal(coastName(cafeCounter),riverCafe.name);
assert(enteringBikeInterior(cafeEntrance,cafeCounter));
assert(daeguWalkable(cafeBarista));
assert(carFits({...cafePoint(16,0),heading:270,model:"mini"}));
assert(!carFits({...cafePoint(8,0),heading:270,model:"mini"}));
for(let i=-10;i<=10;i+=.25){
  for(const s of [-1,1])assert(!daeguWalkable(cafePoint(i,7*s)));
  if(Math.abs(i)<=7){
    assert(!daeguWalkable(cafePoint(-10,i)));
    assert.equal(daeguWalkable(cafePoint(10,i)),Math.abs(i)<1.16);
  }
}
function walk(a,b){
  const path=route(a,b);
  assert(path?.length);
  const end=path.at(-1);
  assert(Math.hypot(end.x-b.x,end.y-b.y)<.3);
  for(const p of path)assert(daeguWalkable(localDaegu(p)));
}
walk(daeguPoint(riverHire),cafeEntrance);
walk(cafeEntrance,cafeCounter);
// Drive into the court from Gangjeongbon-gil with actual wheel, accelerator
// and brake input. Check all eight striped bays and on-foot access as well.
const entry=roads.find(r=>r.forecourt&&r.name==="물결창 주차장").points[0];
const rental=daeguPoint(carRentals.find(r=>r.place==="gangjeong"));
for(const [a,b] of [[rental,cafeEntrance],[cafeEntrance,rental]]){
  const path=drivingRoute(a,b).map(localDaegu);
  assert(path.some(p=>Math.hypot(p.x-entry.x,p.z-entry.z)<.1));
}
for(const [model,spec] of Object.entries(carSpecs)){
  const car={...entry,model,heading:180,speed:2.7,steer:0};
  const target=cafePoint(15.565,-3.105);
  for(let i=0;i<900;i++){
    const turn=car.z>=target.z-spec.axle/.695&&car.heading<268?1:0;
    // At 2.8 m/s, braking half a metre out centres even the longest car.
    const brake=car.x-target.x<.48;
    const throttle=brake?0:Math.max(0,Math.min(1,(2.8-car.speed)*1.4));
    driveCar(car,1/60,throttle,turn,brake);
    assert(!car.hit,model+" hit an obstacle");
    if(brake&&Math.abs(car.speed)<.005)break;
  }
  assert(Math.abs(car.heading-270)<2&&Math.abs(car.speed)<.005);
  assert(Math.abs(car.x-target.x)+spec.length*.5<2.615);
  assert(Math.abs(car.z-target.z)+spec.width*.5<1.385);
  walk(daeguPoint(carExit(car)),cafeCounter);
  for(let i=0;i<8;i++){
    const bay={...cafePoint(i<4?15.565:26.465,-11.415+i%4*2.77),heading:i<4?270:90,model};
    assert(carFits(bay)&&carExit(bay));
  }
}
const cars=Object.keys(carSpecs).length;
console.log("Gangjeongbon-gil navigation in both directions,",cars,"parking maneuvers and",cars*8,"bay checks passed.");
for(const table of seats){
  assert(!table.entered(cafeEntrance));
  assert(table.entered(cafeCounter));
  assert(!daeguWalkable(localDaegu(table)));
  assert.deepEqual(table.slots.map(s=>s.heading),[180,0]);
  for(const s of table.slots){
    const p=localDaegu(s.approach);
    assert(cafeInside(p)&&daeguWalkable(p));
    assert(Math.abs(surfaceAt(p.x,p.z)+.04-s.cafeFloor)<.03);
    assert(Math.abs(s.top-floor-.46)<1e-6);
    walk(cafeCounter,s.approach);walk(s.approach,cafeEntrance);
  }
}

const token=()=>crypto.randomUUID().replaceAll("-","");
const client=createClient({url:"file::memory:"}),DB=adaptDatabase(client);
const host={id:token(),key:token()},guest={id:token(),key:token()};
const view={pan:0,tilt:0,zoom:0},at=p=>({x:p.x,y:p.y,heading:0});
const post=async(path,body)=>{
  const reply=await api(new Request("http://localhost/api/"+path,{method:"POST",body:JSON.stringify({...body,view})}),{DB});
  const data=await reply.json();assert.equal(reply.status,200,JSON.stringify(data));return data;
};
try{
  await initializeDatabase(client);
  await getRoomWeather(DB,Date.now(),async()=>new Response(null,{status:503}));
  const {room,code}=await post("rooms",{...host,avatar:at(cafeCounter),action:"create",nickname:"창가"});
  await post("rooms",{...guest,code,avatar:at(cafeCounter),action:"join",nickname:"강변"});
  const secret=token();let revision=0;
  for(const cmd of [{type:"read"},...cafeCounter.stock.map(kind=>({type:"buy",kind,qty:1}))]){
    const response=await economyRequest(DB,{room,...host,economy:{request:token(),secret,revision,cmd}},Date.now());
    const data=await response.json();assert(!data.error,data.error);revision=data.revision;
  }
  const seat=benches.length+venueBenches.length;
  for(const [side,who] of [host,guest].entries()){
    const avatar={...at(seats[0].slots[side].approach),seat,seatSide:side};
    const data=await post("room",{room,...who,avatar});
    const confirmed=data.walkers.find(p=>p.id===who.id).avatar;
    assert.equal(confirmed.seat,seat);assert.equal(confirmed.seatSide,side);
  }
  console.log("Riverside café: curb, door, counter, four purchases, eight chairs and multiplayer seating passed.");
}finally{client.close();}
