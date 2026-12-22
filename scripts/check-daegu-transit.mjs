import assert from "node:assert/strict";
import {cityLines,validCityTrip} from "../public/daegu-services.js";
import {cityWindow,interval,dwell,cityPose,cityBusAt,fleetCount,transitStops,nearbyStop,nextTrip,stopFor,destinations,metroExits} from "../public/daegu-transit.js";
import {createDaeguTravel,sampleDaeguRide} from "../public/daegu-travel.js";
import {streetStops} from "../public/daegu-railway.js";
import {daeguPoint,localDaegu,inDaeguSpace} from "../public/region-coordinates.js";
import {daeguWalkable} from "../public/daegu-layout.js";
import {places} from "../public/daegu-sites.js";
import {metroCentres,metroGates} from "../public/daegu-metro.js";
import {dalguStops} from "../public/daegu-dalgu-stops.js";

const epoch=1800000004210,stopCases=new Set();
assert.equal(transitStops.filter(p=>p.kind==="metro").length,39);
assert.deepEqual(cityLines.red.map(id=>metroCentres[id].ref),Array.from({length:21},(_,i)=>139-i));
assert.deepEqual(cityLines.green.map(id=>id==="banwoldang"?230:metroCentres[id].ref),Array.from({length:19},(_,i)=>218+i));
for(const q of [...metroGates,...dalguStops.filter(q=>q.exit)]){
  const p=nearbyStop(q,"metro");
  assert.ok(p&&p.exit===q.exit&&p.name===q.name&&daeguWalkable(p),"unserved exit "+q.name+" "+q.exit);
}
assert.equal(transitStops.filter(p=>p.kind==="bus").length,12);
for(const stop of transitStops){
  assert.ok(daeguWalkable(stop),stop.id);
  const a=stop.heading*Math.PI/180;
  if(stop.kind==="bus"){
    for(const u of [-2.86,-1,0,1,2.86])for(const v of [-.84,0,.84]){
      const p={x:stop.x+u*Math.sin(a)+v*Math.cos(a),z:stop.z-u*Math.cos(a)+v*Math.sin(a)};
      assert.ok(daeguWalkable(p),stop.id+" shelter clearance");
    }
    assert.ok(daeguWalkable({x:stop.x-.93*Math.cos(a),z:stop.z-.93*Math.sin(a)}),stop.id+" exit");
  }else{
    if(!stop.exit&&stop.id!=="jungang")assert.ok(daeguWalkable({x:stop.x+2.3,z:stop.z}),stop.id+" metro pylon");
    const gates=metroExits(stop.id);
    assert.ok(gates.length);
    assert.equal(new Set(gates.map(q=>q.exit)).size,gates.length);
    for(const q of gates){
      assert.equal(nearbyStop(q,"metro"),q);
      assert.ok(daeguWalkable(q));
    }
  }
  for(const trip of destinations(stop)){
    assert.equal(nearbyStop(stop,stop.kind),stop);
    const ride=nextTrip(trip,epoch);
    assert.ok(validCityTrip(ride));
    assert.ok(ride.start-epoch<=interval);
    const line=cityLines[ride.line],sign=Math.sign(line.indexOf(ride.to)-line.indexOf(ride.from));
    const visited=new Set();
    let p;
    for(let t=ride.start;t<ride.start+1200000;t+=3600){
      p=sampleDaeguRide(ride,t);
      assert.ok(inDaeguSpace(p)&&Number.isFinite(p.heading)&&Number.isFinite(p.h));
      if(p.standing)visited.add(p.current);
      if(p.done)break;
    }
    assert.ok(p.done,JSON.stringify(ride));
    const expected=[];
    for(let i=line.indexOf(ride.from);i!==line.indexOf(ride.to);i+=sign)expected.push(line[i]);
    assert.deepEqual([...visited],[...expected,ride.to]);
    stopCases.add(ride.line+":"+ride.from+"/"+ride.to);
  }
}
assert.equal(stopCases.size,21*20+19*18+6*5);
for(const [line,ids] of Object.entries(cityLines)){
  const valid={line,kind:line==="scenic"?"bus":"metro",from:ids[0],to:ids.at(-1),start:epoch};
  for(const override of [{from:valid.to},{kind:"cable"},{line:"__proto__"},{line:null},{back:true},{to:"invalid"}]){
    const bad={...valid,...override};assert.equal(validCityTrip(bad),false);
    if(bad.kind!=="cable")assert.equal(sampleDaeguRide(bad,epoch),null);
  }
}
for(const hub of ["station","daegu","jungang","banwoldang","myeongdeok","cheongna"]){
  assert.equal(nearbyStop(places[hub],"metro")?.id,hub);
}

