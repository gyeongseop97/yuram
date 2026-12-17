import assert from "node:assert/strict";
import {createClient} from "@libsql/client";
import {initializeDatabase} from "../database/initialize.mjs";
import {adaptDatabase} from "../server/database.mjs";
import {economyRequest} from "../server/economy.mjs";
import {streetCounters} from "../public/street-stands.js";
import {coastCounters} from "../public/coast-shops.js";
import {marketCounters} from "../public/gyeongju-market.js";
import {railCounters,plazaCafe} from "../public/rail-station-layout.js";
import {regionalStations} from "../public/regional-stands.js";
import {initialCash,fishPrice,shopPrice} from "../public/economy.js";
import {fishSpecies} from "../public/sea-fishing.js";
import {specialties,quote,cargoValue} from "../public/economy-trade.js";
import {jobTarget} from "../public/economy-jobs.js";
const client=createClient({url:"file::memory:"});
await initializeDatabase(client);
const db=adaptDatabase(client);
const room="a".repeat(32),id="b".repeat(32),key="c".repeat(32),secret="d".repeat(32);
const token=()=>crypto.randomUUID().replaceAll("-","");
let now=1700000000000,revision=0;
const coffee=streetCounters.find(c=>c.kind==="coffee");
const player={x:coffee.x,y:coffee.y,bag:[]};
async function position(avatar){
  await db.prepare("INSERT OR REPLACE INTO walkers(room,id,player_key,avatar,view,updated) VALUES(?,?,?,?,?,?)")
    .bind(room,id,key,JSON.stringify(avatar),"{}",now).all();
}
const read=async()=>JSON.parse((await db.prepare("SELECT avatar FROM walkers WHERE room=? AND id=?").bind(room,id).all()).results[0].avatar);
async function call(cmd,overrides={},playerKey=key){
  const result=await economyRequest(db,{room,id,key:playerKey,economy:{secret,request:token(),revision,cmd,...overrides}},now);
  const data=await result.json();
  if(data.state&&playerKey===key)revision=data.revision;
  return data;
}
async function ok(cmd,extra){
  const data=await call(cmd,extra);assert(!data.error,data.error);
  const s=data.state;assert.ok(s.cash>=0&&s.bank>=0);assert.equal(s.history[0].balance,s.cash);
  return s;
}
try{
  await position(player);
  assert.ok((await call({type:"read"},{},token())).error);
  const start=await ok({type:"read"});
  assert.equal(start.cash,initialCash);
  const before=revision,request=token(),deposit={type:"deposit",amount:3000};
  const moved=await ok(deposit,{request});
  assert.equal(moved.bank,3000);
  assert.deepEqual(await ok(deposit,{request,revision:before}),moved);
  assert.ok((await call(deposit,{revision:before})).error);
  for(const amount of [-1500,0,0.01,3001,"10",NaN]){
    assert((await call({type:"withdraw",amount})).error);
  }
  assert.equal((await ok({type:"withdraw",amount:3000})).cash,initialCash);
  const concurrent=await Promise.all([call(deposit),call(deposit)]);
  assert.equal(concurrent.filter(r=>!r.error).length,1);
  assert.equal((await ok({type:"read"})).bank,3000);
  for(const c of [...streetCounters,...coastCounters,...marketCounters,...railCounters,...regionalStations,plazaCafe]){
    for(const k of c.stock??[c.kind])assert(shopPrice(k)>0,k);
  }
  assert.ok((await call({type:"buy",kind:"stationBurger",qty:1})).error);
  assert.ok((await call({type:"buy",kind:"coffee",qty:-1})).error);
  const buy={type:"buy",kind:"coffee",qty:1,unit:0},receipt=token();
  const bought=await ok(buy,{request:receipt});
  assert.equal(bought.cash,initialCash-3000-shopPrice("coffee"));
  assert.equal((await read()).item.kind,"coffee");
  assert.equal((await read()).bagClaim,receipt);
  await ok(buy,{request:receipt});
  assert.equal((await read()).secondItem,undefined);
  const full={kind:"coffee",remaining:3,started:0};
  await position({...player,item:full,secondItem:full,bag:Array(15).fill(full)});
  assert.ok((await call(buy)).error);
  assert.equal((await ok({type:"read"})).cash,bought.cash);
  await position(player);
  const accepted=await ok({type:"jobAccept",id:"latte"});
  const picked=await ok(jobTarget(accepted,"seoul",now).command);
  now+=12000;
  const target=jobTarget(picked,"seoul",now);
  assert((await call(target.command)).error);
  await position({x:target.x,y:target.y});
  const done=await ok(target.command);
  assert.equal(done.job,null);assert(done.cash>bought.cash);
  assert((await call(target.command)).error);
  const opened=await ok({type:"stallOpen"});
  assert.equal(opened.cash,done.cash-15000);
  const item=specialties.find(t=>t.origin==="seoul");
  const trade=await ok({type:"tradeBuy",kind:item.kind,qty:1,unit:quote(item,"seoul",now)});
  assert.equal(trade.cargo.length,1);
  now+=300000;
  const sea={x:10012,y:5990,secondItem:{kind:"fishingRod",remaining:1,started:0}};
  await position(sea);
  const back=await ok({type:"read"});
  assert.ok(back.stalls.seoul.sold>0&&back.cash>trade.cash);
  const lot=back.cargo[0],sale=cargoValue(lot,"pohang",now);
  assert.equal((await ok({type:"tradeSell",id:lot.id,unit:sale.unit})).cash,back.cash+sale.total);
  assert((await call({type:"catch",at:now})).error);
  for(const f of fishSpecies)assert(fishPrice({name:f.name,size:f.max})>fishPrice({name:f.name,size:f.min}));
  await position({...sea,fishing:{at:now,species:"방어",size:120,phase:"caught"}});
  const caught=await ok({type:"catch",at:now});
  assert.equal(caught.fish.length,1);
  assert((await call({type:"catch",at:now})).error);
  const sold=await ok({type:"sellFish",at:"all"});
  assert.equal(sold.cash,caught.cash+fishPrice(caught.fish[0]));
  assert((await call({type:"sellFish",at:"all"})).error);
  assert.equal((await ok({type:"read"})).cash,sold.cash);
  console.log("Economy DB: private access, retries, concurrent payments, purchases, jobs, passive sales, travel, catch receipts and prices passed.");
}finally{client.close();}
