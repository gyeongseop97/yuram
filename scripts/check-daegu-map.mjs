import assert from "node:assert/strict";
import {daeguPoint,localDaegu,inDaeguSpace} from "../public/region-coordinates.js";
import {daeguWalkable,buildings,roads,benches} from "../public/daegu-layout.js";
import {places,bounds,railStops} from "../public/daegu-sites.js";
import {marks,railPoint,launch,cablePoint,sampleDaeguRide} from "../public/daegu-travel.js";
import {streetStops,railStations} from "../public/daegu-railway.js";
import {receivePeople,smoothPeople} from "../public/people.js";
import {elevation} from "../public/daegu-terrain.js";
import {grade,lakeSurface} from "../public/daegu-grade.js";
import {lake,openWater} from "../public/daegu-water.js";
import {venuePosition,levels} from "../public/daegu-venue.js";
import {counters} from "../public/daegu-counters.js";
import {inGameWorld} from "../public/world-extent.js";
import {cityOf} from "../public/economy.js";
import {destinations,cityMapBox,travelDistricts,coastWalkable,drawCoastMap,refreshMap} from "../public/daegu-region.js";
import {route,lineOpen} from "../public/daegu-path.js";
import {rememberRegion,savedRegion} from "../public/walk-resume.js";

const span=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
assert.ok(roads.length>12000&&buildings.length>25000);
assert.ok(roads.some(r=>r.bridge&&r.name==="수성교"));
// A fitted shop corner must not seal a pedestrian link, even between nodes.
const walks=roads.filter(r=>r.name==="동성로");
assert.ok(walks.length);
for(const {points} of walks)for(let i=1;i<points.length;i++)
  assert.ok(lineOpen(points[i-1],points[i]),"동성로 centreline blocked");
