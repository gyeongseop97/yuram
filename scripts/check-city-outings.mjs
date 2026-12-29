import assert from "node:assert/strict";
import {marketPeople} from "../public/dongseong-people.js";
import {shopper,outingPlan} from "../public/dongseong-outings.js";
import {daeguPoint} from "../public/region-coordinates.js";
import {catalog} from "../public/fashion.js";
import {menus} from "../public/daegu-food.js";
import {shopPrice} from "../public/economy.js";

const clock=1795724489000,actions=new Set();
for(const q of outingPlan()){
 const start=clock-(clock+q.offset)%q.period;
 const first=shopper(q,start),paid=shopper(q,start+3501);
 const next=shopper(q,start+q.period/2+3501);
 assert.equal(first.budget,first.cash);
 for(const [p,before] of [[paid,first],[next,paid]]){
   assert(p.cash>=0&&p.cash<=before.cash);
   if(!p.purchase)continue;
   actions.add(p.action);
   if(p.action==="shop"){
     const i=catalog.find(item=>item.id===p.purchase&&p.look[item.slot]===item.id);
     assert(i);
     assert.equal(before.cash-p.cash,i.price);
     actions.add(i.slot);
   }else{
     assert(menus[p.store].includes(p.purchase));
     assert.equal(before.cash-p.cash,shopPrice(p.purchase));
     assert.equal(p.item.kind,p.purchase);
     if(p.action==="drink")assert(p.blushLevel&&p.alcoholGlasses);
   }
 }
 assert.deepEqual(shopper(q,start+3501),paid);
}
for(const anchor of [daeguPoint({x:-47,z:22}),daeguPoint({x:-1,z:-18})]){
 for(let i=0;i<160;i++){
   const list=marketPeople(clock+i*1000,anchor,[],false);
   assert(list.length>=35&&list.length<=44);
   assert(list.filter(q=>q.chat).length<=1);
   for(const p of list){
     if(p.action)actions.add(p.action);
     if(p.gesture)actions.add(p.gesture.kind);
   }
 }
}
for(const action of ["eat","drink","back","outfit","date","heart","quarrel","punch"])assert(actions.has(action),action);
console.log("Store purchases, pairs and crowd limits passed");