import assert from "node:assert/strict";
import {Group} from "three";
import * as layout from "../public/daegu-layout.js";
import {cityGrid,surfaceAt} from "../public/daegu-art-grid.js";
import {lanePlan} from "../public/daegu-lanes.js";
import {activateSidewalks,sidewalkSections,pavementRise,curbHeight} from "../public/daegu-sidewalk.js";
import {buildWalkway} from "../public/daegu-sidewalk-scene.js";
import {createOverpasses} from "../public/daegu-overpass-scene.js";
import {westernTunnels} from "../public/daegu-underpass.js";
import {roadHeight,deckSections} from "../public/daegu-overpass.js";
import {carFits} from "../public/daegu-car-motion.js";
import {walkClear} from "../public/daegu-footing.js";
import {registerTrunk,registerRail,obstaclesSince,obstacleCount,receiveObstacles,obstacleBox} from "../public/daegu-obstacles.js";

const grid=cityGrid(layout);
const tile=grid.at(-6724,2119),walks=sidewalkSections(tile);
assert.equal(curbHeight,.15);
assert(walks.some(({a,b})=>a.h===0||b.h===0),"missing kerb ramp");
assert(walks.some(({a,b})=>a.h===curbHeight&&b.h===curbHeight));
const g=buildWalkway(walks);
for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite));
assert(g.index.array.every(i=>i<g.attributes.position.count));
assert.equal(g.groups.length,2);
const release=activateSidewalks(walks);
for(const {a,b} of walks){
  const x=(a.x+b.x+a.nx+b.nx)/2,z=(a.z+b.z+a.nz+b.nz)/2;
  assert(Math.abs(pavementRise(x,z)-(a.h+b.h)/2)<.01);
}
release();
for(const {a} of walks)assert.equal(pavementRise(a.x+a.nx,a.z+a.nz),0);
g.dispose();

// The grade-separated interchange must stay open on both lane centres,
// including when the adjacent viaduct and guardrails are fully loaded.
const update=createOverpasses(new Group());
const camera={position:{x:-11405,z:2091}};
update(camera,"high");
const count=obstacleCount();
assert(count>0);
const tunnel=layout.roads.find(r=>r.tunnel&&r.points[0]===layout.roads[14560].points.at(-1));
assert.equal(tunnel.points.at(-1),layout.roads[14567].points[0]);
let checks=0;
for(const r of [layout.roads[14560],tunnel,layout.roads[14567]]){
  const plan=lanePlan(r);
  assert.equal(plan.count,2);
  assert.equal(plan.width,6);
  for(let j=1;j<r.points.length;j++){
    const a=r.points[j-1],b=r.points[j],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
    for(let i=0;i<d;i+=.25)for(const side of [-1.5,1.5]){
      const x=a.x+(dx*i-dz*side)/d,z=a.z+(dz*i+dx*side)/d;
      const hit=obstacleBox(x,z,Math.atan2(dx,-dz)*180/Math.PI,1.02,2.55,surfaceAt(x,z));
      assert(!hit,"blocked lane "+JSON.stringify({x,z,hit}));
      checks++;
    }
  }
}
camera.position={x:2500,z:-700};
update(camera,"low");
camera.position={x:-11405,z:2091};
update(camera,"high");
const loaded=obstacleCount();
receiveObstacles(obstaclesSince(0));
assert.equal(obstacleCount(),loaded,"streaming duplicates");
for(const r of westernTunnels){
  camera.position=r.points[0];
  update(camera,"high");
}
assert.equal(westernTunnels.length,3);
for(const r of [...westernTunnels,...[13578,13855,14605,9034,14290,14040].map(i=>layout.roads[i])]){
  const n=r.kind==="alley"?2:lanePlan(r).count;
  assert.equal(n,r.kind==="alley"?2:6);
  for(let j=1;j<r.points.length;j++){
    const a=r.points[j-1],b=r.points[j],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
    for(let u=0;u<d;u+=.5)for(let i=0;i<n;i++){
      const side=(i+.5-n/2)*r.width/n;
      const x=a.x+(dx*u-dz*side)/d,z=a.z+(dz*u+dx*side)/d;
      const h=surfaceAt(x,z),heading=Math.atan2(dx,-dz)*180/Math.PI;
      assert(carFits({x,z,h,heading,model:"sedan"}),"blocked lane "+[r.name,x,z,i]);
      checks++;
    }
  }
}
const upper=new Set([14288,14287,13604,14284,14721,14722,14723,14724,14224,14738,13678,13638,13672,13597,13611,14702,13530,13616]);
for(const {a,ux,uz,len,id,road} of deckSections()){
  if(!upper.has(id))continue;
  const heading=Math.atan2(ux,-uz)*180/Math.PI;
  for(let i=0;i<len;i+=.5){
    const x=a.x+i*ux,z=a.z+i*uz,h=roadHeight(x,z,null,road);
    assert(!obstacleBox(x,z,heading,1.02,2.55,h),"rail across deck "+[id,x,z]);
    checks++;
  }
}
const x=44,z=98,h=surfaceAt(x,z);
registerTrunk(x,z,h,.19,4);
assert(!walkClear({x,z}));
assert(walkClear({x:x+1,z}));
registerRail(x-4,z+3,h,x+4,z+3,h);
assert(!walkClear({x,z:z+4},{x,z:z+2}),"walking through a fence");
assert(walkClear({x,z:z+4},{x,z:z+5}));
registerRail(x-4,z+5,h+6,x+4,z+5,h+6);
assert(walkClear({x,z:z+5}),"overhead fence");
console.log({sections:walks.length,checks,obstacles:count});