// Probe all four corners plus the centre and axle midpoints of the bus, and
// require the independently rendered service to coincide with its passenger.
let frames=0;
for(const sign of [-1,1]){
  const stop=stopFor(sign===1?"marketBus":"kimBus",sign);
  const ride=nextTrip(destinations(stop).at(sign===1?-1:0),epoch);
  let last;
  for(let t=ride.start;t<ride.start+330000;t+=170){
    const p=cityPose(ride,t);
    if(p.done)break;
    const {x,z}=localDaegu(p),a=p.heading*Math.PI/180;
    for(const u of [-1.24,0,1.24])for(const v of [-4.9,0,4.9]){
      assert.ok(daeguWalkable({x:x+u*Math.cos(a)+v*Math.sin(a),z:z+u*Math.sin(a)-v*Math.cos(a)}),"bus footprint at "+x+","+z);
    }
    if(last)assert.ok(Math.hypot(last.x-x,last.z-z)<4.4);
    last={x,z};frames++;
    const matches=Array.from({length:fleetCount},(_,i)=>cityBusAt(i,t)).filter(q=>q&&Math.hypot(q.x-x,q.y-z)<.01);
    assert.equal(matches.length,1);
    assert.equal(matches[0].heading,p.heading);
  }
}

// Use the actual contextual buttons and movement inputs. Only the room clock,
// the rendering layer and another rider's snapshots are simulated.
const buttons=new Map(),people=new Map();
let dialog,now=epoch,pan=0;
function element(){
  return {style:{},dataset:{},children:[],append(b){this.children.push(b);if(b.id)buttons.set(b.id,b);},
    addEventListener(){},close(){},showModal(){dialog=this;}};
}
const bar=element();
globalThis.document={createElement:element,body:element(),getElementById:()=>bar};
const me={id:"rider",...daeguPoint(places.station),seat:null};
const travel=createDaeguTravel({me,people,movePlayerTo:p=>Object.assign(me,p),gameTime:()=>now,
  resetInput(){},focusGame(){},toast(){},session:()=>true,wakeSync(){},look(h){pan=h;},viewYaw:()=>pan});
function tick(ms=0,key){
  now+=ms;
  travel.tick(now,Math.min(100,ms)/1000,new Set(key?[key]:[]),[0,0]);travel.update(true);
}
const button=id=>buttons.get("daegu-"+id);
function click(id){
  const b=button(id);
  assert.ok(b&&!b.hidden,id+" unavailable at "+travel.title());
  b.onclick();tick();
}
function platform(toward){
  click("subway");
  const choice=dialog.children.find(b=>b.textContent?.includes(toward));
  assert.ok(choice,toward);choice.onclick();tick();
  assert.equal(me.daeguRide.kind,"metroPlatform");
  assert.equal(travel.atTrain(),false);
}
function walk(key,n){
  for(let i=0;i<n;i++){
    const r=me.daeguRide;
    const p=r.kind==="metroPlatform"?cityPose({...r,kind:"metro",cabin:true,start:now},now):cityPose(r,now);
    pan=p.heading;tick(50,key);
  }
  assert.ok(travel.walking());
}
function arrive(id){
  const r=me.daeguRide;
  for(let n=0;n<1500;n++){
    const p=cityPose(r,now);
    if(p.current===id&&p.standing&&p.elapsed>=1000){
      assert.equal(me.daeguRide,r,"ride should persist until manual exit");
      assert.equal(cityWindow({...r,from:id},now).epoch,Number(r.unit.split(":").at(-1)));
      return;
    }
    tick(250);
  }
  assert.fail("No stop at "+id);
}
function sit(){
  assert.equal(button("seat").textContent,"앉기");click("seat");
  const r=me.daeguRide;
  assert.ok(Number.isInteger(r.chair)&&r.seatHeight>0);
  assert.ok(button("ride").hidden);
  assert.equal(button("seat").textContent,"일어나기");
  const seat=[r.offsetU,r.offsetV];
  tick(50,"w");assert.equal(travel.walking(),false);
  assert.deepEqual([r.offsetU,r.offsetV],seat);
  const pose=sampleDaeguRide(r,now);
  assert.equal(pose.x,me.x);assert.equal(pose.y,me.y);
}
function boardMetro(){
  const r=me.daeguRide;
  const start=cityWindow(r,now).start+interval;
  tick(start+1200-now);
  assert.ok(button("ride").hidden,"doors are open, but we are across the platform");
  walk("a",13);walk("w",22);
  assert.equal(button("ride").textContent,"지하철 타기");
  // Miss the train at the door and wait for the next service.
  tick(start+dwell-now);assert.ok(button("ride").hidden);
  tick(interval-dwell+300);assert.ok(button("ride").hidden);
  tick(700);assert.equal(me.daeguRide,r);
  click("ride");assert.equal(me.daeguRide.kind,"metro");
  assert.ok(me.daeguRide.cabin&&validCityTrip(me.daeguRide));
  assert.equal(me.daeguRide.start,start+interval);
}

