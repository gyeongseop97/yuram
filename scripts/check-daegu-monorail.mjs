import assert from "node:assert/strict";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";
import {railStops,places} from "../public/daegu-sites.js";
import {marks,railMotion,railTrack,railDuration,sampleDaeguRide,createDaeguTravel} from "../public/daegu-travel.js";
import {stationFor,streetStops,liftPose,platformClock,eachTrain,platformX,railLocal} from "../public/daegu-railway.js";
import {route,lineOpen} from "../public/daegu-path.js";
import {daeguWalkable} from "../public/daegu-layout.js";
import {musicPoint,musicLength} from "../public/daegu-music.js";
import {carRentals} from "../public/daegu-car.js";
import {destinations} from "../public/daegu-region.js";

const stations=railStops;
assert.equal(stations.length,20);
const span=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
for(const id of stations)assert.ok(daeguWalkable(places[id]),id);
for(const r of carRentals)assert.ok(destinations.some(p=>p.id===r.id&&p.x===r.access.x&&p.y===r.access.y));
assert.ok(musicLength>=350);
for(let d=0;d<musicLength;d+=.25)for(const s of [-2,0,2])assert.ok(daeguWalkable(musicPoint(d,s)),"music "+d+" "+s);
let trips=0;
for(const [i,from] of stations.entries())for(const [j,to] of stations.entries()){
  if(i===j)continue;
  const sign=Math.sign(j-i),r={kind:"rail",from,to,start:400};
  const first=sampleDaeguRide(r,400),end=sampleDaeguRide(r,400+railDuration);
  assert.ok(first.standing&&!first.done);
  assert.ok(end.done&&end.current===to);
  const visited=[];
  for(let time=0;time<=railDuration+1e3;time+=1e3){
    const p=railMotion(from,to,time);
    if(p.standing&&p.current!==visited.at(-1))visited.push(p.current);
    if(p.done)break;
  }
  assert.deepEqual(visited,Array.from({length:Math.abs(j-i)+1},(_,k)=>stations[i+sign*k]));
  trips++;
}
for(let d=marks[0];d<marks.at(-1);d+=.8){
  const a=railTrack(d),b=railTrack(d,-1);
  assert.ok(Math.abs(span(a,b)-4.38)<1e-6);
  assert.ok(Math.abs(a.pitch)<.044&&Math.abs(b.pitch)<.044);
  assert.ok(Math.abs(Math.abs(a.heading-b.heading)-180)<.0001);
}
for(const [a,b] of [["lakeRail","suseong"],["daebong","kim"],["marketRail","seomun"],["gongdan","manpyeong"],["beommul","yongji"]]){
  const path=route(daeguPoint(places[a]),daeguPoint(places[b]));
  let prev=places[a];
  for(const step of path){
    const next=localDaegu(step);assert.ok(lineOpen(prev,next),a+" -> "+b);prev=next;
  }
  assert.ok(span(prev,places[b])<.8,a+" -> "+b);
}
// Every published street entrance must work in both directions. Sample the
// physical lift instead of just checking the start and end of each transport.
let journeys=0;
for(const e of streetStops)for(const sign of [-1,1]){
  const p=stationFor(e.id),to=stations[stations.indexOf(e.id)+sign];
  if(!to)continue;
  const r={kind:"lift",from:e.id,to,entry:e.entry,sign,start:0};
  const first=liftPose(r,0),end=liftPose(r,first.duration),stages=new Set();
  assert.ok(span(e,first)<1e-6&&Math.abs(first.h-e.h)<1e-6,e.id+" street landing");
  assert.ok(span(end,railLocal(p,platformX(sign),sign*13.46))<1e-6&&Math.abs(end.h-p.h-.08)<1e-6);
  assert.ok(first.duration>0&&end.done&&!first.done);
  let prev=first;
  for(let t=0;t<first.duration;t+=110){
    const now=liftPose(r,t),back=liftPose({...r,back:true},first.duration-t);
    assert.ok(span(now,back)<1e-6&&Math.abs(now.h-back.h)<1e-6);
    assert.ok(span(prev,now)<.79&&Math.abs(prev.h-now.h)<.94,e.id+" movement continuity");
    assert.ok(now.doors>=0&&now.doors<=1&&Number.isFinite(now.heading));
    if(Math.abs(now.h-prev.h)>.002)assert.ok(now.doors<.1&&prev.doors<.1);
    stages.add(now.stage);prev=now;
  }
  assert.ok(stages.has("upper")&&stages.has("platform"));
  if(p.entrances.length)assert.ok(stages.has("street")&&stages.has("hall"));
  journeys++;
}
assert.equal(liftPose({from:"not-a-station",sign:1,start:0},90),null);

