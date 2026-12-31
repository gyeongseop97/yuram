import assert from "node:assert/strict";
import {roads} from "../public/daegu-layout.js";
import {surfaceAt} from "../public/daegu-art-grid.js";
import {roadHeight,deckSections} from "../public/daegu-overpass.js";
import {supportSites} from "../public/daegu-overpass-scene.js";
import {nearbySignals,walkPosts} from "../public/daegu-signals.js";
import {crossingRoutes} from "../public/daegu-crosswalks.js";
import {metroGates} from "../public/daegu-metro.js";
import {metroEntrances} from "../public/daegu-sites.js";
import {dalguStops} from "../public/daegu-dalgu-stops.js";
import {transitStops} from "../public/daegu-transit.js";
import {stopAnchor} from "../public/daegu-transit-scene.js";
import {createDaeguRoadClearance} from "../public/daegu-road-clearance.js";

const index=createDaeguRoadClearance(roads),heads=nearbySignals(0,0,20000,[]);
function check(x,z,r,h,y=surfaceAt(x,z),own){
  const hit=index.nearest(x,z,r,{ignore:road=>{
    if(road===own)return true;
    const rise=roadHeight(x,z,null,road)-y;
    return rise>=h||rise<=-4;
  }});
  assert.ok(!hit,`Road intrusion at ${x},${z} (${hit?.road.name})`);
}
let posts=0,overhead=0;
assert.equal(heads.length,1738);
for(const h of heads){
  check(h.x,h.z,.24,6.77);
  // The housing must still face the midpoint of the original approach.
  const x=h.x+h.uz*h.offset-h.ux*h.along,z=h.z-h.ux*h.offset-h.uz*h.along;
  assert.ok(Math.abs((x-h.stopX)*h.uz-(z-h.stopZ)*h.ux)<1e-5);
  if(!crossingRoutes(h).length)continue;
  assert.equal(walkPosts(h).length,2);
  for(const p of walkPosts(h)){
    if(p.suspended){
      const reach=h.offset+.78;
      const t=((p.x-h.x)*h.uz-(p.z-h.z)*h.ux)/reach;
      assert.ok(t>0&&t<1&&Math.abs((p.x-h.x)*h.ux+(p.z-h.z)*h.uz+t*h.along)<1e-5);
      assert.ok(surfaceAt(h.x,h.z)+4.75-surfaceAt(p.x,p.z)>4.2);
      overhead++;
    }else{check(p.x,p.z,.38,2.85);posts++;}
  }
}
assert.equal(posts+overhead,2602);
assert.ok(posts>=2598);
const fixtures=[...metroGates,...dalguStops];
for(const q of transitStops){
  if(q.exit||metroEntrances[q.id])continue;
  const p=stopAnchor(q);
  if(q.kind==="bus")fixtures.push({...p,bus:true,yaw:(-90-q.heading)*Math.PI/180});
  else for(let i=-7;i<=7;i++)check(p.x+2.3+i*.2,p.z,.36,3.57);
}
for(const p of fixtures){
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  const test=(u,v,r=.16)=>check(p.x+c*u+s*v,p.z-s*u+c*v,r,3.55);
  if(p.compact){
    for(let i=-6;i<=6;i++)test(i*.19,.4,.2);
    continue;
  }
  const w=p.exit?4.2:p.bus?2.9:3.4,d=p.exit?1.56:p.bus?.9:1.31;
  for(let i=-25;i<=25;i++)for(const v of [-d,0,d])test(i*w/25,v);
  if(p.exit)test(-4.6,-1.16,.2);
}
const supports=supportSites(deckSections(),index);
for(const {s:{a,ux,uz,road},cap,r} of supports){
  for(let i=-30;i<=30;i++)for(const v of [-r-.32,0,r+.32]){
    const u=cap*i/30;
    check(a.x-u*uz+v*ux,a.z+u*ux+v*uz,.1,.79,a.y-1.52,road);
  }
}
assert.ok(supports.length>500);
console.log({signals:heads.length,posts,overhead,fixtures:fixtures.length,supports:supports.length});
