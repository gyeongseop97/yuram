import {Group} from "three";
import assert from "node:assert/strict";
import {mountainRoad,mountainAt,mountainZone,mountainStops,mountainLength} from "../public/palgong.js";
import {daeguPoint,localDaegu,inDaeguSpace} from "../public/region-coordinates.js";
import {carFits,carExit,drivingHeight} from "../public/daegu-car-motion.js";
import {daeguWalkable} from "../public/daegu-layout.js";
import {drivingRoute} from "../public/daegu-navigation.js";
import {shopCount,nearbyStock,closestMenu} from "../public/daegu-food.js";
import {doors} from "../public/daegu-shop-index.js";
import {shopPrice} from "../public/economy.js";
import {carSpecs} from "../public/daegu-car.js";
import {makeRentalCar} from "../public/daegu-car-model.js";
import {doorTimeline} from "../public/drive-doors.js";
import {registerDaegu,coastWalkable} from "../public/daegu-region.js";
registerDaegu();
assert(shopCount>doors.length*.6);
let accessible=0;
for(const [u,v] of doors){
  const pos={x:50000+u*.1,y:40000+v*.1},p=closestMenu(pos,()=>true);
  if(!p)continue;
  assert(coastWalkable(p.x,p.y),p.name);
  for(const k of p.stock)assert(nearbyStock(p,k)&&shopPrice(k)>0);
  accessible++;
}
assert(accessible>=shopCount);
assert(!nearbyStock({x:0,y:0},"coffee"));
let grade=0;
for(const p of mountainRoad.points){
  assert(mountainZone(p.x,p.z)&&inDaeguSpace(daeguPoint(p)));
  if(p.s<4||p.s>mountainLength-4)continue;
  assert(Math.abs(drivingHeight(p.x,p.z)-p.h)<.02);
  assert(daeguWalkable(p));
  grade=Math.max(grade,Math.abs(mountainRoad.points[p.index+1].h-p.h)/p.len);
  for(const side of [-1,1]){
    const pos={x:p.x-side*1.8*p.dz,z:p.z+side*1.8*p.dx,heading:p.heading,model:"peak"};
    assert(carFits(pos),p.s+"m");
    const edge={...pos,x:p.x-(p.width+1.86)*side*p.dz,z:p.z+(p.width+1.86)*side*p.dx};
    if(carFits(edge)){
      assert.equal(side,-1);
      assert(Math.abs(p.s-mountainStops[4].s)<=12);
      assert(mountainAt(edge.x,edge.z)?.p.spur);
    }
  }
}
assert(grade<.16);
for(const s of [18160,19970,21100]){
  const p=mountainRoad.points.find(v=>v.s>s);
  assert(!carFits({...p,model:"bmw"}),"centre barrier "+s);
}
const path=drivingRoute(daeguPoint(mountainStops[0]),daeguPoint(mountainStops.at(-1)));
assert(path.length>2000);
const city=daeguPoint({x:2863.1,z:-1104}),summit=daeguPoint(mountainStops[2]);
for(const [a,b] of [[city,summit],[summit,city]]){
  const route=drivingRoute(a,b);
  assert(route.length>4000);
  let joins=0;
  for(let i=1;i<route.length;i++){
    const p=localDaegu(route[i-1]),q=localDaegu(route[i]);
    if(mountainZone(p.x,p.z)===mountainZone(q.x,q.z))continue;
    joins++;
    const dx=q.x-p.x,dz=q.z-p.z,heading=Math.atan2(dx,-dz)*180/Math.PI;
    assert(Math.hypot(dx,dz)<26);
    for(let j=0;j<=60;j++)for(const model of Object.keys(carSpecs))
      assert(carFits({x:p.x+dx*j/60,z:p.z+dz*j/60,heading,model}),model+" airport ramp");
  }
  assert.equal(joins,1);
}
for(const model of Object.keys(carSpecs)){
  const car=makeRentalCar(0x45788a,model,3);
  for(const p of mountainStops)assert(carFits({...p,model})&&carExit(p));
  const orig=car.group.children.length;
  for(let seat=0;seat<carSpecs[model].capacity;seat++){
    car.doors([{seat,open:1}]);const leaf=car.group.children.at(-1);
    assert(leaf.children[0].geometry.attributes.position.count>0,model+" seat "+seat);
    car.doors();assert.equal(car.group.children.length,orig);
  }
}
const t=doorTimeline(),me={id:"self",x:50000,y:40000,heading:0};
const frame=clock=>t.tick({me,peers:[],clock});
frame(0);me.daeguRide={kind:"car",model:"sedan"};frame(5);frame(405);
const model={group:new Group()};
for(let i=0;i<120;i++){
  model.group.rotation.y=0;
  t.pose(me,model,false);
  assert(Math.abs(model.group.rotation.x)<=.14);
}
assert(t.vehicles.get("self")[0].open>.9);frame(1000);assert.equal(t.vehicles.size,0);
console.log(shopCount,"shops,",mountainLength.toFixed(1),"metres, max grade",grade.toFixed(3),"all doors and lanes passed");