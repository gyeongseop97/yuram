import assert from "node:assert/strict";
import {createClient} from "@libsql/client";
import {initializeDatabase} from "../database/initialize.mjs";
import {adaptDatabase} from "../server/database.mjs";
import {accountId} from "../server/economy.mjs";
import {getRoomWeather} from "../server/room-weather.mjs";
import {homeSites} from "../public/economy-trade.js";
import {defaultLayout} from "../public/home-layout.js";
import {api} from "../room.mjs";

const token=()=>crypto.randomUUID().replaceAll("-","");
const client=createClient({url:"file::memory:"});
const db=adaptDatabase(client),view={pan:0,tilt:5,zoom:0};
const realTime=Date.now;
let now=Date.UTC(2026,5,8);
Date.now=()=>now;
async function send(body,status=200,path="room"){
  const res=await api(new Request("https://local.test/api/"+path,{method:"POST",body:JSON.stringify(body)}),{DB:db});
  const data=await res.json();
  assert.equal(res.status,status,JSON.stringify(data));
  if(status===200)assert.ok(!data.error,data.error);
  return data;
}
async function join(nickname,code,city="seoul"){
  const id=token(),key=token(),avatar={...homeSites[city],character:"woman",bag:[]};
  const {room,code:invite}=await send({id,key,nickname,avatar,view,action:code?"join":"create",code},200,"rooms");
  return {room,id,key,code:invite};
}
const visit=(p,homeVisit,status)=>send({...p,homeVisit},status);
const pose={x:1,z:1,heading:180,moving:false,seat:null};
const tick=(p,body={},status)=>visit(p,{type:"sync",pose,...body},status);
const accept=(p,token,status)=>visit(p,{type:"accept",token},status);
const ask=async(p,target)=>{
  await visit(p,{type:"invite",target:target.id});
  const {homeInvite}=await send(target);
  assert.equal(homeInvite.from,p.id);assert(homeInvite.expires>now);
  return homeInvite.token;
};
const secret=token(),city="seoul",enter={type:"enter",secret,city};
let revision=0;
async function trade(p,cmd){
  const result=await send({...p,economy:{secret,revision,request:token(),cmd}});
  revision=result.revision;
  return result.state.homes[city];
}

