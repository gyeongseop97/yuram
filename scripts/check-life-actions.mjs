import assert from "node:assert/strict";
import {createClient} from "@libsql/client";
import {initializeDatabase} from "../database/initialize.mjs";
import {adaptDatabase} from "../server/database.mjs";
import {getRoomWeather} from "../server/room-weather.mjs";
import {api} from "../room.mjs";
import {BUDDY_ACTIONS,canBuddy,pairDuration,isCarry} from "../public/social-events.js";
import {poseBuddies,eyeContact,stereoPosition} from "../public/life-actions.js";
import {strideSlope} from "../public/life-weather.js";
import {handPosition} from "../public/people.js";
import {gestureAt} from "../public/avatar-gestures.js";

const client=createClient({url:"file::memory:"}),db=adaptDatabase(client);
const room="1".repeat(32),key="f".repeat(32),ids=["a","b","c"].map(s=>s.repeat(32));
const [first,second,third]=ids,view={pan:0,tilt:0,zoom:0};
let now=Date.UTC(2026,1,26),index=0;
const time=Date.now;Date.now=()=>now;
const tag=prefix=>prefix+"-"+(++index).toString(16).padStart(32,"0");
const actors=Object.fromEntries(ids.map((id,i)=>[id,{x:300+.63*i,y:225,heading:0,kissReady:true,buddyReady:true}]));
const [a,b]=ids.map(id=>actors[id]);
async function update(id,changes={},status=200){
  const body={room,id,key,avatar:actors[id],view,...changes};
  const response=await api(new Request("http://localhost/api/room",{method:"POST",body:JSON.stringify(body)}),{DB:db});
  const data=await response.json();
  assert.equal(response.status,status,JSON.stringify(data));
  return data;
}
const offer=(id,target=second)=>update(first,{clink:{action:"invite",id,target}});
const answer=(id,action="accept",actor=second)=>update(actor,{clink:{action,id}});
try{
  await initializeDatabase(client);
  await getRoomWeather(db,now,async()=>new Response(null,{status:503}));
  await db.prepare("INSERT INTO rooms(id,code,created) VALUES(?,?,?)").bind(room,"LIFETEST",now).all();
  for(const id of ids)await db.prepare("INSERT INTO walkers(room,id,player_key,avatar,view,updated) VALUES(?,?,?,?,'{}',?)")
    .bind(room,id,key,JSON.stringify(actors[id]),now).all();
  for(const kind of Object.keys(BUDDY_ACTIONS)){
    const id=tag(kind);
    await update(second);
    assert.equal((await offer(id)).social.clink,"invited");
    assert.equal((await answer(id,"accept",third)).social.clink,"unavailable");
    const result=await answer(id);
    assert.equal(result.social.clink,"accepted");
    const event=result.clinks.find(c=>c.id===id);
    assert.equal(event.endsAt-event.startedAt,pairDuration(id));
    assert.deepEqual((await update(first)).clinks.find(c=>c.id===id),event);
    const leader={...a},companion={...b},clock=event.startedAt+910;
    poseBuddies(leader,companion,event,clock);
    assert.equal(leader.buddy.side,-companion.buddy.side);
    assert.equal(leader.buddy.weight,1);
    assert.equal(leader.buddy.kind,kind);
    const facing=kind==="five"||kind==="hug";
    assert.equal(leader.heading,facing?90:0);
    assert.equal(companion.heading,facing?270:0);
    if(kind==="duet"){
      assert.equal(gestureAt(leader,clock).kind,"dance");
      assert.deepEqual(gestureAt(leader,clock),gestureAt(companion,clock));
    }
    now=event.endsAt+200;
  }
  assert.equal(canBuddy(a,now),true);
  const declined=tag("five");
  assert.equal((await offer(declined)).social.clink,"invited");
  assert.equal((await answer(declined,"decline")).social.clink,"declined");
  assert.equal((await answer(declined)).social.clink,"unavailable");
  b.umbrella=true;
  await update(second);
  assert(!canBuddy(b,now));
  assert.equal((await offer(tag("five"))).social.clink,"unavailable");
  b.umbrella=false;
  const carry=tag("carry");
  const carryRequest={action:"offer",id:carry,peer:second,side:1};
  assert.equal((await update(first,{hand:carryRequest})).handholds.length,0);
  await update(second);
  const pending=(await update(first,{hand:carryRequest})).handholds[0];
  assert(isCarry(pending));assert(!pending.active);
  const accept={action:"accept",id:carry,side:1};
  assert(!(await update(third,{hand:accept})).handholds[0].active);
  assert((await update(second,{hand:accept})).handholds[0].active);
  assert.equal((await offer(tag("duet"))).social.clink,"unavailable");
  assert.equal((await update(second,{hand:{id:carry,action:"release"}})).handholds.length,0);
  assert.equal(handPosition(a,0).y,a.y+.33);
  await update(first,{hand:{...carryRequest,kind:"umbrella"}},400);
  await update(first,{clink:{id:tag("unsupported"),target:second,action:"invite"}},400);
  assert.equal((await offer(tag("kiss"))).social.clink,"invited");
  assert.equal(stereoPosition(b,a,90).toFixed(2),"0.00");
  assert(stereoPosition(b,a,0)>0&&stereoPosition(b,a,180)<0);
  const near={x:a.x+.5,y:a.y-1};
  assert(eyeContact(a,a,[a,near])<0);
  assert.equal(eyeContact(a,a,[a,{x:a.x,y:a.y+1}]),0);
  const walker={...a,stepping:true};
  const slope=strideSlope(walker,{},point=>(a.y-point.y)*.28,0,0);
  assert(Math.abs(slope-.28)<1e-6);
  assert.equal(strideSlope(walker,{},point=>point.y>a.y?2:0,0,0),0);
  console.log("Shared poses, consent, expiry, carry/release, gaze, stereo and slope checks passed.");
}finally{
  Date.now=time;
  client.close();
}
