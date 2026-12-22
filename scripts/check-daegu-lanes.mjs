import assert from "node:assert/strict";
import {roads} from "../public/daegu-layout.js";
import {lanePlan,paintLanes} from "../public/daegu-lanes.js";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {roadLines} from "../public/daegu-geography.js";
import {laneData,laneRoadDigest} from "../public/daegu-lane-data.js";

// Widths, bridges, junction points and source order must match the base layer,
// including split OSM ways at the game boundary. The runtime street corrections
// in daegu-layout.js intentionally apply after the source ordering is fixed.
const source=readFileSync(new URL("../public/daegu-geography.js",import.meta.url),"utf8");
const names=JSON.parse(source.split("const names=")[1].split(",kinds=")[0]);
const kinds=JSON.parse(source.split(",kinds=")[1].split(";")[0]);
const rows=roadLines.map(({name,kind,width,bridge,points})=>[
  names.indexOf(name),kinds.indexOf(kind),Math.round(width*10),Number(bridge),
  points.flatMap(({x,z})=>[Math.round(x*10),Math.round(z*10)])
]);
assert.equal(createHash("sha256").update(JSON.stringify([names,kinds,rows])).digest("hex"),laneRoadDigest,
  "Rebuild Daegu lane metadata from the same extract as daegu-geography.js");
const families={
  street:"motorway trunk primary secondary tertiary unclassified busway",
  alley:"residential living_street service road",
  walk:"pedestrian footway cycleway steps",
  trail:"path bridleway track"
};
const counts={};
for(const [i,road] of roadLines.entries()){
  const p=laneData(i);
  assert.ok(families[road.kind].split(" ").includes(p.highway.replace(/_link$/,"")),i+" "+road.name);
  if(p.count!=null)assert.ok(Number.isInteger(p.count)&&p.count>0);
  if(p.forward!=null)assert.ok(Number.isInteger(p.forward)&&p.forward>=0&&(p.count==null||p.forward<=p.count));
  if(p.layer!=null)assert.ok(Number.isInteger(p.layer));
  if(p.oneway!=null)assert.ok([-1,0,1].includes(p.oneway));
  for(const key of ["turn","backTurn"])if(p[key]!=null)assert.ok(typeof p[key]==="string"&&p[key].length>0);
  for(const key in p)counts[key]=(counts[key]??0)+1;
}
assert.equal(laneData(-1),undefined);
assert.equal(laneData(roadLines.length),undefined);
assert.ok(counts.count>0&&counts.oneway>0&&counts.forward>0&&counts.turn>0&&counts.layer>0);
console.log("Daegu lane data",counts);

// Exercise the actual paint paths without a GPU. A seam in the tile index
// must not change which lanes are marked, or turn a one-way divider yellow.
let color,dash=false,yellow=0,dividers=0,crossings=0;
const g=new Proxy({
  set strokeStyle(v){color=v;},
  setLineDash(v){dash=v.length>0;},
  stroke(){if(color==="#ffbe33")yellow++;if(dash){assert.equal(color,"#f0eee1");dividers++;}},
  fillRect(...args){assert(args.every(Number.isFinite));crossings++;}
},{get(target,k){return target[k]??((...args)=>assert(args.every(Number.isFinite)));}});
for(const road of roads){
  const plan=lanePlan(road);
  if(road.kind!=="street"){assert.equal(plan,null);continue;}
  assert(plan.laneWidth>0&&plan.forward<=plan.count);
  const before=yellow,previousDividers=dividers;
  paintLanes(g,[{road}],0,0,8);
  // A divided boulevard has gold curb markings on the outer edges.
  // These must never take the place of white dividers between lanes.
  if(plan.oneway){
    const avenue=road.name==="달구벌대로"&&plan.count>=3;
    assert.equal(yellow-before,avenue?3*plan.geometry.runs.length:0);
    assert.equal(dividers-previousDividers,(plan.count-1)*plan.geometry.runs.length);
  }
  for(const run of plan.geometry.runs)assert(run.at(-1).d>run[0].d);
}
assert(yellow>0&&dividers>0&&crossings>0);
const way=roads.find(r=>r.name==="달구벌대로"&&lanePlan(r)?.count===4&&lanePlan(r).oneway===1&&lanePlan(r).geometry.runs.length);
const count=dividers;
paintLanes(g,[{road:way},{road:way}],144,288,6);
assert.equal(dividers-count,3*lanePlan(way).geometry.runs.length);
console.log("Painted all Daegu streets, checked one-way dividers, crossing cuts and duplicate segments.");

// Check the reconciled network after joining the national directed links.
// The split carriageways in the source sometimes carry the full two-way
// count on both sides. Count the lanes in the actual driver-facing plan.
const dalgu=roads.filter(r=>r.kind==="street"&&r.name==="달구벌대로"&&lanePlan(r)?.oneway&&
  !lanePlan(r).highway.endsWith("_link"));
for(const x of [-11205,-10125,-8210,-7000,-5960,-3950,-2140,-1150,525]){
  const ways=dalgu.filter(r=>r.points.some((a,i)=>i>0&&(a.x<x)!==(r.points[i-1].x<x)));
  assert.equal(ways.length,2,"paired carriageways near "+x);
  for(const way of ways){
    const p=lanePlan(way);
    assert.equal(p.count,x===-11205?4:5,"through lanes at "+x);
    assert.equal(p.forward,p.count);
    assert.equal(p.width,way.width);
    assert.ok(p.laneWidth>=2.7&&p.laneWidth<=3.5);
  }
}
