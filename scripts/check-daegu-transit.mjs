import assert from "node:assert/strict";
import {cityLines,validCityTrip} from "../public/daegu-services.js";
import {cityPose,cityBusAt,fleetCount,transitStops,nearbyStop,nextTrip,stopFor,destinations} from "../public/daegu-transit.js";
import {createDaeguTravel,sampleDaeguRide} from "../public/daegu-travel.js";
import {streetStops} from "../public/daegu-railway.js";
import {daeguPoint,localDaegu,inDaeguSpace} from "../public/region-coordinates.js";
import {daeguWalkable} from "../public/daegu-layout.js";
import {places} from "../public/daegu-sites.js";

const epoch=1800000004210,stopCases=new Set();
assert.equal(transitStops.filter(p=>p.kind==="metro").length,9);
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
  }else if(stop.id!=="jungang"&&stop.id!=="banwoldang"){
    assert.ok(daeguWalkable({x:stop.x+2.3,z:stop.z}),stop.id+" metro pylon");
  }
  for(const trip of destinations(stop)){
    assert.equal(nearbyStop(stop,stop.kind),stop);
    const ride=nextTrip(trip,epoch);
    assert.ok(validCityTrip(ride));
    assert.ok(ride.start-epoch<=18000);
    const line=cityLines[ride.line],sign=Math.sign(line.indexOf(ride.to)-line.indexOf(ride.from));
    const visited=new Set();
    let p;
    for(let t=ride.start;t<ride.start+360000;t+=1300){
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
assert.equal(stopCases.size,78);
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

// Exercise the actual contextual buttons, including walking out of a wait.
const buttons=new Map();
let dialog,now=epoch;
function element(tag){
  const e={style:{},dataset:{},children:[],append(b){this.children.push(b);if(b.id)buttons.set(b.id,b);},
    addEventListener(){},close(){},showModal(){dialog=this;}};
  return e;
}
const bar=element();
globalThis.document={createElement:element,body:element(),getElementById:()=>bar};
const me={...daeguPoint(places.station),seat:null};
const travel=createDaeguTravel({me,movePlayerTo:p=>Object.assign(me,p),gameTime:()=>now,
  resetInput(){},focusGame(){},toast(){},session:()=>true,wakeSync(){},look(){}});
const tick=()=>{travel.tick(now,0,new Set(),[0,0]);travel.update(true);};
function click(id){
  const b=buttons.get("daegu-"+id);
  assert.ok(b&&!b.hidden,id);b.onclick();
}
tick();assert.ok(travel.atTrain());
click("subway");dialog.children.find(b=>b.textContent?.includes("반월당")).onclick();
assert.equal(me.daeguRide.kind,"metro");assert.equal(travel.atTrain(),false);
now+=8500;tick();assert.equal(travel.atTrain(),false);
now+=300000;tick();assert.ok(!me.daeguRide);
click("subway");dialog.children.find(b=>b.textContent?.includes("청라언덕")).onclick();
assert.equal(me.daeguRide.line,"green");
now+=110000;tick();assert.ok(!me.daeguRide&&buttons.get("daegu-ride").hidden);
// Line 2 exits into the street. Line 3 has a separate lift entrance.
const entrance=streetStops.find(p=>p.id==="cheongna");
assert.ok(entrance&&daeguWalkable(entrance));
Object.assign(me,daeguPoint(entrance));tick();
assert.ok(!me.daeguRide&&!buttons.get("daegu-ride").hidden);
assert.equal(buttons.get("daegu-ride").textContent,"승강기 타기");
Object.assign(me,daeguPoint(stopFor("marketBus",1)));
now=Math.floor(now/18000)*18000+7000;tick();click("citybus");dialog.children.at(-2).onclick();
tick();assert.match(buttons.get("daegu-citybus").textContent,/대기 취소/);
me.x+=15;tick();now+=14000;tick();assert.ok(!me.daeguRide);
me.x-=15;tick();click("citybus");dialog.children.at(-2).onclick();
assert.equal(me.daeguRide.kind,"bus");
now+=6900;tick();click("citybus");
for(let i=0;i<130&&me.daeguRide;i++){now+=500;tick();}
assert.equal(nearbyStop(localDaegu(me),"bus")?.id,"marketRailBus");
assert.ok(!me.daeguRide);
console.log("Daegu transit:",stopCases.size,"ordered journeys,",frames,"bus poses, metro interchange, wait cancellation and bell OK.");
