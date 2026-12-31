import {visitorLots,lotAt} from "../public/daegu-city-parks.js";
import {serviceStations} from "../public/daegu-west-service.js";
import {fuelAccess} from "../public/daegu-fuel-access.js";
import {mountainAt,mountainZone} from "../public/palgong.js";
import assert from "node:assert/strict";
import {drivingRoute,drivingCue} from "../public/daegu-navigation.js";
import {planDrive,followDrive,showDriveCard} from "../public/daegu-drive-guide.js";
import {roads,places,daeguWalkable} from "../public/daegu-layout.js";
import {roadProfile as laneData} from "../public/daegu-layout.js";
import {carRentals} from "../public/daegu-car.js";
import {carFits} from "../public/daegu-car-motion.js";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";
import {destinations} from "../public/daegu-region.js";
import {cableBase} from "../public/daegu-sites.js";
import {lookout} from "../public/daegu-apsan.js";

const p=daeguPoint,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+" != "+b);
const route=drivingRoute;
const one=route(p(carRentals[0]),p(carRentals[0]));
assert.equal(one.length,2);assert.equal(drivingCue(one,one[0]).turn,"arrive");
assert.deepEqual(route(p(carRentals[0]),{x:1,y:2}),[]);
assert.deepEqual(route({x:NaN,y:0},one[0]),[]);
assert.equal(drivingCue([],one[0]),null);

// A pair of pins in the middle of the same one-way road is a common
// re-routing case. Check both a divided street and a one-way alley.
for(const [a,b] of [
  // Dongdaegu northbound centreline alongside the bus island.
  [{x:52844.73,y:38940.92},{x:52847.97,y:38904.98}],
  [{x:50015.425,y:40118.175},{x:50069.075,y:40133.325}]
]){
  const there=route(a,b),back=route(b,a);
  assert.equal(there.length,2);assert.ok(back.length>3);
  near(dist(back[0],b),0);near(dist(back.at(-1),a),0);
  assert.ok((back[1].x-b.x)*(b.x-a.x)+(back[1].y-b.y)*(b.y-a.y)>0);
}
const toLookout=route(p(carRentals[0]),p(lookout));
assert.ok(dist(toLookout.at(-1),p(cableBase))<20);
const lakePin=p({x:2076,z:4550});
assert.equal(daeguWalkable(localDaegu(lakePin)),false);
const toLake=route(p(carRentals[1]),lakePin);
assert.ok(daeguWalkable(localDaegu(toLake.at(-1))));
assert.ok(dist(toLake.at(-1),lakePin)>20);

