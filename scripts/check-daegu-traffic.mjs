import assert from "node:assert/strict";
import {Group,Matrix4} from "three";
import {createTraffic} from "../public/daegu-traffic.js";
import {buildTraffic} from "../public/daegu-traffic-scene.js";
import {rollDuration} from "../public/daegu-roll.js";
import {nearbySignals,signalColor} from "../public/daegu-signals.js";
import {daeguWalkable} from "../public/daegu-layout.js";
import {carFits,driveCar} from "../public/daegu-car-motion.js";
import {contact as collide} from "../public/daegu-contact.js";
import {carRentals,carSpec} from "../public/daegu-car.js";

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const sim=createTraffic(),other=createTraffic();
const epoch=1795724489000;
let time=epoch,vehicles=0,samples=0,turns=0,near=0,brakes=0;
const districtCounts={};
for(const observer of carRentals){
  // Independent clients joining at the same time start from the same lanes.
  const start=sim(time+=8000,observer,0);
  assert.deepEqual(start,other(time,observer,0));
  const seen=new Set();
  let prev=new Map(start.map(v=>[v.id,{...v}]));
  districtCounts[observer.place]=start.length;
  for(let i=0;i<300;i++){
    const cars=sim(time+=100,observer,.1);
    assert.ok(cars.length<=26);
    assert.equal(new Set(cars.map(v=>v.id)).size,cars.length);
    for(let j=0;j<cars.length;j++){
      const v=cars[j],d=distance(observer,v);
      seen.add(v.id);
      assert.ok([v.x,v.z,v.h,v.heading,v.speed].every(Number.isFinite),v.id);
      assert.ok(v.speed>=0&&v.speed<18&&v.heading>=0&&v.heading<360);
      assert.equal(typeof v.braking,"boolean");
      assert.ok(daeguWalkable(v),v.id+" outside usable road");
      if(d<80)near++;
      if(v.braking)brakes++;
      const old=prev.get(v.id);
      if(old){
        const angle=Math.abs((v.heading-old.heading+540)%360-180);
        assert.ok(distance(old,v)<2&&angle<11.2,v.id+" abrupt move or turn");
        if(angle>1)turns++;
      }else assert.ok(d>87,v.id+" appeared near the observer");
      for(let k=0;k<j;k++){
        const q=cars[k];
        if(Math.abs(q.h-v.h)<2.6)assert.ok(distance(v,q)>2.5,v.id+" overlaps "+q.id);
      }
      samples++;
    }
    prev=new Map(cars.map(v=>[v.id,{...v}]));
  }
  vehicles+=seen.size;
}
assert.ok(samples>25000&&near>2000&&turns>300&&brakes>300);
assert.ok(districtCounts.station>=5&&districtCounts.jungang>=5&&districtCounts.suseong>=5);