tick();assert.ok(travel.atTrain());
platform("월배역");click("rail-skip");assert.ok(!me.daeguRide);
platform("월배역");boardMetro();
walk("w",13);sit();
const firstChair=me.daeguRide.chair,unit=me.daeguRide.unit;
// A remote occupant who arrived earlier keeps the shared seat. Another
// vehicle using the same chair number does not interfere.
const friend={unit:unit+"-other",chair:firstChair,seatedAt:now-1000};
people.set("friend",{avatar:{daeguRide:friend}});
tick(100);assert.equal(me.daeguRide.chair,firstChair);
friend.unit=unit;tick(100);assert.equal(me.daeguRide.chair,undefined);
sit();assert.notEqual(me.daeguRide.chair,firstChair);
arrive("banwoldang");assert.ok(button("ride").hidden);
click("seat");assert.equal(me.daeguRide.chair,undefined);
assert.ok(button("ride").hidden,"must walk from the bench to the door");
walk("s",13);click("ride");
assert.equal(me.daeguRide.kind,"metroPlatform");assert.equal(me.daeguRide.from,"banwoldang");
click("rail-skip");
dialog.children.find(b=>b.textContent?.includes("환승 · 대실역")).onclick();tick();
assert.equal(me.daeguRide.line,"green");
boardMetro();assert.equal(me.daeguRide.line,"green");
arrive("cheongna");click("ride");click("rail-skip");
dialog.children.find(b=>b.textContent==="3호선 연결 광장").onclick();tick();
assert.ok(!me.daeguRide&&button("ride").hidden);
// Line 2 exits into the street. Line 3 has a separate lift entrance.
const entrance=streetStops.find(p=>p.id==="cheongna");
assert.ok(entrance&&daeguWalkable(entrance));
Object.assign(me,daeguPoint(entrance));tick();
assert.ok(!me.daeguRide&&!button("ride").hidden);
assert.equal(button("ride").textContent,"승강기 타기");

// Embark and return at a non-default entrance, cross the river, choose
// the numbered exit on the far side and verify its boarding prompt.
const gate=metroExits("gangchang").find(q=>q.exit===5);
Object.assign(me,daeguPoint(gate));tick();
platform("대실역");click("rail-skip");
assert.equal(nearbyStop(localDaegu(me),"metro"),gate);
platform("대실역");boardMetro();arrive("daesil");click("ride");click("rail-skip");
dialog.children.find(b=>b.textContent==="3번 출구").onclick();tick();
assert.equal(nearbyStop(localDaegu(me),"metro"),metroExits("daesil").find(p=>p.exit===3));
assert.ok(!button("subway").hidden);

for(const sign of [1,-1]){
  const ids=cityLines.scenic,stop=stopFor(ids.at(sign>0?0:-1),sign);
  const next=ids.at(sign>0?1:-2),option=destinations(stop)[0];
  Object.assign(me,daeguPoint(stop));
  tick(cityWindow(option,now).start+interval+100-now);
  assert.ok(button("citybus").hidden);tick(1000);
  assert.ok(!button("citybus").hidden);
  me.x+=15;tick();assert.ok(button("citybus").hidden);
  tick(interval);assert.ok(!me.daeguRide);
  me.x-=15;tick();click("citybus");
  assert.equal(me.daeguRide.kind,"bus");
  assert.ok(me.daeguRide.cabin&&validCityTrip(me.daeguRide));
  walk("s",18);sit();tick(dwell);
  click("seat");walk("w",18);
  assert.ok(button("ride").hidden,"cannot exit a moving bus");
  arrive(next);assert.equal(button("ride").textContent,"내리기");
  click("ride");assert.ok(!me.daeguRide);
  const platform=nearbyStop(localDaegu(me),"bus");
  assert.equal(platform?.id,next);assert.equal(platform.sign,sign);
}
console.log("Daegu transit:",stopCases.size,"ordered journeys,",frames,"bus poses, manual boarding, shared seats, metro interchange and bus exits OK.");