// Verify that every segment is on a real drivable way in an allowed
// direction, including partial end segments. No walking links or jumps.
const outgoing=new Map(),edges=[];
const key=q=>Math.round(q.x*100)*2000000+Math.round(q.y*100);
for(const [i,r] of roads.entries()){
  if(!["street","alley"].includes(r.kind)||laneData(i).highway==="busway")continue;
  const sign=laneData(i).oneway??0;
  for(let j=1;j<r.points.length;j++){
    const a=p(r.points[j-1]),b=p(r.points[j]);
    if(dist(a,b)<.001)continue;
    for(const [u,v] of sign===0?[[a,b],[b,a]]:sign>0?[[a,b]]:[[b,a]]){
      const k=key(u),edge={u,v};
      if(!outgoing.has(k))outgoing.set(k,[]);
      outgoing.get(k).push(edge);edges.push(edge);
    }
  }
}
const tested=new Set();
function fuelLane(a,b){
  const lane=fuelAccess(localDaegu(a),roads);
  return lane&&dist(a,p(lane.aisle))<.01&&dist(b,p(lane.entry))<.25;
}
function check(a,b){
  const id=key(a)+"/"+key(b);
  if(tested.has(id)||dist(a,b)<.001)return;
  tested.add(id);
  const fits=({u,v})=>Math.abs(dist(u,a)+dist(a,b)+dist(b,v)-dist(u,v))<1e-5;
  const onPass=p=>mountainZone(p.x-50000,p.y-40000);
  if(onPass(a)&&onPass(b)){
    for(const p of [a,b])assert(mountainAt(p.x-50000,p.y-40000)?.d<2.1);
    assert(dist(a,b)<10);
  }else if(onPass(a)||onPass(b)){
    assert(dist(a,b)<26&&Math.abs(a.x-54090)<12,"airport junction");
  }else if(!outgoing.get(key(a))?.some(fits)&&!edges.some(fits)&&!fuelLane(a,b)&&!fuelLane(b,a)){
    const start=localDaegu(a),end=localDaegu(b);
    const lot=visitorLots.find(l=>[a,b].some(q=>dist(q,p(l))<.01))??
      (lotAt(start.x,start.z)===lotAt(end.x,end.z)?lotAt(start.x,start.z):null);
    if(lot){
      // The entrance itself is short. A reserved stall can lie much
      // deeper inside, strictly along that lot's actual centre aisle.
      for(const other of [start,end]){
        const {u,v}=lot.local(other.x,other.z);
        assert(Math.abs(u)<.1&&v>=-lot.gap-.1&&v<=lot.end+.01,"parking centre aisle "+id);
        if(v<-.01)assert(dist(a,b)<=11,"parking entrance "+id);
      }
    }else assert.fail("non-road segment "+id);
  }
  const q=localDaegu(a),dx=b.x-a.x,dz=b.y-a.y,n=Math.ceil(dist(a,b)/1.5);
  const heading=Math.atan2(dx,-dz)*180/Math.PI;
  for(let i=0;i<=n;i++){
    const x=q.x+dx*i/n,z=q.z+dz*i/n;
    assert.ok(carFits({x,z,heading,model:"sport"}),"blocked "+id+" at "+x+","+z);
  }
}
let count=0;
for(const lot of carRentals){
  const court=lotAt(lot.x,lot.z);
  if(court){
    const trip=route(p(lot),p(cableBase));
    assert(trip.some(q=>dist(q,p(court.entry))<.25),lot.name+" must use its own driveway");
  }
  for(const goal of destinations){
    const path=route(p(lot),goal);
    assert.ok(path.length>=2,lot.name+" → "+goal.name);
    assert.ok(dist(path[0],p(lot))<14);
    for(let i=1;i<path.length;i++)check(path[i-1],path[i]);
    count++;
  }
}
for(const station of serviceStations)for(const x of [-6,0,6]){
  const bay=p({x:station.x+x,z:station.z});
  const there=route(p(carRentals[0]),bay),back=route(bay,p(carRentals[0]));
  assert(there.length>2&&back.length>2,station.name+" no driveway");
  near(dist(there.at(-1),bay),0);near(dist(back[0],bay),0);
  check(there.at(-2),there.at(-1));check(back[0],back[1]);
}
const north=[{x:0,y:100},{x:0,y:0},{x:30,y:0},{x:30,y:-40}];
let cue=drivingCue(north,{x:3,y:35,heading:0});
assert.equal(cue.turn,"right");near(cue.offRoute,3);near(cue.distance,35);near(cue.remaining,105);
assert.equal(cue.index,0);near(cue.snap.x,0);near(cue.snap.y,35);
cue=drivingCue(north,{x:8,y:0,heading:90});
assert.equal(cue.turn,"left");near(cue.distance,22);near(cue.remaining,62);assert.equal(cue.index,1);
assert.equal(drivingCue(north,{x:8,y:0,heading:270}).turn,"uturn");
assert.equal(drivingCue(north,{x:30,y:-1,heading:0}).turn,"straight");
assert.equal(drivingCue(north,{x:30,y:-39,heading:0}).turn,"arrive");
assert.equal(drivingCue(north,{x:70,y:-40,heading:0}).turn,"straight");
assert.deepEqual(route(p(carRentals[0]),p(places.daegu)),route(p(carRentals[0]),p(places.daegu)));

