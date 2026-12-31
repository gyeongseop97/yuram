import assert from "node:assert/strict";
import {Group,Matrix4,Vector3} from "three";
import {turnLamp} from "../public/city-hours.js";
import {indicatorPhase} from "../public/daegu-car.js";
import {createTrafficLink} from "../public/traffic-link.js";
import {styles} from "../public/daegu-fleet.js";
import {buildTraffic} from "../public/daegu-traffic-scene.js";
import {trafficGeometry} from "../public/daegu-traffic-geometry.js";
import {daeguPoint} from "../public/region-coordinates.js";

for(const side of [-1,1]){
 const exit={ux:side,uz:0,len:100,road:{}};
 const link={ux:0,uz:-1,len:4,road:{},next:exit};
 const main={ux:0,uz:-1,len:100,road:{},next:link};
 const v={at:28,edge:main,speed:12,car:{}},code=side<0?1:2;
 assert.equal(turnLamp(v,0),0);
 v.at=78;assert.equal(turnLamp(v,1400),code);
 v.speed=0;assert.equal(turnLamp(v,9000),code,"keep signalling at a red light");
 v.at=2;v.edge=link;assert.equal(turnLamp(v,10500),code);
 v.edge=exit;assert.equal(turnLamp(v,11100),code,"turn still underway");
 v.at=9;assert.equal(turnLamp(v,11900),0);
 v.pass={offset:side,remaining:3};assert.equal(turnLamp(v,12000),side>0?1:2);
 v.pass.remaining=-1;assert.equal(turnLamp(v,12200),side>0?2:1);
 v.pass=null;
 v.visit={};assert.equal(turnLamp(v,13000),2);
 v.visit.arrival=14000;assert.equal(turnLamp(v,14000),3);
 v.visit.leaving=true;assert.equal(turnLamp(v,17000),1);
 v.visit=null;v.car.rollAt=18000;assert.equal(turnLamp(v,20700),3);
 v.car.impactUntil=26000;assert.equal(turnLamp(v,25600),3);
 assert.equal(turnLamp(v,27000),0);
}
for(const spec of styles)for(const far of [false,true]){
 const {position,panel}=trafficGeometry(spec.model,far).body.attributes;
 const lamps=new Set();
 for(let i=0;i<panel.count;i++){
  const kind=panel.getX(i),x=position.getX(i);
  if(kind<2||Math.abs(x)<.48)continue;
  assert.equal(Math.sign(position.getZ(i)),kind===2?1:-1);
  lamps.add(kind*Math.sign(x));
 }
 assert.equal(lamps.size,4,spec.model+" front and rear lenses survive both LODs");
}
const scene=new Group(),draw=buildTraffic(scene),now=790*10000;
const car={x:0,z:0,h:0,id:"traffic-320",type:0,paintIndex:0,spec:styles[0],braking:true,indicator:1,
 heading:0,turn:0,vx:0,vz:0,motorist:{id:"resident-daegu-31",serial:31,coat:0xaa0022,action:"brake"}};
const eye=daeguPoint(car);
const owner=createTrafficLink(),observer=createTrafficLink();
owner.reset("first");observer.reset("second");
for(const indicator of [1,2,3,0]){
 car.indicator=indicator;
 owner.combine([car],now,eye,.016,styles);
 observer.receive({id:"first",seq:indicator||4,at:now,...eye,traffic:owner.packet(now,eye)});
 const [remote]=observer.combine([],now,eye,.016,styles);
 assert.equal(remote.indicator,indicator);
 for(const offset of [0,405,550,790]){
  draw([remote],{position:car},now+offset);
  const mesh=scene.children.find(m=>m.userData.trafficPart==="coachwork"&&m.count);
  const lamp=mesh.geometry.getAttribute("brakeLamp");
  assert.equal(lamp.getX(0),1.25,"brake preserved");
  assert.equal(lamp.getY(0),indicatorPhase(now+offset)?indicator:0);
  const matrix=new Matrix4();
  mesh.getMatrixAt(0,matrix);
  assert(new Vector3(1,0,0).applyMatrix4(matrix).x<0,"local positive X is driver's left");
 }
}
console.log("NPC turn predictions, manoeuvres, hazards and synchronised front/rear signals for all vehicle models.");
