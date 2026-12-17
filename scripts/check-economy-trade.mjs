import assert from "node:assert/strict";
import {applyTrade,cargoCapacity,cargoCount,cargoValue,furnishings,homeSites,properties,quote,quotePeriod,specialties} from "../public/economy-trade.js";

import {walkable,planWalk,spawn} from "../public/layout.js";
import {coastWalkable as coastal,coastWalkingRoute,destinations} from "../public/coast-region.js";
import {coastWalkable as historic,spaceWalkRoute,travelStops} from "../public/gyeongju-region.js";

import {coastWalkable as daegu,spaceWalkRoute as cityWalk,platformArrival} from "../public/daegu-region.js";
const maps={
  daegu:[daegu,cityWalk,platformArrival],
  seoul:[walkable,planWalk,spawn],
  pohang:[coastal,coastWalkingRoute,destinations[2]],
  gyeongju:[historic,spaceWalkRoute,travelStops.townBus]
};
for(const [city,[canStand,route,from]] of Object.entries(maps)){
  const point=homeSites[city];
  assert(canStand(point.x,point.y),point.name);
  const end=route(from,point).at(-1);
  assert(end&&Math.hypot(end.x-point.x,end.y-point.y)<1.2,point.name+" 진입 경로");
  assert(properties[city].address&&point.name.includes(properties[city].name));
}

const start=quotePeriod*1945000;
const state={cargo:[],homes:{},cash:1000000};
const ctx={
  city:"seoul",now:start,
  debit(amount){
    assert(Number.isSafeInteger(amount)&&amount>0);
    if(amount>state.cash)throw Error("잔액 부족");
    state.cash-=amount;
  },
  credit(amount){
    assert(Number.isSafeInteger(amount)&&amount>0);
    state.cash+=amount;
  }
};
const act=cmd=>applyTrade(state,cmd,ctx);
function reject(cmd){
  const saved=structuredClone(state);
  assert.throws(()=>act(cmd));
  assert.deepEqual(state,saved);
}
assert.equal(specialties.length,8);
assert.equal(cargoCapacity(state),6);
for(const item of specialties){
  for(const city of Object.keys(properties)){
    const prices=Array.from({length:12},(_,i)=>quote(item,city,start+i*quotePeriod));
    assert(new Set(prices).size>1);
    assert.equal(prices[0],quote(item,city,start+quotePeriod-1));
    if(city!==item.origin)assert(prices.every(p=>p>quote(item,item.origin,start)));
  }
}
const item=specialties[0],unit=quote(item,ctx.city,ctx.now);
const buy={type:"tradeBuy",kind:item.kind,qty:2,unit};
for(const qty of [0,-1,1.1,7,"1",NaN,Infinity])reject({...buy,qty});
reject({...buy,unit:1});reject({...buy,kind:"crab"});reject({...buy,kind:"__proto__"});
act(buy);act({...buy,qty:4});
const first=state.cargo[0],second=state.cargo[1];
assert.notEqual(first.id,second.id);
assert.equal(cargoCount(state),6);
reject(buy);
assert(cargoValue(first,ctx.city,start).profit<0);
assert.equal(state.cash,1000000-unit*6);
ctx.city="pohang";
const fresh=cargoValue(first,ctx.city,start);
assert.equal(fresh.percent,100);
assert(fresh.profit>0);
assert.equal(cargoValue(first,"pohang",first.freshUntil).percent,85);
assert.equal(cargoValue(first,"pohang",first.freshUntil+80000000).percent,40);
const sell={type:"tradeSell",id:first.id,unit:fresh.unit};
reject({...sell,unit:1000000});
act(sell);reject(sell);
assert.equal(state.cash,1000000-unit*6+fresh.total);
ctx.now=first.freshUntil+80000000;
reject({...sell,id:second.id});
act({...sell,id:second.id,unit:cargoValue(second,ctx.city,ctx.now).unit});
assert.equal(cargoCount(state),0);

const home={type:"homeBuy",city:ctx.city};
const furniture={type:"homeFurnish",city:ctx.city,kind:"cabinet"};
reject({...home,city:"seoul"});reject(furniture);
state.cash=properties.pohang.price-1;
reject(home);
state.cash=1000000;
act(home);reject(home);
assert.equal(state.cash,1000000-properties.pohang.price);
assert.equal(cargoCapacity(state),7);
reject({...furniture,kind:"__proto__"});
act(furniture);reject(furniture);
assert.equal(cargoCapacity(state),9);
const style={type:"homeStyle",city:ctx.city,style:"clay"};
reject({...style,style:"__proto__"});
act(style);
assert.equal(state.homes.pohang.style,"clay");
const crab=specialties.find(g=>g.kind==="crab");
const fish={type:"tradeBuy",kind:"crab",qty:1,unit:quote(crab,ctx.city,ctx.now)};
act(fish);
act({...furniture,kind:"cooler"});
act(fish);
assert.equal(state.cargo[0].freshUntil,ctx.now+crab.minutes*60000);
assert.equal(state.cargo[1].freshUntil,ctx.now+crab.minutes*120000);
ctx.city="gyeongju";
reject(style);
assert.equal(cargoCapacity(state),9);
act({...home,city:ctx.city});
assert.equal(cargoCapacity(state),10);
assert.equal(state.homes.pohang.furniture.length,2);
assert.equal(state.homes.gyeongju.furniture.length,0);
for(const p of furnishings)act({...furniture,city:ctx.city,kind:p.kind});
assert.equal(cargoCapacity(state),12);
console.log("Regional trade, prices, freshness, settlement, property and furnishings passed.");