// The visible trains must serve the same platform, direction and doors that
// the player sees. Include a server clock earlier than a reverse service.
for(const [i,id] of stations.entries())for(const sign of [-1,1]){
  if(!stations[i+sign])continue;
  let seen=0;
  for(let t=-14500;t<57000;t+=250){
    const clock=platformClock(id,sign,t);if(!clock.open)continue;
    const trains=[];
    eachTrain(t,q=>{if(q.standing&&q.current===id&&q.sign===sign)trains.push(q);});
    assert.equal(trains.length,1,id+" scheduled train");
    assert.ok(trains[0].doors>=.95&&Math.abs(trains[0].d-marks[i])<.01,id+" train doors");
    seen++;
  }
  assert.ok(seen>0,id+" service");
}

// Drive the controls as a player. No pose writes between entering the first
// lift and returning to the street, including in the concourse and cabin.
const buttons=new Map(),people=new Map();
let now=100000,pan=0;
const bar={append(b){buttons.set(b.id,b);}};
globalThis.document={createElement:()=>({dataset:{}}),getElementById:()=>bar};
const me={seat:null,id:"me"};
const ctl=createDaeguTravel({me,people,movePlayerTo:p=>Object.assign(me,p),gameTime:()=>now,
  resetInput(){},focusGame(){},toast(){},session:()=>true,wakeSync(){},look(h){pan=h;},viewYaw:()=>pan});
