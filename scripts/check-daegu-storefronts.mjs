import assert from "node:assert/strict";
import {shops} from "../public/shopping-street.js";
import {checkout} from "../public/fashion.js";
import {streetFronts,cafe,pulse,studio} from "../public/daegu-fronts.js";
import {buildings,daeguWalkable,insideParcel,places} from "../public/daegu-layout.js";
import {stage,stagePillars} from "../public/daegu-sites.js";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";
import {coastName,drawCoastMap,travelDistricts} from "../public/daegu-region.js";
import {venueActions,pulseStreet} from "../public/daegu-venue.js";
import {daeguBikeDocks} from "../public/daegu-bike.js";
import {transitStops,nearbyStop,destinations} from "../public/daegu-transit.js";
import {homeSites} from "../public/economy-trade.js";
import {stands} from "../public/daegu-counters.js";
const pins=[];
drawCoastMap(null,()=>({}),(_,p,kind)=>pins.push({...p,kind}),false);
const marked=(p,kind)=>pins.find(q=>q.kind===kind&&Math.hypot(q.x-p.x,q.y-p.y)<.01);
assert.ok(daeguWalkable(stage));
for(const p of stagePillars)assert.equal(daeguWalkable(p),false);
for(const s of streetFronts.values()){
  const {x,z}=s.wall;
  const b=buildings.find(b=>b.footprint===s.footprint);
  assert.ok(b&&insideParcel(x-s.nx*.04,z-s.nz*.04,b),s.name+" building");
  assert.ok(!insideParcel(x+s.nx*.04,z+s.nz*.04,b),s.name+" wall");
  for(let i=.48;i<2.12;i+=.12)assert.ok(daeguWalkable({x:x+i*s.nx,z:z+i*s.nz}),s.name);
  const p=daeguPoint(s.access);
  assert.ok(marked(p,s===pulse||s===studio?"activity":"shop"),s.name+" pin");
  assert.ok(coastName(p).includes(s.name),s.name+" name");
}
assert.deepEqual(venueActions(places.club),["pulseEnter"]);
assert.equal(pulseStreet(null).x,daeguPoint(pulse.access).x);
assert.equal(homeSites.daegu.x,daeguPoint(studio.access).x);
assert.ok(stands.some(p=>p.name===cafe.name&&p.x===cafe.access.x));
const buy=(position,state={},debit=()=>{})=>checkout(state,{skus:["outfit/sailor"]},{city:"daegu",position,debit});
const fashion=shops.daegu.filter(s=>s.kind==="fashion");
assert.equal(fashion.length,2);
for(const shop of fashion){
  const state={};
  let charged=0;
  buy(shop,state,price=>{charged+=price;});
  assert.equal(charged,4800);
  assert.deepEqual(state.wardrobe,["outfit/sailor"]);
  assert.throws(()=>buy(shop,state));
  assert.throws(()=>buy({...shop,daeguRide:{kind:"metro"}}));
}
assert.throws(()=>buy(homeSites.daegu));
assert.throws(()=>buy(shops.daegu.find(s=>s.kind==="hair")));
for(const p of daeguBikeDocks)assert.ok(marked(p.access,"bike"));
for(const q of transitStops){
  if(!destinations(q).length)continue;
  const pin=marked(daeguPoint(q),q.kind==="bus"?"bus":"subway");
  assert.ok(pin,q.name);assert.equal(nearbyStop(localDaegu(pin),q.kind),q);
}
assert.ok(marked(daeguPoint(places.station),"railway"));
assert.equal(travelDistricts["유람자전거"].length,10);
assert.equal(travelDistricts["도시철도"].length,39);
assert.equal(travelDistricts["시내버스"].length,10);
console.log(streetFronts.size,"mapped storefronts, two checkouts, plaza, stops and",pins.length,"categorized map pins passed.");
