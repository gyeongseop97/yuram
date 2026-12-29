import assert from "node:assert/strict";
import {surveyMenu} from "../public/survey-food.js";
import {counters} from "../public/survey-doors.js";
import {shopPrice} from "../public/economy.js";
import {inBounds} from "../public/pohang-layout.js";
import {gyeongjuWalkable} from "../public/gyeongju-layout.js";
import {stationWalkable} from "../public/station-layout.js";
import {westWalkable} from "../public/west-district-layout.js";
import {seaPoint,localGyeongju,inGyeongjuSpace,inCoastSpace} from "../public/region-coordinates.js";
assert(counters.length>=140);
for(const [,x,y] of counters){
 const p={x,y},shop=surveyMenu(p,()=>true);
 assert(inGyeongjuSpace(p)?gyeongjuWalkable(localGyeongju(p)):inCoastSpace(p)?inBounds(seaPoint(p)):
   stationWalkable(x,y)||westWalkable(x,y),JSON.stringify(p));
 assert.equal(shop.x,x);assert.equal(shop.y,y);
 assert.equal(surveyMenu(p,()=>false),null);
 for(const item of shop.stock){
   assert(shopPrice(item)>0);
   assert.equal(surveyMenu(p,null,item),shop);
 }
 assert.equal(surveyMenu(p,null,"not-sold"),null);
}
assert(!surveyMenu({x:50000,y:40000}));
console.log("실제 업종 기반 매장 입구·재고·결제 위치",counters.length);