function tick(ms=0,keys=[],thumb=[0,0]){
  now+=ms;ctl.tick(now,ms/1000,new Set(keys),thumb);ctl.update(true);
}
const button=(id="ride")=>buttons.get("daegu-"+id);
function click(id="ride"){
  const b=button(id);assert.ok(b&&!b.hidden,id+" "+ctl.title());b.onclick();tick();
}
function walkTo(u,v){
  const r=me.daeguRide;
  const dest=railLocal(stationFor(r.from),u,v);
  for(let i=0;i<240;i++){
    const here=localDaegu(me);
    if(span(dest,here)<.22)return;
    pan=Math.atan2(dest.x-here.x,here.z-dest.z)*180/Math.PI;
    tick(90,["w"]);
  }
  assert.fail(r.from+" "+r.kind+" "+r.entry+" blocked walking to "+[u,v]);
}
function lift(stage,back=false){
  click(back&&stage==="upper"?"rail-skip":"ride");
  const r=me.daeguRide;assert.equal(r.kind,"lift");
  assert.equal(r.stage,stage);assert.equal(r.back,back);
  assert.ok(button().hidden&&button("rail-skip").hidden);
  const pose=liftPose(r,now);
  tick(pose.duration/2,["w"]);
  assert.ok(span(localDaegu(me),pose)<.001);
  assert.ok(!liftPose(r,now).doors);
  tick(Math.ceil(pose.duration/2)+1);
}
// Use the actual walkway centre lines, including the narrow elevated links
// between the entrance elevators and the central hall.
function hall(id,entry,sign,back=false){
  const e=stationFor(id).entrances[entry];
  assert.equal(me.daeguRide.kind,"hall");
  const path=[[e.u,e.v-Math.sign(e.v)*3.1],[e.u,e.bridgeZ],[-2.19,e.bridgeZ],
    [-2.19,sign*16.9],[platformX(sign),sign*16.9]];
  const start=localDaegu(me);tick(3500);
  assert.ok(span(localDaegu(me),start)<.001,"no automatic walking");
  for(const point of back?path.reverse():path)walkTo(...point);
}
function enter(e,sign){
  assert.ok(!me.daeguRide);Object.assign(me,daeguPoint(e));tick();
  assert.ok(!button().hidden);assert.equal(button().textContent,"승강기 타기");
  if(e.id!=="namsan"){
    lift("street");hall(e.id,e.entry,sign);
  }
  lift("upper");
  assert.equal(me.daeguRide.kind,"platform");assert.equal(me.daeguRide.sign,sign);
  assert.ok(!button("rail-skip").hidden&&button().hidden);
}
function exit(id){
  const r=me.daeguRide;
  assert.equal(r.kind,"platform");assert.equal(r.from,id);
  const e=streetStops.find(e=>e.id===id&&e.entry===r.entry);
  assert.ok(button("rail-skip").hidden);
  walkTo(platformX(r.sign),r.sign*16.9);lift("upper",true);
  if(id!=="namsan"){hall(id,r.entry,r.sign,true);lift("street",true);}
  assert.ok(!me.daeguRide&&span(localDaegu(me),e)<.01,id+" returned to street");
}
function waitOpen(open){
  const r=me.daeguRide;assert.equal(r.kind,"platform");
  for(let i=0;i<400;i++){
    if(platformClock(r.from,r.sign,now).open===open)return;
    tick(100);
  }
  assert.fail("no train change");
}
function board(car,miss){
  const {from,sign}=me.daeguRide;
  walkTo(platformX(sign),sign*6);
  waitOpen(true);assert.ok(button().hidden,"no door in gap between cars");
  walkTo(platformX(sign),sign*car*13.46);
  waitOpen(true);
  if(miss){
    assert.ok(!button().hidden);
    waitOpen(false);assert.ok(button().hidden);
    button().onclick();tick();assert.equal(me.daeguRide.kind,"platform");
    waitOpen(true);
  }
  assert.equal(button().textContent,"모노레일 타기");click();
  const r=me.daeguRide;
  assert.equal(r.kind,"rail");assert.equal(r.car,car);
  assert.ok(r.cabin&&button("rail-skip").hidden);
  const p=railTrack(marks[stations.indexOf(r.from)]+sign*car*13.46,sign);
  assert.ok(Math.abs(span(p,localDaegu(me))-Math.abs(r.u))<.01);
  const w=platformClock(from,sign,now);
  assert.equal(r.unit,["rail",sign,w.epoch,car].join(":"));
}
function ride(to,seatConflict){
  const r=me.daeguRide;
  tick(r.start+10400-now);
  assert.ok(button().hidden);button().onclick();assert.equal(me.daeguRide,r);
  for(let i=0;i<8;i++){pan=r.yaw;tick(100,[],[0,-1]);}
  assert.ok(r.walking&&r.v>1.7);
  click("seat");
  assert.ok(r.chair!=null&&r.seatHeight>0);
  if(seatConflict){
    people.set("peer",{avatar:{daeguRide:{...r,seatedAt:r.seatedAt-1}}});
    tick(25);assert.equal(r.chair,undefined);
    people.clear();click("seat");
  }
  const chair=r.chair,prev=localDaegu(me);
  tick(1900,["s"]);assert.equal(r.chair,chair);assert.ok(span(prev,localDaegu(me))>1);
  assert.equal(button("seat").textContent,"일어나기");
  for(let i=0;i<150;i++){
    const p=railMotion(r.from,r.to,now-r.start);
    if(p.current===to&&p.standing&&p.doors>=1)break;
    tick(500);
  }
  assert.ok(button().hidden,"stay aboard until standing at the door");
  click("seat");assert.equal(r.chair,undefined);assert.ok(button().hidden);
  for(let i=0;i<8;i++){pan=r.yaw;tick(100,["s"]);}
  assert.equal(button().textContent,"내리기");
  click();assert.equal(me.daeguRide.from,to);
}
let checks=0;
for(const e of streetStops)for(const sign of [-1,1]){
  const to=stations[stations.indexOf(e.id)+sign];
  if(!to||e.id==="namsan"&&sign!==(e.entry===0?1:-1))continue;
  enter(e,sign);board(checks%3-1,!checks);ride(to,!checks);exit(to);
  checks++;
}
console.log(trips,"Line 3 journeys,",journeys,"lift paths,",checks,
  "manual lift, hall, platform, seat, alighting and street transfers passed.");
