import assert from "node:assert/strict";
import * as layout from "../public/daegu-layout.js";
import {SIZE,cityGrid} from "../public/daegu-art-grid.js";
import {lanePlan} from "../public/daegu-lanes.js";
import {createDaeguRoadClearance} from "../public/daegu-road-clearance.js";
import {streetPlanting} from "../public/daegu-art-ground.js";

// Divided road, real median, side road crossing, bend, duplicate end node
// and footpath. A supported deck may be ignored, never its crossing road.
const road=(width,coords,kind="street")=>({kind,width,points:coords.map(([x,z])=>({x,z}))});
const north=road(8,[[-80,-6],[80,-6],[80,-6],[91,-21]]);
const south=road(8,[[80,6],[-80,6]]);
const crossing=road(5,[[-40,-25],[-40,25]],"alley");
const walk=road(1.6,[[0,-21],[0,20]],"walk");
const sample=[north,south,crossing,walk],index=createDaeguRoadClearance(sample);
assert.equal(createDaeguRoadClearance(sample),index);
assert(index.isClear(0,0,1.98));
assert(!index.isClear(0,0,2.01));
assert(!index.isClear(0,0,.1,{accept:()=>true}));
assert(!index.isClear(-40,-6,.1,{ignore:r=>r===north}));
assert(index.isClear(-22,-6,.1,{ignore:r=>r===north}));
assert(!index.isClear(85.5,-13.5));
assert(!index.isClear(91,-24.99));
assert(!index.isClear(-122,-6,39));
assert.equal(index.nearest(0,0),null);
const near=index.nearest(0,1,.5,{range:1});
assert.equal(near.road,south);
assert.equal(near.clearance,.5);
assert.equal(near.nz,-1);
assert.equal(near.ux,-1);
const moved=index.moveToVerge(-38,-3,1);
assert(moved&&index.isClear(moved.x,moved.z,1));
assert.equal(index.moveToVerge(-40,-6,1,{maxMove:1}),null);
assert.equal(index.moveToVerge(4,-3,1,{fits:()=>false}),null);

// Before the kerb fix, 11,684 of 48,757 generated tree anchors and 6,869 of
// 25,142 lamp bases fell inside asphalt across these 5,908 tiles. Verify
// the actual generator against the renderer's segments independently of
// the spatial index. Include every tile touched by a long diagonal road.
const grid=cityGrid(layout),tiles=new Set();
for(const r of layout.roads){
  if(r.kind!=="street"&&r.kind!=="alley")continue;
  for(let i=1;i<r.points.length;i++){
    const a=r.points[i-1],b=r.points[i],pad=r.width*.5+5;
    const bin=n=>Math.floor(n/SIZE);
    for(let u=bin(Math.min(a.x,b.x)-pad);u<=bin(Math.max(a.x,b.x)+pad);u++){
      for(let v=bin(Math.min(a.z,b.z)-pad);v<=bin(Math.max(a.z,b.z)+pad);v++){
        tiles.add(grid.at((u+.5)*SIZE,(v+.5)*SIZE));
      }
    }
  }
}
const noop=()=>{},lamp={pole:noop,beam:noop,box:noop,lamp:noop};
let trees=0,lamps=0;
const routes=new Map(["달구벌대로","신천대로","동대구로","앞산순환로","국채보상로"].map(name=>[name,0]));
for(const tile of tiles){
  const lanes=tile.roads.filter(l=>l.road.kind==="street"||l.road.kind==="alley");
  function check(x,z,tree){
    assert.equal(grid.at(x,z),tile);
    let best=3,name;
    for(const {a,dx,dz,len,road} of lanes){
      const plan=lanePlan(road),width=plan?.width??road.width;
      const u=x-a.x,v=z-a.z,t=Math.max(0,Math.min(1,(u*dx+v*dz)/(len*len)));
      const gap=Math.sqrt((u-t*dx)**2+(v-t*dz)**2)-width*.5;
      const required=/^(trunk|motorway)/.test(plan?.highway)?1.8:.8;
      if(gap<required-1e-6)assert.fail(`${tree?"tree":"lamp"} at ${x},${z} is ${gap} m from ${road.name}`);
      if(gap<best){best=gap;name=road.name;}
    }
    if(tree&&routes.has(name))routes.set(name,routes.get(name)+1);
  }
  streetPlanting({
    tree(x,z,h){assert(Number.isFinite(h));check(x,z,true);trees++;},
    frame(x,z){check(x,z,false);lamps++;return lamp;}
  },tile);
}
// Preserve the streetscape. Deleting the rows would also clear the lanes.
assert(trees>44000&&lamps>22000);
for(const [name,count] of routes)assert(count>90,name);
console.log(`Daegu: ${tiles.size} road tiles, ${trees} trees, ${lamps} lamps, 0 lane conflicts.`);
console.log(Object.fromEntries(routes));