// Exercise the same timed guide that drives the minimap and the HUD.
// The test car follows actual route vertices, including multi-km straights.
function plan(site,car,time){
  const guide={site,start:car,steps:[]};
  guide.drive=planDrive(guide,car,time);
  return guide;
}
const origin=p(carRentals[0]),detour=p(carRentals[1]);
const summit={...p(lookout),name:"앞산 전망대"};
const card={
  hidden:false,
  path:{getAttribute(k){return this[k];},setAttribute(k,v){this[k]=v;}},
  strong:{},small:{},querySelector(k){return this[k];}
};
{
  const guide=plan(summit,origin,1000),nav=guide.drive;
  showDriveCard(card,guide);assert.ok(card.hidden);
  assert.equal(nav.transfer,"케이블카 환승");assert.ok(dist(nav.end,p(cableBase))<20);
  const labels={left:"좌회전",right:"우회전",straight:"직진",uturn:"유턴",arrive:"도착"};
  const icons=new Map();
  let far=false;
  for(const [i,car] of nav.path.entries()){
    assert.ok(followDrive(guide,car,1000+i*200));
    assert.equal(guide.drive,nav);assert.equal(guide.destination,nav.end);
    near(dist(guide.start,car),0);
    assert.equal(guide.steps[0],nav.path[nav.cue.index+1]);
    assert.equal(guide.steps.at(-1),nav.end);
    showDriveCard(card,guide);assert.ok(!card.hidden);
    assert.equal(card.strong.textContent,nav.instruction);
    assert.ok(card.path.d.startsWith("M"));
    if(icons.has(nav.turn))assert.equal(icons.get(nav.turn),card.path.d);
    icons.set(nav.turn,card.path.d);
    if(nav.turn==="arrive")continue;
    assert.ok(nav.instruction.endsWith(labels[nav.turn]));
    assert.match(card.small.textContent,/^[\d.]+k?m · 앞산 전망대$/);
    if(nav.cue.distance>=1000&&nav.cue.turn!=="uturn"){
      far=true;assert.equal(nav.turn,"straight");assert.match(nav.instruction,/^\d+\.\d+km 직진$/);
    }
  }
  assert.ok(far&&icons.has("left")&&icons.has("right"));
  assert.equal(new Set(icons.values()).size,icons.size);
  assert.equal(nav.turn,"arrive");assert.equal(nav.instruction,"차량 도착 · 케이블카 환승");
  assert.equal(card.small.textContent,summit.name);
  showDriveCard(card,{});assert.ok(card.hidden);
}

// A brief detour does not replace the route. After the cooldown the
// polyline must be rebuilt from the car's new road, not the original lot.
{
  const guide=plan(summit,origin,5000),first=guide.drive;
  assert.ok(followDrive(guide,origin,5000));
  const initial=first.cue,steps=guide.steps;
  assert.equal(followDrive(guide,detour,5179),false);
  assert.equal(first.cue,initial);assert.equal(guide.steps,steps);
  assert.ok(followDrive(guide,detour,5180));assert.equal(guide.drive,first);
  assert.match(first.instruction,/^도로까지 /);assert.ok(first.cue.offRoute>16);
  assert.ok(followDrive(guide,detour,6390));assert.equal(guide.drive,first);
  assert.ok(followDrive(guide,detour,6600));
  const second=guide.drive;
  assert.notEqual(second,first);assert.equal(second.created,6600);
  assert.ok(dist(guide.start,detour)<14);assert.ok(second.cue.offRoute<14);
  assert.notEqual(guide.steps,steps);assert.equal(guide.steps.at(-1),second.end);
  assert.ok(dist(second.end,p(cableBase))<20);assert.equal(second.transfer,"케이블카 환승");
  assert.doesNotMatch(second.instruction,/도로까지/);
  assert.ok(followDrive(guide,origin,6800));assert.equal(guide.drive,second);
}

// Wrong-way warning, a regular destination, a final walk and a lost fix.
{
  const site={x:52845.02,y:38904.98,name:"선택한 지점"};
  const car={x:52841.78,y:38940.92,heading:180};
  const guide=plan(site,car,1000);
  followDrive(guide,car,1000);showDriveCard(card,guide);
  assert.equal(card.strong.textContent,"유턴");
  const arrow=card.path.d;
  followDrive(guide,{...car,heading:0},1200);showDriveCard(card,guide);
  assert.equal(guide.drive.turn,"straight");assert.notEqual(card.path.d,arrow);
  followDrive(guide,site,1400);showDriveCard(card,guide);
  assert.equal(card.strong.textContent,"목적지 도착");assert.equal(card.small.textContent,site.name);
  const lake=plan({...lakePin,name:"수성못"},detour,2000);
  followDrive(lake,detour,2000);assert.match(lake.drive.summary,/ · 도보 약 \d+m$/);
  followDrive(lake,lake.drive.end,2200);showDriveCard(card,lake);
  assert.equal(card.strong.textContent,"차량 도착 · 도보 약 "+Math.ceil(dist(lake.drive.end,lakePin))+"m");
  assert.equal(card.small.textContent,lake.site.name);
  const lost=plan(site,lakePin,3000);
  followDrive(lost,lakePin,3000);showDriveCard(card,lost);
  assert.ok(card.hidden);assert.deepEqual(lost.steps,[]);assert.equal(lost.destination,site);
  followDrive(lost,origin,4600);showDriveCard(card,lost);
  assert.ok(!card.hidden&&lost.steps.length);
}
console.log(count+" Daegu routes, "+tested.size+" directed road segments, cable transfer, arbitrary water pin and timed navigation HUD OK");
