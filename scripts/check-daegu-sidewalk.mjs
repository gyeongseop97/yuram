import assert from "node:assert/strict";
import {Group} from "three";
import * as layout from "../public/daegu-layout.js";
import {cityGrid,surfaceAt,groundAt} from "../public/daegu-art-grid.js";
import {laneGeometry,lanePlan} from "../public/daegu-lanes.js";
import {spans,gangchangSections,gangchangSetback,bridgeLevel} from "../public/daegu-west-bridges.js";
import {westBridges} from "../public/daegu-west-bridge-scene.js";
import {gangchangWidth} from "../public/daegu-carriageways.js";
import {activateSidewalks,sidewalkSections,pavementRise,curbHeight,gutter,stoneWidth} from "../public/daegu-sidewalk.js";
import {terrain} from "../public/daegu-art-terrain.js";
import {buildWalkway} from "../public/daegu-sidewalk-scene.js";
import {createOverpasses} from "../public/daegu-overpass-scene.js";
import {westernTunnels} from "../public/daegu-underpass.js";
import {roadHeight,deckSections} from "../public/daegu-overpass.js";
import {carFits,carExit,drivingHeight} from "../public/daegu-car-motion.js";
import {walkClear,trackWalker,walkerFloor} from "../public/daegu-footing.js";
import {registerTrunk,registerRail,obstaclesSince,obstacleCount,receiveObstacles,obstacleBox} from "../public/daegu-obstacles.js";

const grid=cityGrid(layout);
const tile=grid.at(-6724,2119),walks=sidewalkSections(tile);
assert.equal(curbHeight,.15);
assert(walks.some(({a,b})=>a.h===0||b.h===0),"missing kerb ramp");
assert(walks.some(({a,b})=>a.h===curbHeight&&b.h===curbHeight));
const ground=terrain(tile,3);
const g=buildWalkway(walks,tile,ground);
for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite));
assert(g.index.array.every(i=>i<g.attributes.position.count));
assert.deepEqual(g.groups.map(b=>b.materialIndex),[0,1,2],"stone, paving and original ground");
assert.equal(g.groups.reduce((t,b)=>t+b.count,0),g.index.count);
const release=activateSidewalks(walks);
for(const {a,b,verge} of walks){
  const offset=verge?stoneWidth*.5:1;
  const x=(a.x+b.x+offset*(a.nx+b.nx))/2,z=(a.z+b.z+offset*(a.nz+b.nz))/2;
  assert(Math.abs(pavementRise(x,z)-(a.h+b.h)/2)<.01);
}
release();
for(const {a} of walks)assert.equal(pavementRise(a.x+a.nx,a.z+a.nz),0);
g.dispose();ground.dispose();

// Each side of a slip road, an underpass approach and a narrow local
// road gets a real kerb. Grass must blend down behind it. A crossing
// motorway's high-level shadow must not carve a gap in the shoulder.
for(const id of [14560,14567,14568,14632,14040,14290,13816]){
  const r=layout.roads[id],p=r.points[0];
  const list=grid.around(p,160).flatMap(t=>sidewalkSections(t).filter(s=>s.r===r));
  for(const side of [-1,1]){
    const flat=list.filter(s=>s.side===side&&s.a.h===curbHeight&&s.b.h===curbHeight);
    assert(flat.length>=2,"missing raised edge "+[id,side]);
    const {a,b,verge}=flat[Math.floor(flat.length/2)];
    const dispose=activateSidewalks(list);
    const rise=v=>pavementRise((a.x+b.x+v*(a.nx+b.nx))/2,(a.z+b.z+v*(a.nz+b.nz))/2);
    assert.equal(rise(-gutter),0);
    assert.equal(rise(stoneWidth/2),curbHeight);
    if(verge){
      const middle=rise((a.width+b.width+2*stoneWidth)/4);
      assert(middle>0&&middle<curbHeight,"missing sloped verge "+id);
      assert.equal(rise(Math.max(a.width,b.width)+.15),0);
    }else assert.equal(rise(.8),curbHeight);
    dispose();
  }
}

const approaches=layout.roads.filter(r=>r.dasaApproach);
assert.equal(approaches.length,2);
for(const r of approaches){
  const plan=lanePlan(r),cut=laneGeometry(r).stops[0]?.p.d;
  assert.equal(plan.count,3);
  assert.equal(plan.width,9.6);
  const rows=grid.around(r.points[0],200).flatMap(t=>sidewalkSections(t).filter(s=>s.r===r));
  for(const side of [-1,1])assert(rows.some(s=>s.side===side&&s.a.h===curbHeight));
  assert(rows.every(s=>s.verge||s.side===1&&s.b.u>=cut-10&&s.b.u<=cut+2));
  if(cut)assert(rows.some(s=>!s.verge),"northbound signal footpath");
}
for(const deck of spans){
  if(deck.path)continue;
  const sample=gangchangSections(deck,3);
  for(const s of sample){
    const v=Math.min(s.d,deck.total-s.d)-gangchangSetback;
    if(Math.abs(v)<3)continue;
    for(const side of [-1,1]){
      const at=d=>{const [x,,z]=s.at(d*side,0);return pavementRise(x,z);};
      assert.equal(at(gangchangWidth/2-.1),0,"raised driving lane");
      assert.equal(at(gangchangWidth/2+.65),v>0?curbHeight:0,"deck kerb through turning path");
    }
  }
}

