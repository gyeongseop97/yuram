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

// Test the actual controls, including delayed packets, a missed train,
// picking either outer car, getting off at an intermediate stop and exiting.
const buttons=new Map();
let dialog,now=100000,pan=0;
function element(){
  return {style:{},dataset:{},children:[],append(b){this.children.push(b);if(b.id)buttons.set(b.id,b);},
    addEventListener(){},close(){},showModal(){dialog=this;}};
}
const bar=element();
globalThis.document={createElement:element,body:element(),getElementById:()=>bar};
const me={seat:null};
const ctl=createDaeguTravel({me,movePlayerTo:p=>Object.assign(me,p),gameTime:()=>now,
  resetInput(){},focusGame(){},toast(){},session:()=>true,wakeSync(){},look(){},viewYaw:()=>pan});
function tick(ms=0,keys=[],thumb=[0,0],dt=.016){
  now+=ms;ctl.tick(now,dt,new Set(keys),thumb);ctl.update(true);
}
const button=id=>buttons.get("daegu-"+id);
function click(id="ride"){
  const b=button(id);assert.ok(b&&!b.hidden,id+" "+ctl.title());b.onclick();tick();
}
function waitOpen(open){
  const r=me.daeguRide;assert.equal(r.kind,"platform");
  for(let i=0;i<400;i++){
    if(platformClock(r.from,r.sign,now).open===open)return;
    tick(100);
  }
  assert.fail("no train change");
}
function lift(){
  const r=me.daeguRide;assert.equal(r.kind,"lift");
  assert.ok(button("ride").hidden&&button("rail-skip").hidden);
  tick(Math.ceil(liftPose(r,now).duration)+1);
}
function enter(e,to){
  assert.ok(!me.daeguRide);Object.assign(me,daeguPoint(e));tick();
  assert.equal(button("ride").textContent,"승강기 타기");
  click();
  assert.equal(dialog.children.filter(b=>b.className==="dv-action").length,stations.length-1);
  dialog.children.find(b=>b.textContent===places[to].name).onclick();tick();
  assert.equal(me.daeguRide.to,to);assert.equal(me.daeguRide.entry,e.entry);
  lift();assert.equal(me.daeguRide.kind,"platform");
  assert.equal(me.daeguRide.sign,Math.sign(stations.indexOf(to)-stations.indexOf(e.id)));
  assert.equal(button("rail-skip").textContent,"지상으로");
}
function exit(id){
  const r=me.daeguRide;
  assert.equal(r.kind,"platform");assert.equal(r.from,id);assert.equal(r.to,null);
  assert.ok(button("ride").hidden);
  const e=streetStops.find(e=>e.id===id&&e.entry===r.entry);
  click("rail-skip");assert.ok(me.daeguRide.back);
  lift();assert.ok(!me.daeguRide&&span(localDaegu(me),e)<.01);
}
function board(car){
  const {from,sign}=me.daeguRide;
  if(car<1){
    // Walk along the platform, not through a train. Check the no-door gap
    // even when the train has already arrived and the door timer is open.
    pan=stationFor(from).heading+(sign===1?180:0);
    for(let j=0;j<1-car;j++){
      for(let k=0;k<2;k++){
        for(let m=0;m<20;m++)tick(99,j?[]:["w"],j?[0,-1]:[0,0],.099);
        if(k===0){waitOpen(true);assert.ok(button("ride").hidden);}
      }
    }
  }
  waitOpen(true);click();
  assert.equal(me.daeguRide.kind,"rail");assert.ok(me.daeguRide.car===car);
  assert.equal(button("rail-skip").textContent,"도착지로");
  const r=me.daeguRide;
  tick(925);
  const expected=railTrack(marks[stations.indexOf(r.from)]+sign*car*13.46,sign);
  assert.ok(span(expected,localDaegu(me))<.1);
}
for(const e of streetStops){
  const to=e.id==="yongji"?"gongdan":"yongji";
  enter(e,to);board(1);click("rail-skip");exit(to);
}
const entrance=id=>streetStops.find(e=>e.id===id);
enter(entrance("daebong"),"lakeRail");waitOpen(true);waitOpen(false);
assert.ok(button("ride").hidden);
button("ride").onclick();tick();assert.equal(me.daeguRide.kind,"platform");
board(0);tick(10200);click();click();click();
tick(85000);exit("beom");
enter(entrance("daebong"),"gongdan");board(-1);
tick(railDuration+3000);exit("gongdan");
console.log(trips,"Line 3 journeys,",journeys,"lift paths, all entrances and cars, missed trains, stop requests and street exits passed.");
