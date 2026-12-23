import assert from "node:assert/strict";
import {roads,daeguWalkable} from "../public/daegu-layout.js";
import {lanePlan,laneGeometry,rampColor} from "../public/daegu-lanes.js";
import {surfaceAt} from "../public/daegu-art-grid.js";
import {railStations,railTrack,marks,railLength,streetStops} from "../public/daegu-railway.js";
import {guidewayPiers,stationPiers,gangchangPiers,ringPiers} from "../public/daegu-piers.js";
import {spans} from "../public/daegu-west-bridges.js";
import {flyover} from "../public/daegu-dasa-scene.js";
import {interchangeSites} from "../public/daegu-interchange-signs.js";
import {roadHeight} from "../public/daegu-overpass.js";

// Independent distance test against every segment, including unmarked
// alleys, riverside bike paths and footways. The supported road is above
// its own pier and must be excluded, unlike other crossing roads.
const segments=[];
for(const r of roads)for(let i=1;i<r.points.length;i++){
  const a=r.points[i-1],b=r.points[i],dx=b.x-a.x,dz=b.z-a.z,d=dx*dx+dz*dz;
  if(d<.03**2)continue;
  const half=(lanePlan(r)?.width??r.width)/2;
  segments.push({r,a,dx,dz,d,half,left:Math.min(a.x,b.x)-half,right:Math.max(a.x,b.x)+half,
    low:Math.min(a.z,b.z)-half,high:Math.max(a.z,b.z)+half});
}
function overlaps({x,z},radius,skip){
  for(const s of segments){
    if(x+radius<s.left||x-radius>s.right||z+radius<s.low||z-radius>s.high||skip?.(s.r))continue;
    const u=x-s.a.x,v=z-s.a.z,t=Math.max(0,Math.min(1,(s.dx*u+s.dz*v)/s.d));
    if((u-t*s.dx)**2+(v-t*s.dz)**2<(radius+s.half)**2)return s.r;
  }
}
function check(p,radius,skip){
  const hit=overlaps(p,radius,skip);
  assert.ok(!hit,`Pier at ${p.x},${p.z} clips ${hit?.kind} ${hit?.name}`);
}
let old=0;
for(let d=8;d<railLength;d+=26){
  if(marks.some(m=>Math.abs(m-d)<26))continue;
  const p=railTrack(d),q=railTrack(d,-1);
  if(overlaps({x:(p.x+q.x)/2,z:(p.z+q.z)/2},0,r=>!["street","alley"].includes(r.kind)))old++;
}
const track=guidewayPiers(),stations=railStations.flatMap(stationPiers);
const positions=track.map(p=>p.d);
let legs=0,portals=0;
for(const p of [...track,...stations]){
  if(!p.legs){
    check(p,Math.hypot(.51,.664)/2+.25);
    legs++;
    continue;
  }
  if(p.legs.length===2)portals++;
  for(const leg of p.legs){
    const r=p.station?Math.hypot(1.056,1.29):Math.hypot(.78,.87);
    check(leg,r+.3);
    assert.ok(daeguWalkable(leg)&&leg.base<surfaceAt(leg.x,leg.z));
    assert.ok(streetStops.every(e=>Math.hypot(e.x-leg.x,e.z-leg.z)>r+2.4));
    assert.ok(Math.abs(leg.u-p.mid)+r<=p.width/2);
    legs++;
  }
  for(let u=p.mid-p.width/2;u<=p.mid+p.width/2;u+=.5){
    assert.ok(p.top-p.depth-surfaceAt(p.x+p.c*u,p.z-p.s*u)>5.5);
  }
}
for(const p of railStations){
  const list=stationPiers(p);
  assert.ok(list.length>=3,p.id+" station supports");
  for(const q of list)positions.push(p.d+q.v);
  for(const e of p.entrances)check(e,2.35);
}
for(const e of streetStops)check(e,.8,r=>r.kind!=="street"&&r.kind!=="alley");
positions.sort((a,b)=>a-b);
assert.ok(track.length>540&&portals>50);
assert.ok(positions.every((d,i)=>!i||d-positions[i-1]<=60));
let bridges=0;
for(const deck of spans.filter(s=>!s.path)){
  const list=gangchangPiers(deck);
  assert.ok(list.length>=10);
  for(const p of list)for(const leg of p.legs){
    check(leg,Math.hypot(.88,.88)+.3,r=>r.points===deck.points);
    bridges++;
  }
}
const ring=ringPiers();
assert.ok(ring.length>=35);
for(const p of ring){
  check(p,Math.hypot(1.47,1.42)+.3,r=>r===p.road);
  bridges++;
}
let arch=0;
flyover({profile(){},frame(x,z,yaw,base){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const at=(u,v)=>({x:x+c*u+s*v,z:z-s*u+c*v});
  return {at,base,shape(){},mass(u,y,v,w,h,d){
    if(y>=-3||h<4)return;
    const q=at(u,v);
    check(q,Math.hypot(w,d)/2+.3,r=>lanePlan(r)?.highway==="motorway");
    assert.ok(base+y-h/2<surfaceAt(q.x,q.z));
    arch++;
  }};
}});
assert.equal(arch,4);
const signs=interchangeSites();
assert.equal(signs.length,9);
for(const q of signs){
  check(q,.84);
  assert.ok(daeguWalkable(q));
  const x=q.x-q.u*Math.cos(q.yaw),z=q.z+q.u*Math.sin(q.yaw);
  assert.ok(Math.abs(q.y-roadHeight(x,z,null,roads[q.id]))<.01);
  const tint=rampColor(roads[q.link]);
  assert.ok(tint);
  if(q.id===14608||q.id===14656)continue; // Further ahead of the bridge.
  const guides=laneGeometry(roads[q.id]).runs.flatMap(run=>run.guides??[]);
  assert.ok(guides.some(g=>g.color===tint&&g.path.at(-1).d-g.path[0].d>35),q.exit);
}
console.log(`${old} original guideway centres in lanes. Checked ${legs} Line 3 columns (${portals} portals), ${bridges+arch} bridge piers, ${streetStops.length} station landings and ${signs.length} interchange signs.`);
