import assert from "node:assert/strict";
import {createClient} from "@libsql/client";
import {initializeDatabase} from "../database/initialize.mjs";
import {adaptDatabase} from "../server/database.mjs";
import {economyRequest} from "../server/economy.mjs";
import {assignedCars,duties,validDriveFields,sameConvoy,convoyRoute,dutyCommand} from "../public/drive-contracts.js";
import {garageOrder,listPrice,paints} from "../public/drive-garage.js";
import {riverAudience,riverMic,songLength} from "../public/river-busking.js";
import {initialCash} from "../public/economy.js";
import {daeguPoint} from "../public/region-coordinates.js";
import {carRentals,carSpecs} from "../public/daegu-car.js";
import {thumbnail} from "../public/daegu-car-choice.js";

let now=1776500000000;
const token=()=>crypto.randomUUID().replaceAll("-","");
const lot=daeguPoint(carRentals[0]);
const convoy={leader:token(),start:now,to:convoyRoute(lot,now)};
assert(validDriveFields({convoy}));
assert(!validDriveFields({convoy:{...convoy,to:{...convoy.to,x:NaN}}}));
assert(sameConvoy(convoy,{leader:convoy.leader,start:now}));
assert(!sameConvoy(convoy,{leader:convoy.leader,start:now+1}));
assert(!validDriveFields({driveDuty:{id:"bus",step:6}}));

const garage={},order={type:"garageBuy",model:"sedan",paint:0,rim:1};
let out=0;
const ctx={position:lot,city:"daegu",debit:n=>{out+=n;}};
assert.throws(()=>garageOrder(garage,order,{...ctx,position:riverAudience}));
garageOrder(garage,order,ctx);
assert.throws(()=>garageOrder(garage,order,ctx));
assert.throws(()=>garageOrder(garage,{...order,type:"garageTune",rim:99},ctx));
garageOrder(garage,{...order,type:"garageTune",rim:2,paint:3},ctx);
assert.equal(out,listPrice.sedan+4300);
assert.deepEqual(garage.garage.sedan,{model:"sedan",paint:3,rim:2});
assert.deepEqual(Object.keys(carSpecs).sort(),Object.keys(listPrice).sort());
for(const model of ["box","coupe","mini","gt","cross"]){
  const balance=out;
  const paint=model==="gt"?8:model==="cross"?9:0;
  garageOrder(garage,{...order,model,paint},ctx);
  assert.deepEqual(garage.garage[model],{model,paint,rim:1});
  assert(validDriveFields({autoStyle:garage.garage[model]}));
  assert(!validDriveFields({autoStyle:{model,paint:paints.length,rim:1}}));
  garageOrder(garage,{type:"garageTune",model,rim:2,paint:7},ctx);
  assert.equal(out-balance,listPrice[model]+4300);
  assert.ok(thumbnail(model,"#ffce48",2).includes("#ffce48"));
  assert.deepEqual(garage.garage[model],{model,rim:2,paint:7});
}

for(const offer of duties){
  const {id,stops,pay}=offer,state={},accepted=now;
  let paid=0;
  const ride={kind:"car",model:assignedCars[id]?.model??"sedan",start:now};
  const position={...stops[0],daeguRide:ride};
  const apply=(type,step)=>dutyCommand(state,{type,id,step,accepted},{city:"daegu",position,now,credit:n=>{paid+=n;}});
  apply("driveTake");
  assert.throws(()=>apply("driveTake"));
  ride.driver=token();assert.throws(()=>apply("driveStep",0));delete ride.driver;
  if(assignedCars[id]){
    assert.throws(()=>apply("driveStep",0));position.assignedDrive=accepted;
  }
  position.vx=1;assert.throws(()=>apply("driveStep",0));position.vx=0;
  for(const [i,s] of stops.entries()){
    assert.equal(paid,0);
    Object.assign(position,s);
    if(i)assert.throws(()=>apply("driveStep",i));
    now=state.driverJob.ready;
    apply("driveStep",i);
    assert.throws(()=>apply("driveStep",i));
  }
  assert.equal(paid,pay);
  assert.equal(state.driverJob,undefined);
}
const client=createClient({url:"file::memory:"});
await initializeDatabase(client);
const db=adaptDatabase(client),room=token();
function actor(){
  const id=token(),key=token(),secret=token();
  let revision=0;
  async function move(p){
    await db.prepare("INSERT OR REPLACE INTO walkers(room,id,player_key,avatar,view,updated) VALUES(?,?,?,?,?,?)")
      .bind(room,id,key,JSON.stringify(p),"{}",now).all();
  }
  async function send(cmd={type:"read"},request=token()){
    const r=await (await economyRequest(db,{room,id,key,economy:{secret,cmd,request,revision}},now)).json();
    revision=r.revision??revision;
    return r;
  }
  return {id,move,send};
}
try{
  const player=actor(),artist=actor(),start=now;
  const tip={type:"buskTip",target:artist.id,start,amount:1000};
  await artist.move({...riverMic,daeguRide:{kind:"busking",start}});
  await player.move(riverAudience);
  assert.equal((await artist.send({type:"buskOpen",start})).error,undefined);
  assert((await artist.send(tip)).error);
  assert((await player.send({...tip,amount:8})).error);
  const key=token();
  assert.equal((await player.send(tip,key)).state.cash,initialCash-1000);
  assert.equal((await player.send(tip,key)).state.cash,initialCash-1000);
  assert((await player.send(tip)).error);
  assert.equal((await artist.send()).state.cash,initialCash+1000);
  const elsewhere=actor();
  await elsewhere.move(lot);
  assert((await elsewhere.send(tip)).error);
  now+=songLength+1;await elsewhere.move(riverAudience);
  assert((await elsewhere.send(tip)).error);
  await artist.move(lot);
  const saved=await artist.send(order);
  assert.equal(saved.error,undefined);
  assert.equal(saved.state.cash,initialCash+1000-listPrice.sedan);
  assert.equal((await artist.send()).state.garage.sedan.rim,1);
}finally{client.close();}
console.log("Five job itineraries, garage, convoy, atomic tips and duplicate requests passed.");
