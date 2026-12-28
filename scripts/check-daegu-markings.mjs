import assert from "node:assert/strict";
import {roads} from "../public/daegu-layout.js";
import {SIZE,surfaceAt} from "../public/daegu-art-grid.js";
import {lanePlan,laneGeometry,arrowParts,paintLanes} from "../public/daegu-lanes.js";
import {markingGeometry} from "../public/daegu-lane-markings.js";
import {Group} from "three";
import {westBridges} from "../public/daegu-west-bridge-scene.js";
import {spans} from "../public/daegu-west-bridges.js";
import {terrain} from "../public/daegu-art-terrain.js";

const near=(a,b,r=.001)=>Math.abs(a-b)<r;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
let arrows=0,crossings=0;
for(const road of roads){
  const plan=lanePlan(road);
  if(!plan)continue;
  const g=laneGeometry(road);
  if(road.tunnel||/^(trunk|motorway|busway)/.test(plan.highway))assert(!g.stops.length);
  for(const mark of g.arrows){
    assert(near(Math.hypot(mark.dx,mark.dz),1));
    assert(mark.lane>=0&&mark.lane<(mark.sign>0?plan.forward:plan.count-plan.forward));
    assert(arrowParts(mark.direction).length>0);
    const run=g.runs.find(a=>mark.d>=a[0].d&&mark.d<=a.at(-1).d);
    assert(run&&mark.d-run[0].d>=2.49*mark.size&&run.at(-1).d-mark.d>=2.49*mark.size);
    arrows++;
  }
  if(!plan.turn&&!plan.backTurn&&!plan.junctions)assert.equal(g.arrows.length,0);
  crossings+=g.stops.filter(p=>p.crosswalk).length;
}
assert(arrows>=10&&crossings>0);
// The two forks at Seongseo are not zebra crossings. Preserve the
// marked U-turn lanes, including the blank OSM lanes after "reverse".
for(const i of [14144,14664]){
  for(const s of laneGeometry(roads[i]).stops)if(s.crosswalk)
    assert(![-6738,-6250.6].includes(s.node.x),"zebra across ramp "+i);
}
for(const id of [13208,13212]){
  const {arrows}=laneGeometry(roads[id]);
  assert(arrows.some(a=>a.direction.includes("reverse")&&a.lane===0));
}

// The two Dasa approaches are painted over different surfaces. Ground
// stamps continue over the way boundary but never overlap each other.
const north=roads.filter(r=>r.dasaApproach).flatMap(r=>laneGeometry(r).arrows);
assert.deepEqual(north.filter(a=>near(a.z,1735,.85)).map(a=>a.direction),["left","through;left","right"]);
const rows=north.filter(a=>a.lane===0).sort((a,b)=>a.z-b.z);
for(let i=1;i<rows.length;i++)assert(distance(rows[i-1],rows[i])>26);
const deck=spans.find(s=>s.points===roads[13826].points);
const bridge=laneGeometry(roads[13826]).arrows;
assert.deepEqual(bridge.slice(0,5).map(a=>a.direction),["through","through","through","through;right","right"]);
const scene=new Group();
westBridges(scene)({x:-11150,z:1700});
const deckVertices=new Set();
const key=(x,y,z)=>[x,y,z].map(n=>n.toFixed(2)).join(",");
for(const mesh of scene.children)if(mesh.isMesh){
  const p=mesh.geometry.attributes.position;
  for(let i=0;i<p.count;i++)deckVertices.add(key(p.getX(i),p.getY(i),p.getZ(i)));
}
for(const mark of bridge){
  // Every stem should appear in the elevated mesh, above the actual span.
  const x=mark.x-mark.dx*2.5+mark.dz*.14*.86,z=mark.z-mark.dz*2.5-mark.dx*.14*.86;
  const y=deck.level(mark.d-2.5)+.025;
  assert(deckVertices.has(key(Math.fround(x),Math.fround(y),Math.fround(z))),"missing deck lane "+mark.lane);
}

