import assert from "node:assert/strict";
import {Group} from "three";
import {roads} from "../public/daegu-layout.js";
import {carSpec,carSpecs} from "../public/daegu-car.js";
import {carFits,carExit,driveCar,drivingHeight} from "../public/daegu-car-motion.js";
import {SIZE,surfaceAt} from "../public/daegu-art-grid.js";
import {deckSections} from "../public/daegu-overpass.js";
import {obstacleAt,obstacleBox,registerRail,registerTrunk} from "../public/daegu-obstacles.js";
import {westBridges} from "../public/daegu-west-bridge-scene.js";
import {createTraffic} from "../public/daegu-traffic.js";
import {gangchangFurniture} from "../public/daegu-west-scene.js";
import {localFrame} from "../public/gyeongju-mesh.js";
import {spans,gangchangSections} from "../public/daegu-west-bridges.js";
import {pavementRise,activateSidewalks,sidewalkSections,curbHeight} from "../public/daegu-sidewalk.js";
import {suspension} from "../public/daegu-car-road.js";
import {metroEntrances} from "../public/daegu-sites.js";
import {metroGates} from "../public/daegu-metro.js";

// The road beside Jungangno rentals must not lead down the covered stairs.
for(const model of Object.keys(carSpecs)){
  assert(!carFits({x:-132,z:-202,heading:7.6,model}),"Jungangno "+model);
}
for(const p of [...Object.values(metroEntrances),...metroGates]){
  const y=surfaceAt(p.x,p.z);
  assert(obstacleBox(p.x,p.z,0,.75,1.85,y),p.name+" stair or totem");
  assert(!obstacleBox(p.x,p.z,0,.75,1.85,y+8),p.name+" bridge");
  if(!p.compact)assert(!obstacleAt(p.x,p.z,.23,y),p.name+" pedestrian access");
}

const bearing=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z)*180/Math.PI;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// Stream real Gangchang bridge rails and drive through both junctions
// before registering additional obstacle fixtures elsewhere.
westBridges(new Group())({x:-11175,z:1690});
gangchangFurniture({
  profile(){},
  frame(x,z,yaw,base){
    return {base,at:localFrame(x,z,yaw),mass(){},box(){},beam(){},shape(){},lamp(){}};
  }
});
function turn(path,model){
  const c={...path[0],heading:bearing(path[0],path[1]),speed:5.5,steer:0,model};
  const samples=[];
  for(let i=1;i<path.length;i++){
    const p=path[i-1],q=path[i],n=Math.ceil(distance(p,q)*4);
    for(let j=0;j<n;j++)samples.push({x:p.x+(q.x-p.x)*j/n,z:p.z+(q.z-p.z)*j/n});
  }
  let i=0;
  for(let frame=0;frame<2400;frame++){
    while(i<samples.length-1&&distance(c,samples[i])<5)i++;
    const goal=samples[i],angle=(bearing(c,goal)-c.heading)*Math.PI/180;
    const steer=2.05*Math.sin(angle);
    driveCar(c,1/60,c.speed<5.5 ? .3 : 0,steer,false);
    assert(!c.hit,"blocked turn "+JSON.stringify(c));
    if(distance(c,path.at(-1))<1)return;
  }
  assert.fail("did not reach "+JSON.stringify(path.at(-1)));
}
const restored=roads.find(r=>r.tunnel&&r.points[0]===roads[14560].points.at(-1));
assert(restored&&restored.points.at(-1)===roads[14567].points[0],"Dasa interchange link");
for(const model of Object.keys(carSpecs)){
  turn([...roads[14560].points.slice(1,-1),...restored.points,...roads[14567].points.slice(1,3)],model);
  turn([roads[14568].points[0],...roads[13826].points.slice(0,4)],model);
  turn([roads[13580].points[1],roads[14146].points[0],...roads[13542].points.slice(0,4)],model);
}
for(const deck of spans){
  if(deck.path)continue;
  const row=gangchangSections(deck,8),line=row[Math.floor(row.length/2)];
  const [x,h,z]=line.at(0,0),[X,,Z]=line.at(7.73,0);
  const car={x,z,h,heading:bearing({x,z},{x:X,z:Z}),model:"sedan",speed:27,steer:0};
  driveCar(car,.3,0,0,false);
  assert(car.hit&&carFits(car)&&distance(car,{x:X,z:Z})<2.8,"Gangchang guardrail");
}

