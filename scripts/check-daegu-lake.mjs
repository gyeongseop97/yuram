import assert from "node:assert/strict";
import {lakeLoop} from "../public/daegu-lakeside.js";
import {lakeFootprints} from "../public/daegu-lake-footprints.js";
import {lake,openWater,shoreDistance,moorings,rookery} from "../public/daegu-water.js";
import {surfaceAt} from "../public/daegu-art-grid.js";
import {daeguWalkable,roads,buildings,benches,places} from "../public/daegu-layout.js";
import {lakeSurface} from "../public/daegu-grade.js";
import {launch} from "../public/daegu-travel.js";

function follow(path,sample){
  let length=0;
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz),n=Math.ceil(d/.36);
    if(!n)continue;
    let prev=surfaceAt(a.x,a.z);
    for(let j=0;j<=n;j++){
      const x=a.x+dx*j/n,z=a.z+dz*j/n,y=surfaceAt(x,z);
      sample({x,z},y,Math.abs(y-prev)*n/d);
      prev=y;
    }
    length+=d;
  }
  return length;
}

assert.deepEqual(lakeLoop[0],lakeLoop.at(-1));
let peak=0;
const distance=follow(lakeLoop,(p,y,slope)=>{
  assert.ok(daeguWalkable(p),"blocked lake trail "+JSON.stringify(p));
  assert.ok(shoreDistance(p.x,p.z)>1.5);
  assert.ok(Math.abs(y-lakeSurface-.13)<.02);
  peak=Math.max(peak,slope);
});
assert.ok(distance>1800&&peak<.02);
for(const r of roads){
  if(!["수성못길","용학로"].includes(r.name)||r.width!==8)continue;
  follow(r.points,(p,y,slope)=>{
    if(p.x<1500||p.x>2500||p.z>4824)return;
    assert.ok(daeguWalkable(p),"blocked road "+JSON.stringify(p));
    assert.ok(slope<.09,"steep road "+JSON.stringify(p));
  });
}
assert.ok(lakeFootprints.length>=45);
for(const f of lakeFootprints){
  const centre={x:0,z:0};
  for(const p of f.points){
    assert.ok(!lake.has(p.x,p.z));
    centre.x+=p.x/f.points.length;centre.z+=p.z/f.points.length;
  }
  assert.ok(buildings.some(b=>Math.hypot(b.x-centre.x,b.z-centre.z)<6));
}
for(const p of benches.filter(b=>b.z>4400&&b.x>1660))assert.ok(daeguWalkable(p));
assert.ok(daeguWalkable(places.suseong)&&openWater(launch));
for(const b of moorings)assert.ok(lake.has(b.x,b.z)&&!openWater(b));
assert.ok(!openWater(rookery)&&!openWater({x:lake.x,z:lake.z+7}));
// Depart through the fairway, make a full circuit and return. The island,
// central fountain and berth envelopes must leave a continuous boat route.
const course=[launch,{x:launch.x,z:4525},{x:2280,z:4543},{x:2300,z:4715},
  {x:2135,z:4680},{x:1930,z:4655},{x:1730,z:4655},{x:1750,z:4515},
  {x:launch.x,z:4525},launch];
follow(course,p=>assert.ok(openWater(p),"obstructed boat course "+JSON.stringify(p)));
for(const p of [{x:1414,z:4519},{x:1445,z:4542}])assert.ok(!daeguWalkable(p));
assert.ok(daeguWalkable({x:1430,z:4530}));
console.log("Suseong lake",distance.toFixed(1),"m walk, peak grade",(peak*100).toFixed(3)+"%,",lakeFootprints.length,"supplemental buildings,",moorings.length,"berths and boat circuit passed.");
