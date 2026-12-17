import assert from "node:assert/strict";
import {baseKinds,canStand,defaultLayout,pieces,validLayout} from "../public/home-layout.js";
import {applyTrade,cargoCapacity,furnishings,properties} from "../public/economy-trade.js";

const kinds=furnishings.map(f=>f.kind);
const fresh={style:"indigo",furniture:[]};
const initial=defaultLayout(fresh);
assert.deepEqual(initial.map(p=>p.kind),baseKinds);
assert.equal(fresh.layout,undefined);
for(let mask=0;mask<1<<kinds.length;mask++){
  // Include every original and expanded furniture combination.
  const home={style:"sea",furniture:kinds.filter((_,i)=>mask&(1<<i))};
  const layout=defaultLayout(home);
  assert(validLayout(home,layout));
  assert.equal(layout.length,baseKinds.length+home.furniture.length);
  for(const item of layout)if(!pieces[item.kind].flat)assert(!canStand(layout,item.x,item.z));
  for(const x of [-.8,0,.8])for(const z of [2.5,2.95,3.6])assert(canStand(layout,x,z));
}
const change=(layout,kind,patch)=>layout.map(p=>p.kind===kind?{...p,...patch}:{...p});
const flat={...fresh,furniture:["rug"]};
const rugAtDoor=change(defaultLayout(flat),"rug",{x:0,z:2.7});
assert(validLayout(flat,rugAtDoor));
assert(canStand(rugAtDoor,0,2.7));
assert(!canStand(rugAtDoor,0,3.8));
assert(!canStand(rugAtDoor,-4.76,0));
assert(!canStand(rugAtDoor,Infinity,0));
assert(!canStand(rugAtDoor,NaN,0));

const rotated=change(initial,"sofa",{x:-4.3,z:1,r:1});
assert(validLayout(fresh,rotated));
assert(!validLayout(fresh,change(rotated,"sofa",{r:2})));
assert(!canStand(rotated,-4.3,2.5));
assert(canStand(rotated,-4.3,2.6));
assert(!canStand(rotated,-3.55,1));
assert(canStand(rotated,-3.45,1));
assert(canStand(rotated,-3.55,2.5)); // enough room around a rounded player

const state={cash:1_000_000,homes:{}};
const ctx={city:"seoul",debit(n){
  if(state.cash<n)throw Error("잔액 부족");
  state.cash-=n;
}};
const submit=cmd=>applyTrade(state,{city:ctx.city,...cmd},ctx);
function reject(cmd){
  const before=structuredClone(state);
  assert.throws(()=>submit(cmd));
  assert.deepEqual(state,before);
}
reject({type:"homeLayout",layout:initial});
submit({type:"homeBuy"});
const home=state.homes.seoul;
assert.equal(state.cash,1_000_000-properties.seoul.price);
reject({type:"homeLayout",city:"pohang",layout:initial});
for(const layout of [null,{},[null,...initial.slice(1)],initial.slice(1),[...initial,initial[0]],
  ...[{x:NaN},{z:-Infinity},{x:"0"},{z:4},{r:-1},{r:4},{r:.5},{r:"1"},
    {kind:"sofa"},{kind:"plant"},{kind:"__proto__"},{x:0,z:2.95},{x:0,z:-2.2}]
    .map(patch=>change(initial,"lamp",patch))]){
  reject({type:"homeLayout",layout});
}

// Save a rearrangement with the lamp on the future fridge site.
const moved=change(rotated,"lamp",{x:pieces.cooler.x,z:pieces.cooler.z});
const outbound=change(moved,"lamp",{junk:"never persist"});
submit({type:"homeLayout",layout:outbound});
outbound[0].x=101;
assert.deepEqual(home.layout,moved);
const rendering=defaultLayout(home);
rendering[0].z=77;
assert.deepEqual(home.layout,moved);
const prev=state.cash;
state.cash=0;
reject({type:"homeFurnish",kind:"cooler"});
state.cash=prev;
for(const kind of kinds){
  const before=structuredClone(home.layout);
  submit({type:"homeFurnish",kind});
  assert(validLayout(home,home.layout));
  assert.deepEqual(home.layout.slice(0,before.length),before);
  reject({type:"homeFurnish",kind});
}
assert.equal(cargoCapacity(state),9);
assert.equal(state.cash,prev-furnishings.reduce((sum,p)=>sum+p.price,0));
submit({type:"homeStyle",style:"sea"});
assert.deepEqual(home.layout.slice(0,4),moved);
const reload=JSON.parse(JSON.stringify(home));
assert.deepEqual(defaultLayout(reload),home.layout);
reject({type:"homeLayout",layout:moved});
console.log("3D homes passed. Legacy furnishings, collisions, spawn, rotations, storage and purchases checked.");