// A straight 84 m carriageway section. Test a trunk, a thin rail, a
// corner-grazing contact between point probes, and a blocked driver's door.
const [a,b]=roads[14144].points,heading=bearing(a,b),len=distance(a,b);
const dx=(b.x-a.x)/len,dz=(b.z-a.z)/len;
function pose(t,u=0){
  const x=a.x+t*dx-u*dz,z=a.z+t*dz+u*dx;
  return {x,z,h:drivingHeight(x,z)+.008,heading,model:"gt",speed:58,steer:0};
}
function trunk(p,r){registerTrunk(p.x,p.z,p.h,r,3.6);}
function rail(p,q){registerRail(p.x,p.z,p.h,q.x,q.z,q.h);}
const spec=carSpec("gt");

// Approaching the real kerb from the lane. Unload it before obstacle checks.
const u=Math.floor((a.x+b.x)/(2*SIZE)),v=Math.floor((a.z+b.z)/(2*SIZE));
const release=activateSidewalks(sidewalkSections({
  u,v,x:(u+.5)*SIZE,z:(v+.5)*SIZE,roads:[{road:roads[14144],a,b}]
}));
const kerb=pose(22,7.5),raised=pose(22,8.2);
const axle=suspension(kerb.x,kerb.z,heading,spec,kerb.h);
assert(Math.abs(axle.bank)>.07&&axle.fl===0&&axle.fr>.14,"right tyres rise first");
assert(Math.abs(raised.h-.008-surfaceAt(raised.x,raised.z)-curbHeight)<.001);
assert(carExit(raised),"allowed to leave on pavement");
const climbing={...pose(22,7.2),heading:heading+90,speed:9};
driveCar(climbing,.1,0,0,false);
assert(!climbing.hit&&climbing.speed>8&&climbing.speed<8.8,"kerb damping "+climbing.speed);
assert(pavementRise(climbing.x,climbing.z)>.14);
release();
assert(!pavementRise(raised.x,raised.z),"unloaded pavement");

trunk(pose(19),.16);
rail(pose(42,-6),pose(42,6));
for(const stop of [19,42]){
  const c=pose(stop-12);
  assert(carFits(c));
  driveCar(c,.25,0,0,false);
  assert(c.hit&&c.speed< -2&&c.speed>=-7.01&&Math.abs(c.slide)<.05&&carFits(c),"high speed impact "+JSON.stringify(c));
  const gap=distance(c,pose(stop))-spec.length/2;
  assert(gap>0&&gap<.4,"bumper gap "+gap);
  const before=distance(c,pose(stop));
  driveCar(c,.25,-1,0,false);
  assert(distance(c,pose(stop))>before,"reverse away");
}
const corner=pose(55),contact={};
assert(carFits(corner));
trunk(pose(55+spec.length/2+.06,spec.width/2-.39),.09);
assert(!carFits(corner,contact)&&contact.nx*dx+contact.nz*dz>.95,"bumper contact");
const parked=pose(67),door=carExit(parked);
trunk({...door,h:drivingHeight(door.x,door.z)},.16);
const exit=carExit(parked);
assert(exit&&distance(exit,door)>2&&!obstacleAt(exit.x,exit.z,.3,parked.h),"opposite door");
const beside=pose(75),beyond=carExit(beside);
rail(pose(72,-1.12),pose(78,-1.12));
assert(carFits(beside)&&!obstacleAt(beyond.x,beyond.z,.3,beside.h));
assert(distance(carExit(beside),beyond)>2,"cannot exit through a guardrail");

// A tree under a flyover must never hit vehicles travelling on top.
const sections=deckSections().filter(s=>s.id===13598);
const {a:p,ux,uz}=sections[Math.floor(sections.length/2)];
const upper={x:p.x,z:p.z,h:p.y+.008,heading:Math.atan2(ux,-uz)*180/Math.PI,model:"sedan"};
const ground=surfaceAt(p.x,p.z);
assert(carFits(upper)&&p.y>ground+5);
trunk({...upper,h:ground},.25);
assert(!carFits({...upper,h:ground})&&carFits(upper),"different traffic levels");

// Fresh traffic cannot spawn through a newly streamed tree.
const observer=pose(76),time=12100;
const traffic=createTraffic()(time,observer);
assert(traffic.length>0);
trunk(traffic[0],.18);
const nearby=createTraffic()(time,observer);
assert(nearby.length>0);
for(const v of nearby){
  assert(!obstacleBox(v.x,v.z,v.heading,v.spec.width/2,v.spec.length/2,v.h),"AI spawned inside obstacle");
}
console.log("Daegu car obstacle tests passed");