// Give the user right of way. A stopped rental in the same lane must bring
// traffic to a standstill and allow it to resume when the lane clears.
const observer={x:2863.1,z:-1104}; // Fixed traffic lane outside the station.
const test=createTraffic();
time=epoch+8000;
const v=test(time,observer,0)[0],heading=v.heading*Math.PI/180;
const driver={x:v.x+18*Math.sin(heading),z:v.z-18*Math.cos(heading),h:v.h,heading:v.heading,speed:0};
for(let i=0;i<120;i++){
  test(time+=50,observer,.05,[driver]);
  assert.ok(distance(v,driver)>5.1);
}
assert.ok(v.braking&&v.speed<.15&&distance(v,driver)<7);
for(let i=0;i<30;i++)test(time+=50,observer,.05);
assert.ok(v.speed>3);
v.impactUntil=time+1000;
const contact={...v};
for(let i=0;i<19;i++)test(time+=50,observer,.05);
assert.ok(v.braking&&v.speed===0&&distance(contact,v)===0);
for(let i=0;i<26;i++)test(time+=50,observer,.05);
assert.ok(v.speed>2&&distance(contact,v)>1);
// A previously stopped NPC receives a rear-end impulse. It drifts while
// braking and settles towards the lane, rather than snapping back to it.
const crash=createTraffic(),target=crash(epoch,observer,0)[0];
const theta=target.heading*Math.PI/180,dx=Math.sin(theta),dz=-Math.cos(theta);
const blocker={x:target.x+5.4*dx,z:target.z+5.4*dz,h:target.h,heading:target.heading,speed:0};
crash(epoch+50,observer,.05,[blocker]);
assert.equal(target.speed,0);
const gap=(target.spec.length+carSpec("suv").length)/2+.04;
const hit={x:target.x-gap*dx,z:target.z-gap*dz,h:target.h,heading:target.heading,speed:17,model:"suv"};
assert(collide(hit,{...hit,x:hit.x+dx*.12,z:hit.z+dz*.12},carSpec(hit.model),[target],epoch+50));
const fixed={...target};
for(let i=2;i<50;i++){
  const prev={...target};
  crash(epoch+i*50,observer,.05);
  assert(distance(prev,target)<1.4&&daeguWalkable(target));
  if(i===8)assert(target.braking&&distance(fixed,target)>1,"stationary NPC displaced by crash");
}
assert(target.speed>1,"traffic resumes after impact");
// A stopped NPC can be pushed continuously, including across the next
// road segment. It should resume driving from its new position.
function pushTraffic(pedal){
  const stream=createTraffic(),car=stream(epoch,observer,0)[0];
  stream(epoch+50,observer,.05,[blocker]);
  car.impactUntil=epoch+800;
  const prior={...car},offset=gap-.034;
  const rear={x:car.x-offset*dx,z:car.z-offset*dz,h:car.h,heading:car.heading,speed:0,steer:0,model:"suv"};
  const travel=p=>(p.x-prior.x)*dx+(p.z-prior.z)*dz;
  let distance=0;
  for(let n=1;n<=480;n++){
    const now=epoch+50+n*1000/60,prev=travel(car);
    driveCar(rear,1/60,n<=360?pedal:0,0,n>360,[car],now);
    stream(now,observer,1/60,[rear]);
    assert(travel(car)>=prev-.01,"no rollback towards the original position");
    if(n<=360){
      assert(!rear.bumpAt&&car.braking);
      assert(Math.abs(travel(car)-travel(rear)-offset)<.25);
      distance=travel(car);
    }
  }
  assert(car.speed>2&&travel(car)>distance,"unblocked traffic continues");
  return distance;
}
const gentle=pushTraffic(.4),full=pushTraffic(1);
assert(gentle>8&&full>gentle*2);

// A T-bone rolls the struck car onto its far side. It keeps the impulse
// but gets no power until upright. A second obstacle arrests the slide.
function sideImpact(side,obstructed){
  const stream=createTraffic(),car=stream(epoch,observer,0)[0];
  const start=epoch+50;
  stream(start,observer,.05,[blocker]);
  const cx=-dz*side,cz=dx*side,offset=(car.spec.width+carSpec("suv").length)/2+.04;
  const source={x:car.x-offset*cx,z:car.z-offset*cz,h:car.h,heading:car.heading+90*side,speed:32,model:"suv"};
  assert(collide(source,{...source,x:source.x+cx*.12,z:source.z+cz*.12},carSpec("suv"),[car],start));
  assert.equal(car.rollAt,start);assert.equal(car.rollSide,side);
  const initial={...car},obstacle={...car,x:car.x+cx*7,z:car.z+cz*7,speed:0};
  for(let t=50;t<rollDuration;t+=50){
    assert(stream(start+t,observer,.05,obstructed?[obstacle]:[]).includes(car));
    assert(car.speed===0&&car.braking&&daeguWalkable(car));
    if(obstructed)assert(distance(obstacle,car)>=2.75);
    if(t===1000)assert(distance(initial,car)>(obstructed?3:8));
  }
  const stopped={...car};
  for(let t=rollDuration;t<=rollDuration+1000;t+=50)stream(start+t,observer,.05);
  assert(car.speed>2&&distance(car,stopped)>1);
  return initial;
}
for(const side of [-1,1]){
  const car={...sideImpact(side,false),cab:true,type:0};
  const group=new Group(),draw=buildTraffic(group),matrix=new Matrix4();
  for(const [age,tilt] of [[0,0],[1000,side],[rollDuration,0]]){
    draw([car],{position:car},car.rollAt+age);
    let parts=0;
    for(const mesh of group.children)for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);
      // Tyres have independent spin and steering. Test the shared body transform.
      if(mesh.userData.trafficPart==="coachwork"||mesh.userData.trafficPart==="windows")
        assert(Math.abs(matrix.elements[1]-tilt)<1e-5,"roll paint and glazing together");
      parts++;
    }
    assert.equal(parts,11,"combined body and lamps, glass, four driver parts, taxi sign, four wheels");
    group.children[0].getMatrixAt(0,matrix);
    assert(Math.abs(matrix.elements[13]-car.h-.012-Math.abs(tilt)*car.spec.width/2)<1e-4);
  }
}
sideImpact(1,true);

