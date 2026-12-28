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
let color,dash=false,yellow=0,dividers=0,crossings=0,brokenGold=0;
// The alpha tags left for the terrain shader are drawn with destination-out.
// They add no paint, so save/restore and the composite mode are modelled here and those passes skipped.
let tagging=false;
const saved=[];
const g=new Proxy({
  set strokeStyle(v){color=v;},
  set globalCompositeOperation(v){tagging=v==="destination-out";},
  save(){saved.push([color,dash,tagging]);},
  restore(){[color,dash,tagging]=saved.pop();},
  setLineDash(v){dash=v.length>0;},
  stroke(){
    if(tagging)return;
    if(color==="#ffbe33"){yellow++;if(dash)brokenGold++;}
    else if(dash){assert.equal(color,"#f0eee1");dividers++;}
  },
  fillRect(...args){assert(args.every(Number.isFinite));if(!tagging)crossings++;}
},{get(target,k){return target[k]??((...args)=>assert(args.every(Number.isFinite)));}});
for(const road of roads){
  const plan=lanePlan(road);
  if(road.kind!=="street"){assert.equal(plan,null);continue;}
  assert(plan.laneWidth>0&&plan.forward<=plan.count);
  const before=yellow,previousDividers=dividers,previousGold=brokenGold;
  paintLanes(g,[{road}],0,0,8);
  // Only the two-way bend by the campus has three surveyed yellow dashes.
  assert.equal(brokenGold-previousGold,road===roads[6169]?3:0);
  // A divided boulevard has gold curb markings on the outer edges.
  // These must never take the place of white dividers between lanes.
  if(plan.oneway){
    const avenue=road.name==="달구벌대로"&&plan.count>=3;
    const goldEdges=avenue?3:road.dasaApproach||road.dasaSouth?2:0;
    assert.equal(yellow-before,goldEdges*plan.geometry.runs.length);
    // Both exits at the Dasa fork also get a dashed boundary for the
    // first 22 metres. These two lines do not add through lanes.
    const exitDashes=road===roads[14632]?2:0;
    assert.equal(dividers-previousDividers,(plan.count-1)*plan.geometry.runs.length+exitDashes);
  }
  for(const run of plan.geometry.runs)assert(run.at(-1).d>run[0].d);
}
assert(yellow>0&&dividers>0&&crossings>0);
const forkMarks=new Set();
paintLanes(g,[{road:roads[14632]}],-11430,1770,8,forkMarks);
const dashed=[...forkMarks].filter(m=>m.dash);
assert.deepEqual(dashed.map(m=>m.offset).sort((a,b)=>a-b),[-3.07,0,3.07]);
for(const m of dashed)assert(m.offset===0?m.run.at(-1).d>22:m.run.at(-1).d===22);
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
    assert.equal(p.count,5,"through lanes at "+x);
    assert.equal(p.forward,p.count);
    assert.equal(p.width,way.width);
    assert.ok(p.laneWidth>=2.7&&p.laneWidth<=3.5);
  }
}

// The OSM extract and its digest stay untouched. Check the final profile used
// by painting, traffic and navigation, including both ends of the added bore.
// The link IDs and unresolved discrepancies are documented in daegu-lanes.md.
for(const [indices,count,forward,width] of [
  [[13542,13826],5,5,15],[[14560,14567],2,2,6],[[14568],3,3,9.6],
  [[14570,14632],2,2,6.6],[[14588,14049,14587],4,2,11.8],
  [[424,7852,7854],3,3,8.9],[[436,7873],5,5,14.8],
  [[418,5620],4,4,11],[[5166],6,3,17.7],
  [[11503,11504,13375],3,3,9.6],[[387,808,13259,5459,197,9462,9464],4,2,11.8]
])for(const i of indices){
  const p=lanePlan(roads[i]);
  assert.deepEqual([p.count,p.forward,p.oneway,p.width],[count,forward,Number(count===forward),width],
    "Reviewed Daegu profile "+i);
}
const dasaTunnel=roads.filter(r=>r.tunnel&&r.name==="대실역남로");
assert.equal(dasaTunnel.length,1);
const tunnel=dasaTunnel[0],t=lanePlan(tunnel);
assert.deepEqual([t.count,t.forward,t.oneway,t.width,t.layer],[2,2,1,6,-1]);
assert.deepEqual(tunnel.points[0],roads[14560].points.at(-1));
assert.deepEqual(tunnel.points.at(-1),roads[14567].points[0]);
const mouth=roads.find(r=>r.dasaApproach&&r.points[0]===roads[14567].points.at(-1));
assert.deepEqual(mouth.points.at(-1),roads[14568].points[0]);
assert.equal(lanePlan(mouth).turn,"left|through;left|right");
assert.equal(lanePlan(roads[13826]).turn,"through|through|through|through;right|right");