// An extended way remains on the minimap when its first tile is unloaded.
const farRoad=roads.find(r=>r.kind==="street"&&span(r.points[0],r.points.at(-1))>1400);
const drawn=[];
drawCoastMap(null,(_,tag,attrs)=>{
  if(tag==="path"&&attrs.stroke==="#fff8dd")drawn.push(attrs.d);
  return {setAttribute(){},remove(){}};
},()=>{},true);
const farPoint=farRoad.points.at(-1);
refreshMap(daeguPoint(farPoint),null,false);
assert.ok(drawn.some(d=>d.includes("L"+farPoint.x+" "+farPoint.z)));
assert.ok(span(places.station,places.dongseong)>2900&&span(places.station,places.dongseong)<3300);
assert.ok(span(places.tower,places.dongseong)>2950);
assert.ok(lake.w>700&&lake.d>300&&openWater(launch)&&!daeguWalkable(launch));
assert.ok(Math.abs(grade(lake.x,lake.z)-.13-lakeSurface)<.01);
assert.ok(grade(places.apsan.x,places.apsan.z)>120);
assert.equal(grade(13,20),0);
for(const x of [bounds.minX,bounds.maxX])for(const z of [bounds.minZ,bounds.maxZ]){
  assert.ok(inDaeguSpace(daeguPoint({x,z})));
  assert.ok(Number.isFinite(elevation(x,z)));
}
const [x,y,w,h]=cityMapBox.split(" ").map(Number);
for(const site of Object.values(places)){
  const p=daeguPoint(site);
  assert.ok(daeguWalkable(site)&&coastWalkable(p.x,p.y)&&inGameWorld(p),site.name);
  assert.ok(x<=p.x&&p.x<=x+w&&y<=p.y&&p.y<=y+h,site.name);
  assert.ok(span(site,localDaegu(p))<.0001&&cityOf(p)==="daegu");
}
assert.ok(!Object.hasOwn(travelDistricts,"undefined"));
for(const p of [...counters,...Object.values(travelDistricts).flat()])assert.ok(coastWalkable(p.x,p.y),p.name);
for(const [i] of levels.entries())assert.ok(inDaeguSpace(venuePosition(i,0,0)));
for(const b of benches)assert.ok(daeguWalkable(b));
for(let i=0;i<=320;i++){
  const p=cablePoint(i/320);
  assert.ok(p.h-grade(p.x,p.z)>(i<5||i>312?.025:1),"cabin clearance "+i+" "+(p.h-grade(p.x,p.z)));
}
for(const [i,id] of railStops.entries()){
  assert.ok(span(places[id],railPoint(marks[i]))<13,id);
  if(i)assert.ok(marks[i]>marks[i-1]);
  // The map and fast travel target a usable street landing, not the span
  // directly under the guideway. Check alternate entrances as well.
  const entrances=streetStops.filter(e=>e.id===id),pin=destinations.find(p=>p.id===id);
  assert.equal(entrances.length,railStations[i].entrances.length||2);
  assert.ok(pin&&span(localDaegu(pin),entrances[0])<.1,id+" map landing");
  for(const e of entrances){
    const p=daeguPoint(e);
    assert.ok(daeguWalkable(e)&&coastWalkable(p.x,p.y)&&inGameWorld(p),id+" exit "+e.entry);
    assert.ok(Number.isFinite(e.heading)&&Number.isFinite(e.h));
  }
}
const memory=new Map(),storage={setItem:(a,b)=>memory.set(a,b),getItem:a=>memory.get(a),removeItem:a=>memory.delete(a)};
rememberRegion(storage,"나래","open","daegu");
assert.equal(savedRegion(storage,"나래","open"),"daegu");
// One delayed snapshot must be enough to position both the passenger and
// cabin correctly over the next several seconds, including reverse journeys.
const peers=new Map(),view={pan:0,tilt:0,zoom:1};
const receive=(avatar,updated)=>receivePeople(peers,[{id:"guest",avatar,view,updated}],"self",updated);
let clock=1000000;
for(const ride of [{kind:"rail",from:"marketRail",to:"beom"},{kind:"rail",from:"beom",to:"marketRail"},
  {kind:"lift",from:"marketRail",to:"beom",entry:1,sign:1},
  {kind:"lift",from:"daebong",to:"marketRail",entry:0,sign:-1,back:true},
  {kind:"cable"},{kind:"cable",back:true},{kind:"tower"}]){
  const r={...ride,start:clock},initial=sampleDaeguRide(r,clock);
  receive({x:initial.x,y:initial.y,heading:initial.heading,daeguRide:{...r,h:initial.h}},clock);
  const guest=peers.get("guest");
  for(const dt of [100,1000,2900,6000,37100,84000,210000]){
    const expected=sampleDaeguRide(r,clock+dt);
    smoothPeople(peers,1/60,clock+dt,140,null,sampleDaeguRide);
    const p=guest.position;
    assert.equal(p.x,expected.x);assert.equal(p.y,expected.y);
    assert.equal(p.heading,expected.heading);assert.equal(p.daeguRide.h,expected.h);
    assert.equal(guest.stepping,!!expected.walking);
  }
  assert.equal(sampleDaeguRide(r,clock+250000).done,true);
  clock+=250000;
}
assert.equal(sampleDaeguRide({kind:"rail",start:0,from:"station",to:"beom"},1000),null);
const boat={...daeguPoint(launch),heading:180,vx:0,vy:4,daeguRide:{kind:"boat",start:clock,h:lakeSurface}};
receive(boat,clock);
smoothPeople(peers,1/60,clock+140,140,null,sampleDaeguRide);
const passenger=peers.get("guest");
assert.ok(passenger.position.y>boat.y&&passenger.position.y<=boat.y+1.13);
assert.equal(passenger.stepping,false);
assert.equal(passenger.position.daeguRide.h,sampleDaeguRide(boat.daeguRide,clock+140).h);
receive({...daeguPoint(places.suseong),heading:180},clock+180);
assert.ok(!passenger.position.daeguRide);
for(const id of ["station","suseong","apsan","kim","seomun","tower","venue"]){
  const dest=places[id],path=route(daeguPoint(places.dongseong),daeguPoint(dest));
  assert.ok(path.length,id);
  let cursor=places.dongseong;
  for(const p of path){const q=localDaegu(p);assert.ok(lineOpen(cursor,q),id+" blocked");cursor=q;}
  assert.ok(span(dest,cursor)<.6,id);
}
console.log(roads.length,"Daegu road sections,",buildings.length,"lots,",railStops.length,"rail stations, elevation, lake, cable, resume and navigation passed.");
