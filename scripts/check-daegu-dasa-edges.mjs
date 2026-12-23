import assert from "node:assert/strict";
import {roads} from "../public/daegu-layout.js";
import {buildDasaEdges} from "../public/daegu-dasa-approach.js";
import {nearbySignals,signalColor} from "../public/daegu-signals.js";
import {obstacleBox,obstacleAt} from "../public/daegu-obstacles.js";
import {roadHeight} from "../public/daegu-overpass.js";
import {lanePlan,laneGeometry} from "../public/daegu-lanes.js";
import {trafficNetwork,createTraffic} from "../public/daegu-traffic.js";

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
const spur=roads.find(r=>r.dasaSpur);
assert(spur&&spur.points[0]===roads[14570].points.at(-1));
assert.deepEqual(spur.points.at(-1),roads[13686].points[0]);
assert.equal(lanePlan(spur).count,lanePlan(roads[13686]).count);
// No X of white ramp lines drawn through the two southbound lanes.
const main=roads[14632],[origin,next]=main.points;
const dx=next.x-origin.x,dz=next.z-origin.z;
const trunk=laneGeometry(main).runs[0];
assert.equal(trunk.fork.at(-1).d,trunk.edges[0][0].d);
for(const r of [roads[14653],spur]){
  const run=laneGeometry(r).runs[0];
  for(const [i,edge] of run.edges.entries()){
    const offset=(i?1:-1)*(lanePlan(r).width/2-.23);
    for(const p of edge){
      if(p.d>40)break;
      const x=p.x+p.nx*offset-origin.x,z=p.z+p.nz*offset-origin.z;
      const side=(dx*z-dz*x)/Math.hypot(dx,dz);
      assert((r===spur?side:-side)>main.width/2,"ramp paint crosses through lane");
    }
  }
}
for(const road of [...approaches,roads[14570],spur,roads[13686],roads[14652],roads[14653]]){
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

// The right-side exit to the neighbourhood is only one lane. Both lanes
// from Gangchang Bridge must have a continuous path down the main road.
const lanes=new Set();
for(const tile of trafficNetwork().values())for(const {e} of tile){
  if(e.road!==roads[14570]||e.b!==e.road.points.at(-1))continue;
  assert(e.next?.road===roads[14632]&&e.next.lane===e.lane&&e.route.usable);
  lanes.add(e.lane);
}
assert.equal(lanes.size,2);
// Spawn exactly where the former concrete nose stopped a column of cars.
// Track the same IDs across the fork so despawning cannot count as passing.
const observer={x:-11400,z:1798};
const passed=[];
for(const epoch of [0,60000,700000]){
  const traffic=createTraffic(),approaching=new Set(),clear=new Set(),waiting=new Map();
  for(let i=0;i<1200;i++){
    for(const car of traffic(epoch+i*50,observer,.05)){
      if(car.x< -11435||car.x> -11385||car.z<1750||car.z>1844)continue;
      const wait=car.speed<.1?(waiting.get(car.id)??0)+1:0;
      waiting.set(car.id,wait);
      assert(wait<150,"stationary traffic by the exit at "+car.x+", "+car.z);
      if(car.z<1783&&car.vz>0)approaching.add(car.id);
      if(car.z>1819&&approaching.has(car.id)&&car.x< -11397)clear.add(car.id);
    }
  }
  assert(clear.size>0,"no southbound traffic through Dasa");
  passed.push(clear.size);
}
console.log({faces,posts,probes,passed});