// Supply synthetic direction metadata to a two-way, straight, six-lane
// segment in this test process only. Never stamp the same arrows onto
// unrelated arms, nor reflect the driver's left/right on the return trip.
const way=roads.find(r=>{
  const p=lanePlan(r);
  return p?.highway==="secondary"&&!p.oneway&&p.count===6&&p.forward===3&&
    !r.bridge&&!p.layer&&r.points.length===2&&distance(...r.points)>125;
});
const plan=lanePlan(way),prior={...plan};
plan.junctions=[{...way.points[0],crosswalk:false,backTurn:"left|through|through;right"},
                {...way.points[1],crosswalk:true,turn:"reverse;left|through|right"}];
plan.geometry=undefined;
const g=laneGeometry(way);
assert.equal(g.stops.length,2);
for(const stop of g.stops){
  assert.equal(stop.crosswalk,stop.sign===1);
  const input=stop.sign===1?plan.junctions[1].turn:plan.junctions[0].backTurn;
  const at=g.arrows.filter(a=>a.sign===stop.sign);
  assert(at.length>=6);
  assert.deepEqual(at.slice(0,3).map(a=>a.direction),input.split("|"));
  const first=at[0],last=at[2];
  assert(near(first.dx*(last.z-first.z)-first.dz*(last.x-first.x),plan.laneWidth*2));
  const gap=Math.abs(first.d-stop.p.d)-3.06-2.5;
  assert(gap>2&&gap<3);
  assert(distance(first,at[3])>=25&&distance(first,at[3])<=50);
}
const draws=new Set();
const canvas=new Proxy({},{get:()=>()=>{}});
paintLanes(canvas,[{road:way},{road:way}],0,0,8,draws);
// Near tiles now draw every line of a surface street as sharp paint, so count the arrows alone.
assert.equal([...draws].filter(m=>m.direction).length,g.arrows.length);
assert([...draws].some(m=>m.run)&&[...draws].some(m=>m.rect));
Object.assign(plan,prior);
if(!prior.junctions)delete plan.junctions;

// One colour batch per near tile, shared by the arrows, amber edges,
// dashed lines, white stop bar and the whole crossing at Dasa.
const signed=roads.filter(r=>r.dasaApproach).map(road=>({road}));
const paint=new Set();
paintLanes(canvas,signed,-11376,1584,8,paint);
assert([...paint].some(m=>m.rect)&&[...paint].some(m=>m.dash)&&[...paint].some(m=>m.gold));
for(const z of [1656,1800]){
  const tile={x:-11304,z};
  const grid=terrain(tile,3);
  const lines=markingGeometry(tile,paint,grid.attributes.position);
  const {position:p,color:c}=lines.attributes;
  assert(c.normalized&&c.array instanceof Uint8Array);
  assert(c.array.byteLength+p.array.byteLength+lines.index.array.byteLength+lines.attributes.normal.array.byteLength<100000);
  let amber=0;
  for(let i=0;i<p.count;i++){
    if(c.getZ(i)<.1)amber++;
    assert(near(p.getY(i),surfaceAt(p.getX(i),p.getZ(i))+.011,.002));
  }
  assert(amber>0&&amber<c.count);
  grid.dispose();lines.dispose();
}

// Cross two tile edges and the terrain triangle diagonal. Check the total
// projected area, winding and grade of the parts on all four sides.
const tile=(u,v)=>({x:(u+.5)*SIZE,z:(v+.5)*SIZE});
const marks=new Set([{x:0,z:0,dx:.6,dz:-.8,size:1,direction:"through"}]);
let area=0;
for(const u of [-1,0])for(const v of [-1,0]){
  const geo=markingGeometry(tile(u,v),marks),p=geo?.attributes.position;
  if(!p)continue;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    assert(x>=u*SIZE&&x<=(u+1)*SIZE&&z>=v*SIZE&&z<=(v+1)*SIZE);
    assert(near(p.getY(i),surfaceAt(x,z)+.011));
  }
  const ids=geo.index.array;
  for(let i=0;i<ids.length;i+=3){
    const a=ids[i],b=ids[i+1],c=ids[i+2];
    const d=(p.getX(c)-p.getX(a))*(p.getZ(b)-p.getZ(a))-(p.getZ(c)-p.getZ(a))*(p.getX(b)-p.getX(a));
    assert(d>0);area+=d/2;
  }
  geo.dispose();
}
assert(near(area,.28*3.06+1.2*1.94/2));
console.log({arrows,crossings,clippedArea:area});