try{
  await initializeDatabase(client);
  await getRoomWeather(db,now,async()=>new Response(null,{status:503}));
  const owner=await join("여름"),guest=await join("바다",owner.code,"pohang"),other=await join("별",owner.code);
  const remote=await join("여행");
  await trade(owner,{type:"read"});
  await visit(owner,enter,403);
  await db.prepare("UPDATE travel_accounts SET snapshot=json_set(snapshot,'$.cash',500000) WHERE owner=?")
    .bind(await accountId(secret)).all();
  const home=await trade(owner,{type:"homeBuy",city});
  await visit(guest,enter,403);
  await visit(owner,{...enter,secret:token()},403);
  await visit({...owner,key:token()},enter,403);
  const welcome=await visit(owner,enter);
  assert.deepEqual(welcome.home,home);
  assert.equal(welcome.host,owner.id);
  assert.equal(welcome.walkers.length,1);
  await visit(owner,{type:"invite",target:remote.id},409);
  await visit(owner,{type:"invite",target:owner.id},400);
  const first=await ask(owner,guest);
  assert.equal((await send(other)).homeInvite,undefined);
  assert.equal((await send(other)).walkers.find(w=>w.id===owner.id).insideHome,true);
  assert(!JSON.stringify(await send(other)).includes(first));
  await accept(other,first,409);
  await accept({...guest,key:token()},first,409);
  await visit(guest,{type:"decline",token:first});
  await accept(guest,first,409);
  const invite=await ask(owner,guest);
  const inside=await accept(guest,invite);
  assert.equal(inside.walkers.length,2);
  assert.equal(inside.city,"seoul");
  const profile=inside.walkers.find(w=>w.id===owner.id);
  assert.equal(profile.nickname,"여름");assert(profile.coat);
  assert.equal(profile.avatar.character,"woman");assert.equal(profile.avatar.bag,undefined);
  for(const hidden of ["cash","history",secret,owner.key,await accountId(secret)])assert(!JSON.stringify(inside).includes(hidden));
  assert.equal((await send(guest)).homeInvite,undefined);
  await accept(guest,invite,409);
  await visit(guest,{type:"invite",target:other.id},409);
  await tick(guest,{pose:{...pose,x:6}},400);
  await tick(guest,{chat:{id:token(),text:" ".repeat(30)}},400);
  await tick({...guest,key:token()},{},409);
  const chat={id:token(),text:"안녕, 집이 예쁘다!"};
  now+=100;
  await tick(guest,{pose:{...pose,heading:450,moving:true},chat});
  const moved=(await tick(owner)).walkers.find(w=>w.id===guest.id);
  assert.equal(moved.pose.heading,90);assert(moved.pose.moving);
  assert.deepEqual(moved.chat,{...chat,at:now});
  assert(!JSON.stringify(await send(other)).includes(chat.text));
  assert((await tick(other,{},409)).closed);
  const chair={...pose,seat:"left"};
  const seatRace=await Promise.all([owner,guest].map(p=>tick(p,{pose:chair})));
  assert.equal(seatRace.filter(r=>r.seatTaken).length,1);

  const resting={...pose,seat:"bed-left"};
  const sleeping=await Promise.all([owner,guest].map(p=>tick(p,{pose:resting})));
  assert.equal(sleeping.filter(r=>r.seatTaken).length,1);
  await tick(owner);await tick(guest);
  const armchair={...pose,seat:"chair"};
  assert((await tick(owner,{pose:armchair})).seatTaken);
  await trade(owner,{type:"homeFurnish",city,kind:"chair"});
  assert(!(await tick(guest,{pose:armchair})).seatTaken);
  assert((await tick(owner,{pose:armchair})).seatTaken);
  assert((await tick(guest,{lampOn:true})).lampOn);
  assert((await tick(owner,{pose:{...pose,x:2}})).lampOn);
  assert(!(await tick(owner,{lampOn:false})).lampOn);
  assert(!(await tick(guest)).lampOn);
  await tick(guest,{lampOn:"on"},400);
  await tick(owner,{party:"yes"},400);
  assert.equal((await tick(guest,{party:true})).partyAt,0);
  const partyAt=(await tick(owner,{party:true})).partyAt;
  assert(partyAt>0);
  assert.equal((await tick(guest,{party:false})).partyAt,partyAt);
  assert.equal((await tick(owner,{pose:{...pose,x:1}})).partyAt,partyAt);
  await tick(owner,{party:false});
  assert.equal((await tick(guest)).partyAt,0);
  const purchased=await trade(owner,{type:"homeFurnish",city,kind:"plant"});
  const layout=defaultLayout(purchased);
  layout.find(p=>p.kind==="plant").z=0;
  const arranged=await trade(owner,{type:"homeLayout",city,layout});
  now+=6100;
  const after=await tick(guest);
  assert.deepEqual(after.home,arranged);
  assert(!after.walkers.some(w=>w.chat));
  await visit({...owner,key:token()},{type:"exit"});
  assert.equal((await tick(owner)).walkers.length,2);
  await visit(guest,{type:"exit"});
  assert.equal((await tick(owner)).walkers.length,1);
  assert.equal((await send(guest)).walkers.find(w=>w.id===guest.id).insideHome,undefined);
  const stale=await ask(owner,guest);
  await visit(owner,{type:"exit"});
  assert.deepEqual((await visit(owner,enter)).home,arranged);
  await accept(guest,stale,409);
  await accept(guest,await ask(owner,guest));
  await send({...owner,leave:true});
  assert((await tick(guest,{},409)).closed);

  // A lost host cannot be kept alive by an active guest.
  const next=await join("가을",guest.code);
  await visit(next,enter);
  await accept(guest,await ask(next,guest));
  const abandoned=await ask(next,other);
  now+=19000;
  await send({...guest,avatar:homeSites.pohang,view});
  assert((await tick(guest,{},409)).closed);
  await send({...other,avatar:homeSites.seoul,view});
  await accept(other,abandoned,409);
  console.log("Home visits: ownership, private invites, cross-city movement, chat, seat contention, furniture, exit and disconnect passed.");
}finally{Date.now=realTime;client.close();}