// The road south of Dongdaegu Station bends beside a building. A car
// pushed far onto the shoulder must clear the wall before accelerating.
function shoulderRecovery(ms,x,z,hz=20){
  const shoulder=createTraffic(),bendTime=epoch+ms;
  // The bend can fall outside the nearest 26 cars selected on a fresh
  // join. Follow the same southbound approach to each impact point.
  const shifted=shoulder(epoch+2500,observer,0).find(q=>q.vz>0&&distance(q,{x:2793,z:-944})<2);
  assert(shifted,"southbound traffic at the Dongdaegu approach");
  for(let t=2550;t<=ms;t+=50)assert(shoulder(epoch+t,observer,.05).includes(shifted));
  assert(shifted.vz>0&&distance(shifted,{x,z})<2,"southbound traffic at the Dongdaegu bend");
  const before={...shifted},a=shifted.heading*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  Object.assign(shifted,{kickX:shifted.vx+23*c,kickZ:shifted.vz+23*s,
    rollAt:bendTime,rollSide:1,impactUntil:bendTime+rollDuration});
  for(let n=1;n<=8.5*hz;n++){
    const visible=shoulder(bendTime+n*1000/hz,observer,1/hz);
    assert(visible.includes(shifted),"keep the same car in traffic");
    assert(carFits({...shifted,model:"sedan"}),"keep the actual car clear on re-entry");
    if(n===1.25*hz){
      const displacement=(shifted.x-before.x)*c+(shifted.z-before.z)*s;
      assert(displacement>8,"side impact should displace the car well beyond its lane");
      // Beside the building a full ten metres would put the bumper
      // through the wall. Check the remaining clearance with the car body.
      if(ms===2500)assert(displacement>10);
      else assert(!carFits({...shifted,x:shifted.x+2*c,z:shifted.z+2*s,model:"sedan"}));
    }
  }
  assert(shifted.speed>5,"the recovered car should drive away");
}
// The outer lane moved west with the wider station approach.
shoulderRecovery(2500,2793,-944);
shoulderRecovery(2500,2793,-944,60);
shoulderRecovery(2700,2792,-941);
shoulderRecovery(3100,2791,-937);
shoulderRecovery(3100,2791,-937,60);

// Watch the northbound bar at Jungang. Moving the observer just outside
// the ordinary queue cleanup radius must not delete a car waiting on red.
const junction={x:-136.87,z:-203.76},city=createTraffic();
const head=nearbySignals(junction.x,junction.z,75,[]).find(h=>h.uz<-.84);
const toLine=p=>(head.stopX-p.x)*head.ux+(head.stopZ-p.z)*head.uz-p.spec.length*.5;
let waiting,redTime=0;
for(let i=0;i<550;i++){
  const now=epoch+i*50,eye=waiting?{x:junction.x+109,z:junction.z}:junction;
  const cars=city(now,eye,.05);
  if(!waiting)waiting=cars.find(q=>q.speed===0&&distance(q,head)<12&&Math.abs(toLine(q)-.38)<.04);
  if(!waiting)continue;
  assert(cars.includes(waiting));
  if(signalColor(head,now)==="red"){
    assert(waiting.braking&&waiting.speed===0&&Math.abs(toLine(waiting)-.38)<.04);
    redTime+=50;
  }
}
assert(redTime>10000&&waiting.speed>3&&toLine(waiting)<0,"resume across the bar on green");
console.log("NPC pushed for 6 s at 40% and 100% throttle (m):",gentle.toFixed(2),full.toFixed(2));
console.log("Daegu traffic OK",{districtCounts,vehicles,samples,near,turns,brakes});