// Include hairpins and the narrow-to-wide transition. Car contact uses
// all nearby edges, so register all of them before probing each lane.
let tyreChecks=0;
for(const r of [...approaches,...[14560,14567,14632,14652,14653,809,9181,14040,14290,13816,13542,13826].map(id=>layout.roads[id])]){
  const id=layout.roads.indexOf(r);
  const tiles=new Set(r.points.flatMap(p=>grid.around(p,190)));
  const unregister=activateSidewalks([...tiles].flatMap(sidewalkSections));
  const n=lanePlan(r)?.count??2;
  for(let i=1;i<r.points.length;i++){
    const a=r.points[i-1],b=r.points[i],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
    for(let j=0;j<n;j++)for(let u=0;u<d;u+=.25){
      const v=((j+.5)/n-.5)*r.width,x=a.x+(dx*u-dz*v)/d,z=a.z+(dz*u+dx*v)/d;
      assert.equal(pavementRise(x,z),0,"raised lane centre "+[id,x,z]);
      tyreChecks++;
    }
  }
  unregister();
}

// The grade-separated interchange must stay open on every lane centre,
// including when the adjacent viaduct and guardrails are fully loaded.
const update=createOverpasses(new Group());
const camera={position:{x:-11355,z:1820}};
update(camera,"high");
camera.position={x:-11405,z:2091};
update(camera,"high");
const count=obstacleCount();
assert(count>0);
const tunnel=layout.roads.find(r=>r.tunnel&&r.points[0]===layout.roads[14560].points.at(-1));
assert.equal(tunnel.points.at(-1),layout.roads[14567].points[0]);
let checks=0;
for(const r of [layout.roads[14560],tunnel,layout.roads[14567],layout.roads[14632],layout.roads[14652],layout.roads[14653],...approaches]){
  const plan=lanePlan(r);
  if(!r.dasaApproach){
    const ramp=plan.highway==="motorway_link";
    assert.equal(plan.count,ramp?1:2);
    assert.equal(plan.width,ramp?3.65:r===layout.roads[14632]?6.6:6);
  }
  for(let j=1;j<r.points.length;j++){
    const a=r.points[j-1],b=r.points[j],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
    for(let i=0;i<d;i+=.25)for(let k=0;k<plan.count;k++){
      const side=(k+.5-plan.count*.5)*plan.laneWidth;
      const x=a.x+(dx*i-dz*side)/d,z=a.z+(dz*i+dx*side)/d;
      const h=roadHeight(x,z,null,r),heading=Math.atan2(dx,-dz)*180/Math.PI;
      const hit=obstacleBox(x,z,heading,1.02,2.55,h);
      assert(!hit,"blocked lane "+JSON.stringify({x,z,hit}));
      assert(carFits({x,z,h,heading,model:"sedan"}),"blocked merge "+[x,z]);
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
// The same XY is a bridge lane above and a service road below. Approach
// from both directions, preserving the last vehicle and pedestrian levels.
westBridges(new Group())({x:-11175,z:1690});
const unregister=activateSidewalks(grid.around({x:-11175,z:1690},270).flatMap(sidewalkSections));
let exits=0;
for(const id of [13832,14715])for(const sign of [-1,1]){
  const r=layout.roads[id],[a,b]=r.points.slice(-2),d=Math.hypot(b.x-a.x,b.z-a.z);
  const dx=(b.x-a.x)*sign/d,dz=(b.z-a.z)*sign/d,heading=Math.atan2(dx,-dz)*180/Math.PI;
  const p=sign>0?a:b,offset=id===13832?1.6:1;
  let h;
  for(let t=0;t<d;t+=1){
    const x=p.x+dx*t-dz*offset,z=p.z+dz*t+dx*offset;
    h=drivingHeight(x,z,h);
    const upper=bridgeLevel(x,z);
    if(upper===undefined)continue;
    assert(upper-h>4.5&&Math.abs(h-groundAt(x,z))<.015,"snapped to bridge "+id);
    assert(Math.abs(roadHeight(x,z,null,r)-h)<.015);
    assert(Math.abs(roadHeight(x,z,upper)-upper)<.015);
    const pose={x,z,h,heading,model:"sedan"};
    assert(carFits(pose),"bridge furniture blocking lower road");
    const exit=carExit(pose);
    assert(exit,"cannot step out under bridge");
    trackWalker(exit.x,exit.z,h);
    assert.equal(walkerFloor(exit.x,exit.z),groundAt(exit.x,exit.z));
    assert(walkClear(exit,pose),"upper guardrail obstructs lower walkway");
    exits++;
  }
}
trackWalker(0,0);unregister();
assert(exits>120);
assert(Math.abs(surfaceAt(-11025.7,1834)-surfaceAt(-11018.7,1754))<1,"Paho approach slope");
const x=44,z=98,h=surfaceAt(x,z);
registerTrunk(x,z,h,.19,4);
assert(!walkClear({x,z}));
assert(walkClear({x:x+1,z}));
registerRail(x-4,z+3,h,x+4,z+3,h);
assert(!walkClear({x,z:z+4},{x,z:z+2}),"walking through a fence");
assert(walkClear({x,z:z+4},{x,z:z+5}));
registerRail(x-4,z+5,h+6,x+4,z+5,h+6);
assert(walkClear({x,z:z+5}),"overhead fence");
console.log({sections:walks.length,checks,tyreChecks,exits,obstacles:count});
