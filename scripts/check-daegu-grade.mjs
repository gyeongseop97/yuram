import assert from "node:assert/strict";
import {grade,lakeSurface} from "../public/daegu-grade.js";
import {surfaceAt} from "../public/daegu-art-grid.js";
import {elevation} from "../public/daegu-terrain.js";
import {roads} from "../public/daegu-layout.js";
import {places,cableTop,cableBase,mast,stage} from "../public/daegu-sites.js";
import {lake,river} from "../public/daegu-water.js";

// Include both footways and retail frontages, not just road centrelines.
const counts={"동성로":0,"동성로6길":0};
for(const {name,points} of roads){
  if(!Object.hasOwn(counts,name))continue;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
    if(!d)continue;
    for(const offset of [-12,-6,0,6,12])for(let j=0;j<=Math.ceil(d);j++){
      const t=Math.min(j/d,1),x=a.x+dx*t+offset*dz/d,z=a.z+dz*t-offset*dx/d;
      // The continuation to Daegu Station climbs out of the pedestrian zone.
      if(name==="동성로"&&z< -216)continue;
      assert.equal(grade(x,z),0,`${name} terrain at ${x},${z}`);
      assert.equal(surfaceAt(x,z),0,`${name} walking height at ${x},${z}`);
      counts[name]++;
    }
  }
}
assert.ok(counts["동성로"]>4000&&counts["동성로6길"]>2000);
for(const p of [stage,places.venue,places.dongseong,{x:2,z:-55}])assert.equal(surfaceAt(p.x,p.z),0);

// Check the actual slopes of BOTH rendered triangles at every 3 m step,
// including the seams where the graded approach rejoins measured terrain.
let peak=0,maxGap=0;
for(let z=-528;z<=456;z+=3)for(let x=-561;x<=648;x+=3){
  const a=grade(x,z),b=grade(x+3,z),c=grade(x,z+3),d=grade(x+3,z+3);
  peak=Math.max(peak,Math.hypot(b-a,d-b)/3,Math.hypot(d-c,c-a)/3);
  const centre=surfaceAt(x+1.5,z+1.5);
  assert.equal(centre,(a+d)*.5);
  maxGap=Math.max(maxGap,Math.abs(centre-grade(x+1.5,z+1.5)));
}
assert.ok(peak<.045,`steep downtown transition: ${peak}`);
assert.ok(maxGap<.02,`ground and walkable surface diverged by ${maxGap} m`);

const datum=elevation(10,20);
for(const p of [cableBase,cableTop,mast,places.station,places.daegu,places.seomun,places.gyesan,
  places.gyodong,places.samdeok,places.kim,places.dureau,places.sincheon]){
  assert.equal(grade(p.x,p.z),elevation(p.x,p.z)-datum,p.name);
}
for(const p of river.points){
  if(Math.abs(p.z)<700)assert.equal(grade(p.x,p.z),elevation(p.x,p.z)-datum);
}
assert.equal(lakeSurface,elevation(lake.x,lake.z)-datum-.13);
for(const {x,z} of lake.points)assert.equal(grade(x,z),lakeSurface+.13);
console.log("Flat shopping street samples",counts,"peak approach slope",(peak*100).toFixed(2)+"%",
  "max walking height error",(maxGap*1000).toFixed(1)+" mm","Apsan",grade(cableBase.x,cableBase.z).toFixed(2)+" m");
