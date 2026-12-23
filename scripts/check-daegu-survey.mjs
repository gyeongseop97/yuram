import assert from "node:assert/strict";
import {roads} from "../public/daegu-layout.js";
import {lanePlan,laneGeometry} from "../public/daegu-lanes.js";

// Test the final game profiles, after the road graph, survey and junction
// overrides have all loaded. Find appended parts by their common endpoint.
const same=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)<.01;
const length=r=>r.points.slice(1).reduce((d,p,i)=>d+Math.hypot(p.x-r.points[i].x,p.z-r.points[i].z),0);
const changed=[
  [13580,[[3,3,966],[2,2]]],
  [14146,[[3,3]]],
  [13581,[[1,1,2172],[3,3]]],
  [13567,[[3,3,1052],[1,1,1477],[2,2,1644],[1,1]]],
  [9431,[[2,2]]],
  [13526,[[3,3,195],[4,4]]],
  [13958,[[2,2,105],[3,2,176],[2,2]]],
  [14029,[[4,3,127],[3,2,258],[2,3]]],
  [14364,[[3,2,109],[2,3]]],
  [1986,[[3,4,262],[3,3,535],[4,4,777],[3,3]]],
  [3442,[[4,4,188],[3,3,1114],[4,4,1305],[3,3]]],
  [5954,[[4,4,258],[4,3,563],[3,3]]],
  [520,[[5,0,731],[4,0]]],
  [258,[[2,2,3240],[3,1,3648],[2,2]]],
  [1094,[[3,3,391],[2,2,407],[2,3]]],
  [14284,[[3,0,337],[2,0]]],
  [14289,[[3,0,319],[2,0]]],
  [453,[[2,0,577],[3,0]]],
  [538,[[5,0,517],[3,0]]],
  [9721,[[3,0,87],[4,0]]],
  [6169,[[1,1,389],[1,2,470],[1,1]]],
  [244,[[1,1]]],[376,[[1,1,692],[1,2,776],[2,2,1216],[1,2]]],
  [553,[[5,0]]],[7931,[[5,0]]],[465,[[4,4]]],[495,[[4,4]]],[3695,[[2,3]]],
  [13951,[[3,3]]],[13549,[[2,2]]],[13714,[[2,2]]],[13834,[[2,2]]]
];
for(const [id,plan] of changed){
  let road=roads[id],at=0;
  for(const [f,r,d] of plan){
    const p=lanePlan(road);
    assert.deepEqual([p.forward,p.count-p.forward,p.oneway],[f,r,Number(!r)],"lane split at "+id+" + "+at);
    assert(p.laneWidth>=2.7&&p.laneWidth<=4.1&&p.width===road.width);
    if(!d)break;
    at+=length(road);
    assert(Math.abs(at-d)<3,"unexpected distance "+at+" instead of "+d+" on "+id);
    const name=id===14029?"대실역남로":road.name;
    const next=roads.filter(q=>q.kind==="street"&&q.name===name&&same(q.points[0],road.points.at(-1))&&
      lanePlan(q).oneway===p.oneway);
    assert.equal(next.length,1,"disconnected section of "+id+" after "+at+" m");
    road=next[0];
  }
}
for(const [a,j,b,k] of [
  [13834,6,13923,-1],[13834,6,13929,0],[13714,9,13712,0],
  [13714,11,13711,0],[13714,12,13741,-1],[13951,2,13536,-1],[13951,2,14234,-1]
]){
  assert(same(roads[a].points.at(j),roads[b].points.at(k)),"moved junction "+a+" to "+b);
}
for(const r of roads){
  if(!r.laneSections)continue;
  let previous;
  assert.equal(roads[r.laneSections[0]],r);
  for(const id of r.laneSections){
    const part=roads[id],p=lanePlan(part);
    if(previous)assert(same(previous,part.points[0]),"gap at "+id);
    assert(p.width===part.width&&p.laneWidth>=2.7&&p.laneWidth<=4.1,"lane envelope "+id);
    previous=part.points.at(-1);
  }
}
assert.equal(roads[13580].name,"성서공단서로");
assert.equal(roads[14146].name,"성서공단서로");
const eastGate=roads[roads[6169].laneSections[1]];
const {stops,arrows}=laneGeometry(eastGate);
assert(stops.some(s=>s.sign===-1&&s.crosswalk));
assert(arrows.some(a=>a.sign===-1&&a.lane===0&&a.direction==="left"));
assert(arrows.some(a=>a.sign===-1&&a.lane===1&&a.direction==="through"));
for(const [id,x,z] of [[244,-202.7,2892.2],[376,315.7,-1103.6]]){
  const road=roads[id],{arrows,stops}=laneGeometry(road);
  const bar=stops.find(s=>s.sign===1&&s.node.x===x&&s.node.z===z);
  assert(bar?.crosswalk&&bar.arrow);
  assert(arrows.some(a=>a.sign===1&&a.direction==="through;left"&&Math.hypot(a.x-x,a.z-z)<20));
}
console.log("Daegu lane directions, split distances, KNU turns and shared intersections checked.");
