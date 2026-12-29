import assert from "node:assert/strict";
import * as T from "three";
import {roads} from "../public/daegu-layout.js";
import {registerDaegu} from "../public/daegu-region.js";
import {daeguPoint} from "../public/region-coordinates.js";
import {autopilot} from "../public/daegu-autodrive.js";
import {carFits,driveCar,drivingHeight} from "../public/daegu-car-motion.js";
import {roadsideProp,obstacleAt,registerRail} from "../public/daegu-obstacles.js";
import {bindProp,animateProps} from "../public/daegu-breakables.js";
import {velocity} from "../public/daegu-contact.js";
registerDaegu();
const [a,b]=roads[14144].points,len=Math.hypot(b.x-a.x,b.z-a.z);
const dx=(b.x-a.x)/len,dz=(b.z-a.z)/len,heading=Math.atan2(dx,-dz)*180/Math.PI;
function pose(t,u=0,speed=30){
  const x=a.x+t*dx-u*dz,z=a.z+t*dz+u*dx;
  return {x,z,h:drivingHeight(x,z)+.008,heading,model:"gt",speed,steer:0};
}
// Pass a closing car at speed without an emergency stop.
for(const offset of [0,3,-3]){
  const test=pose(2,0,35),pilot=autopilot([daeguPoint(test),daeguPoint(pose(2000))]);
  for(let k=0;k<92;k++){
    const q={...pose(68-k*16/60,offset),vx:-dx*16,vz:-dz*16,heading:heading+180};
    const u=pilot(test,[q],1/60);
    driveCar(test,1/60,u.pedal,u.turn,u.brake,[q],k*1000/60);
  }
  assert(test.bumpAt==null&&test.speed>34);
}
const car=pose(10),assist=()=>autopilot([daeguPoint(car),daeguPoint(pose(2500))]);
assert(assist()(car).pedal>.9);
const opposite={...pose(23,3),vx:-dx*18,vz:-dz*18};
assert(assist()(car,[opposite]).pedal>.9);
const evade=assist()(car,[{...opposite,...pose(45)}]);
assert(Math.abs(evade.turn)>.01&&!evade.brake);
for(const [kind,s,delay] of [["tree",18,20000],["lamp",35,12000]]){
  const p=pose(s),prop=roadsideProp(kind,p.x,p.z,p.h,.15,4);
  const m=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),1);
  const base=new T.Matrix4().makeTranslation(p.x,p.h+2,p.z);
  m.setMatrixAt(0,base);bindProp(prop,m,0);
  const read=()=>{const t=new T.Matrix4();m.getMatrixAt(0,t);return t;};
  const initial=read(),slow=pose(s-4,0,5);
  driveCar(slow,.5,0,0,false,[],500);
  assert(!prop.broken&&slow.hit&&slow.speed===0);
  const fast=pose(s-5);
  driveCar(fast,.18,0,0,false,[],1000);
  assert(prop.broken&&fast.speed>12&&fast.speed<29&&!obstacleAt(p.x,p.z,.3,p.h));
  const tick=(t,users=[])=>animateProps({clock:1000+t,peers:[]},users);
  tick(420);assert(!read().equals(initial));
  tick(3200);assert.equal(read().determinant(),0);
  tick(delay,[p]);assert(prop.broken);
  tick(delay+50);assert(read().equals(initial)&&obstacleAt(p.x,p.z,.3,p.h));
  m.dispose();assert.equal(prop.parts.size,0);
}
const A=pose(41,2),B=pose(82,2);
registerRail(A.x,A.z,A.h,B.x,B.z,B.h);
for(const angle of [7,25,45]){
  const c={...pose(45,-.8),heading:heading+angle};
  driveCar(c,.65,0,0,false,[],50);
  const v=velocity(c),along=v.x*dx+v.z*dz;
  assert(carFits(c)&&along>9&&along<30,JSON.stringify(c));
  assert(-v.x*dz+v.z*dx<.05);
  for(let i=1;i<=45;i++)driveCar(c,1/60,1,0,false,[],50+i*16);
  assert(carFits(c)&&(c.x-a.x)*dx+(c.z-a.z)*dz>52);
}
const stuck=pose(58,1.4,1);
assert(!carFits(stuck));
driveCar(stuck,.05,1,0,false);
assert(carFits(stuck),"side released after a rail streamed in");
console.log("Oncoming traffic, breakable props, delayed respawn and wall sliding OK");