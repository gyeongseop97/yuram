import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {randomUUID} from "node:crypto";
import {createClient} from "@libsql/client";
import {adaptDatabase} from "../server/database.mjs";
import {bungeoStatements,ensureBungeoTables,selectBungeo,bungeoPayload} from "../server/bungeo.mjs";
import {bakingSale} from "../server/economy-baking.mjs";
import {economyRequest} from "../server/economy.mjs";
import {BUNGEO_STALL as stall} from "../public/bungeo-data.js";
import {shopPrice} from "../public/economy.js";

const client=createClient({url:"file::memory:"}),db=adaptDatabase(client);
const token=()=>randomUUID().replaceAll("-","");
const room=token(),id=token(),key=token(),secret=token(),now=Date.now(),order=token();
const request=token(),other=token(),price=shopPrice("bungeoppang");
const exec=(sql,...args)=>db.prepare(sql).bind(...args).all();
const row=async(...args)=>(await exec(...args)).results[0];
const actor={room,id,key,now,online:now-60000,stall};
async function serve(){
  const ctx={...actor,bungeo:{action:"serveOrder",stall:stall.id,order,id:request}};
  const result=await db.batch([...bungeoStatements(db,ctx),selectBungeo(db,ctx)]);
  return bungeoPayload(result.at(-1).results[0],ctx);
}
async function wallet(cmd,revision=0,trace=token()){
  const response=await economyRequest(db,{room,id,key,economy:{secret,cmd,request:trace,revision}},now+8000);
  return response.json();
}
try{
  const schema=await readFile(new URL("../database/schema.sql",import.meta.url),"utf8");
  await exec(schema.match(/CREATE TABLE IF NOT EXISTS travel_accounts[^;]+/)[0]);
  // Simulate a room created before the unpaid receipt field existed.
  await exec("CREATE TABLE bungeo_requests(room TEXT,player TEXT,request TEXT,at INTEGER,quality TEXT,slot TEXT,PRIMARY KEY(room,player,request))");
  await exec("INSERT INTO bungeo_requests VALUES(?,?,?,?,NULL,NULL)",room,id,other,now);
  await ensureBungeoTables(db);
  await exec("CREATE TABLE walkers(room TEXT,id TEXT,player_key TEXT,updated INTEGER,avatar TEXT)");
  await exec("INSERT INTO walkers VALUES(?,?,?,?,?)",room,id,key,now,JSON.stringify({x:stall.x,y:stall.y}));
  await exec("INSERT INTO bungeo_orders(room,id,customer,quantity,spawned,accepted) VALUES(?,?,1,2,?,?)",room,order,now-14000,now-5000);
  await exec("INSERT INTO bungeo_rack VALUES(?,?,?), (?,?,?)",room,token(),"bungeoppang",room,token(),"bungeoppangBurnt");
  assert.equal((await serve()).bungeoResult.accepted,false);
  assert.equal((await row("SELECT COUNT(*) n FROM bungeo_requests WHERE request=?",request)).n,0);
  await exec("INSERT INTO bungeo_rack VALUES(?,?,?)",room,token(),"bungeoppangCustard");
  for(let attempt=0;attempt<2;attempt++){
    const result=await serve();
    assert.equal(result.bungeoResult.accepted,true);
    assert.equal(result.bungeoOrder.totalSold,2);
    assert.equal(result.bungeoOrder.phase,"complete");
    assert.equal((await row("SELECT COUNT(*) n FROM bungeo_rack")).n,1);
  }
  // New customer, new quantity. The previous sale remains payable for two.
  await exec("UPDATE bungeo_orders SET id=?,quantity=1,completed=NULL",token());
  const claim={room,id,now,request,credit:()=>assert.fail("unexpected payment")};
  for(const invalid of [{id:token()},{room:token()},{request:other},{request:token()},{now:now+300001}]){
    await assert.rejects(bakingSale(db,{...claim,...invalid}),/판매/);
  }
  const before=await wallet({type:"read"});
  const cash=before.state.cash,cmd={type:"baking",request,amount:999999,qty:99};
  // Another ledger write wins the race. Losing that race cannot burn the receipt.
  const pending=await bakingSale(db,{...claim,credit:amount=>assert.equal(amount,2*price)});
  await db.batch([db.prepare("UPDATE travel_accounts SET revision=revision+1 WHERE revision=-1"+pending.match).bind(...pending.args),pending.consume]);
  const trace=token();
  const sold=await wallet(cmd,before.revision,trace);
  assert.equal(sold.error,undefined,sold.error);
  assert.equal(sold.state.cash,cash+2*price);
  assert.equal(sold.state.history[0].amount,2*price);
  assert.equal((await wallet(cmd,before.revision,trace)).state.cash,sold.state.cash);
  const repeat=await wallet(cmd,sold.revision);
  assert.match(repeat.error,/정산/);
  assert.equal(repeat.state.cash,sold.state.cash);
  assert.equal((await row("SELECT unpaid_qty FROM bungeo_requests WHERE request=?",request)).unpaid_qty,null);
  console.log("Cooking receipt migration, stock, failed serves, seller identity, race and single payout passed.");
}finally{client.close();}
