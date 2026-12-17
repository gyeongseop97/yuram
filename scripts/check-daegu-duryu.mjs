import assert from "node:assert/strict";
import {places,buildings,daeguWalkable} from "../public/daegu-layout.js";
import {duryuLabels,seongdang,boardwalks} from "../public/daegu-duryu.js";
import {route,lineOpen} from "../public/daegu-path.js";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";
import {duryuFacade,duryuDetails,paintDuryu} from "../public/daegu-duryu-art.js";
import {SIZE,surfaceAt} from "../public/daegu-art-grid.js";

const spawn=places.dureau;
assert(daeguWalkable(spawn));
assert.equal(new Set(duryuLabels.map(p=>p.name)).size,duryuLabels.length);
assert(duryuLabels.length>=14);
for(const p of duryuLabels){
  assert(daeguWalkable(p),p.name);
  const path=route(daeguPoint(spawn),daeguPoint(p)).map(localDaegu);
  assert(path.length>0,p.name);
  let prev=spawn;
  for(const q of path){
    assert(lineOpen(prev,q),p.name);
    prev=q;
  }
  assert(Math.hypot(prev.x-p.x,prev.z-p.z)<.05,p.name);
}
assert(!daeguWalkable(seongdang));
assert(!daeguWalkable({x:-3230,z:1904}));
assert(!daeguWalkable({x:-3021,z:2507}));
for(const path of boardwalks){
  let prev;
  for(const [x,z] of path){
    assert(daeguWalkable({x,z}));
    if(prev)assert(lineOpen(prev,{x,z}));
    assert(Math.abs(surfaceAt(x,z)-surfaceAt(seongdang.x,seongdang.z))<.04);
    prev={x,z};
  }
}

// Verify all the streaming tiles together to catch missing or duplicated signs.
const noop=()=>{},signs=[];
const frame=()=>new Proxy({point:(x,y,z)=>({x,y,z}),sign:(x,y,z,w,h,text)=>signs.push(text)},
  {get:(t,k)=>t[k]??noop});
const kit={frame,far:{face:noop},tree:noop,shrub:noop};
const g=new Proxy({},{get:()=>noop});
for(let u=-28;u<=-18;u++)for(let v=10;v<=22;v++){
  const tile={u,v,x:(u+.5)*SIZE,z:(v+.5)*SIZE};
  paintDuryu(g,tile,u*SIZE,v*SIZE,6);
  duryuDetails(kit,tile);
}
assert.equal(signs.filter(t=>t==="두류공원").length,2);
assert.equal(signs.filter(t=>t==="2·28민주운동기념탑").length,1);
let custom=0;
for(const b of buildings)if(b.x< -3000&&b.z>1700&&b.z<2800&&duryuFacade(kit,b,frame(),b.w,b.d,.1))custom++;
assert.equal(custom,5);
console.log(`Duryu Park: ${custom} landmark buildings, ${duryuLabels.length} walkable destinations and Seongdang Pond crossings passed.`);
