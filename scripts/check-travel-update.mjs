import assert from "node:assert/strict";
import {createClient} from "@libsql/client";
import {adaptDatabase} from "../server/database.mjs";
import {getRoomWeather} from "../server/room-weather.mjs";
import {bindPhotoMode} from "../public/photo-mode.js";
import {replyToWave} from "../public/resident-greeting.js";

const now=Date.parse("2026-05-15T03:00:00Z"),client=createClient({url:"file::memory:"});
const db=adaptDatabase(client),cities=["seoul","pohang","gyeongju","daegu"];
const urls=new Set();
let calls=0;
async function request(url){
  ++calls;
  const lon=url.searchParams.get("longitude");
  urls.add(lon);
  const current={time:now/1000,weather_code:lon==="129.37"?61:0,cloud_cover:0};
  return {ok:true,json:async()=>({current})};
}
try{
  for(const city of cities){
    const [a,b]=await Promise.all([0,600].map(delay=>getRoomWeather(db,now+delay,request,city)));
    assert.deepEqual(a,b);
    assert.equal(a.weather,city==="pohang"?"rain":"clear");
    assert.equal(a.validFrom,now);
  }
  await getRoomWeather(db,now,request,"unknown");
  assert.equal(calls,4);
  assert.equal(urls.size,4);
  const cached=await getRoomWeather(adaptDatabase(client),now,request,"pohang");
  assert.equal(cached.weather,"rain");
  assert.equal(calls,4);
}finally{client.close()}

const resident={},wave={id:"friend",wave:now,x:312,y:227};
const pose=()=>({x:312,y:228,heading:0});
replyToWave(resident,pose(),[wave],now+500);
replyToWave(resident,pose(),[],now+62000);
const returned=pose();
replyToWave(resident,returned,[wave],now+70000);
replyToWave(resident,returned,[wave],now+70500);
assert.equal(returned.gesture?.kind,"wave");

const buttons=new Map();
const panel={ownerDocument:{getElementById(id){
  if(!buttons.has(id))buttons.set(id,new EventTarget());
  return buttons.get(id);
}}};
let clock=now;
const frames=[];
const photo=bindPhotoMode(panel,{getAvatar:pose,getClock:()=>clock,getView:()=>({pan:0}),canMove:()=>true,
  onOpen(){},onClose(){},onCapture(s){s.frames.push(s.shootAt);frames.push(s.frames)}});
const trigger=()=>buttons.get("photo-four").dispatchEvent(new Event("click"));
photo.open();trigger();photo.update(clock+=1601);photo.close();
photo.update(clock+=1601);assert.equal(frames.length,1);
photo.open();trigger();trigger();
for(let i=0;i<6;i++)photo.update(clock+=1601);
assert.equal(frames.length,5);
assert.equal(frames[0].length,1);
assert.equal(frames[4].length,4);