import assert from "node:assert/strict";
import {daeguWalkable} from "../public/daegu-layout.js";
import {daeguPoint} from "../public/region-coordinates.js";
import {stalls,facades} from "../public/dongseong-market.js";
import {marketPeople} from "../public/dongseong-people.js";
import {closestMenu,nearbyStock} from "../public/daegu-food.js";
import {squareAct} from "../public/daegu-busking.js";
import {uses} from "../public/dongseong-tenants.js";
import {tradeName} from "../public/survey-frontages.js";

for(const city of ["seoul","pohang","gyeongju"]){
 const {uses}=await import("../public/"+city+"-uses.js");
 for(const [key,x,z] of Object.values(uses))assert(tradeName(key)&&Number.isFinite(x+z));
}
assert(Object.keys(uses).length>=83&&facades.length>=33);
assert.equal(stalls.length,8);
for(const s of stalls){
 const front={x:s.x+Math.sin(s.yaw)*1.5,z:s.z+Math.cos(s.yaw)*1.5};
 assert(daeguWalkable(front)&&!daeguWalkable(s));
 const p=daeguPoint(front),menu=closestMenu(p,()=>true);
 assert.equal(menu?.name,s.name);
 for(const item of menu.stock)assert(nearbyStock(p,item));
}
for(const [x,z] of [[-131.8,176.2],[106.3,148.5],[-264.6,54],[-309.08,307.4],[-248.07,323.56]])
 assert(nearbyStock(daeguPoint({x,z}),"coffee"),[x,z].join());
const clock=1795724489000;
for(const sparse of [true,false]){
 const list=marketPeople(clock,squareAct.spot,[],sparse);
 assert(list.length<=(sparse?20:44)&&list.length>=12);
 assert(list.some(p=>p.audience)&&list.some(p=>p.daeguRide?.kind==="busking"));
 assert(!marketPeople(clock,squareAct.spot,[{...squareAct.mic,daeguRide:{kind:"busking"}}],sparse).some(p=>p.daeguRide));
 assert(marketPeople(clock,daeguPoint(stalls[1]),[],sparse).some(p=>p.vendor));
 assert.equal(marketPeople(clock,{x:0,y:0},[],sparse).length,0);
}
console.log("동성로 점포, 노점 주문, 관객과 연주 교대 확인");
