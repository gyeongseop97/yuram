import assert from "node:assert/strict";
import {roads} from "../public/daegu-layout.js";
import {buildDasaEdges} from "../public/daegu-dasa-approach.js";
import {nearbySignals,signalColor} from "../public/daegu-signals.js";
import {obstacleBox,obstacleAt} from "../public/daegu-obstacles.js";
import {roadHeight} from "../public/daegu-overpass.js";
import {lanePlan} from "../public/daegu-lanes.js";

let faces=0,posts=0,probes=0;
function finite(...values){assert(values.every(Number.isFinite));}
buildDasaEdges({
  quad(a,b,c,d){finite(...a,...b,...c,...d);faces++;},
  ribbon(a,b,...v){
    finite(a.x,a.z,a.nx,a.nz,a.y,b.x,b.z,b.nx,b.nz,b.y,...v.filter(x=>x!==undefined));faces++;
  },
  pier(x,z,y,r,w,d,h,color){
    finite(x,z,y,w,d,h);
    if(color===0xd85830){
      const p=roads[14653].points;
      const b=p.findIndex(q=>q.z>=z),a=p[b-1];
      const dx=p[b].x-a.x,dz=p[b].z-a.z;
      const clear=Math.abs((x-a.x)*dz-(z-a.z)*dx)/Math.hypot(dx,dz);
      assert(clear>roads[14653].width/2+.16,"delineator inside ramp "+z);
      posts++;
    }
  }
},roads);
assert(posts>5&&faces>2000);
const approaches=roads.filter(r=>r.dasaApproach||r.dasaSouth);
assert.equal(approaches.length,3);
for(const road of [...approaches,roads[14652],roads[14653]]){
  const plan=lanePlan(road);
  for(let i=1;i<road.points.length;i++){
    const a=road.points[i-1],b=road.points[i],d=Math.hypot(b.x-a.x,b.z-a.z);
    const u=(b.x-a.x)/d,v=(b.z-a.z)/d,heading=Math.atan2(u,-v)*180/Math.PI;
    for(let j=0;j<plan.count;j++){
      const shift=plan.laneWidth*(j+.5)-plan.width/2;
      for(let t=0;t<d;t+=.25){
        const x=a.x+u*t-v*shift,z=a.z+v*t+u*shift,y=roadHeight(x,z,null,road);
        assert(!obstacleBox(x,z,heading,1.02,2.55,y),"barrier inside lane "+roads.indexOf(road)+" at "+x+", "+z);
        probes++;
      }
    }
  }
}
const hs=nearbySignals(-11337,1653,26,[]);
const up=hs.find(h=>h.road===roads[14568]),east=hs.find(h=>h.road===roads[14697]);
assert(up&&east,"missing opposed stop lines");
for(let t=0;t<40000;t+=100){
  assert(signalColor(up,t)!=="green"||signalColor(east,t)!=="green");
}
const wallZ=1750,mid=-11339.4-14.1*(wallZ-1679.6)/111;
for(const d of [-7.23,-5.49,5.49]){
  const x=mid+d;
  assert(obstacleAt(x,wallZ,.2,roadHeight(x,wallZ)),"missing wall/rail collision");
}
console.log({faces,posts,probes});
