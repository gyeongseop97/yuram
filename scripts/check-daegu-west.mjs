import assert from "node:assert/strict";
import {Group} from "three";
import {localFrame} from "../public/gyeongju-mesh.js";
import {gangchangFurniture} from "../public/daegu-west-scene.js";
import {fuelForecourt} from "../public/daegu-fuel-scene.js";
import {westBridges} from "../public/daegu-west-bridge-scene.js";
import {obstacleAt,obstacleBox,obstacleCount,obstaclesSince} from "../public/daegu-obstacles.js";
import {gangchangLanes,gangchangWidth} from "../public/daegu-carriageways.js";
import {westRoads,westLots} from "../public/daegu-west-geometry.js";
import {spans,bridgeLevel} from "../public/daegu-west-bridges.js";
import {surfaceAt} from "../public/daegu-art-grid.js";
import {clearWest,wetWest,westAreas} from "../public/daegu-water.js";
import {daeguWalkable,roads} from "../public/daegu-layout.js";
import {drivingRoute} from "../public/daegu-navigation.js";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";
import {carFits} from "../public/daegu-car-motion.js";
import {carRentals,carSpecs} from "../public/daegu-car.js";
import {plaza,boulevard} from "../public/daegu-river.js";
import {serviceStations,westParking} from "../public/daegu-west-service.js";

assert.ok(westRoads.length>1500&&westLots.length>4000);
assert.equal(spans.length,3);
// Include the streamed barriers, including the tall green fence and the
// second row of metal rails. Checking the road network alone misses these.
const noop=()=>{},kit={profile:noop,frame(x,z,yaw,base){
  return {at:localFrame(x,z,yaw),base,mass:noop,shape:noop,box:noop,beam:noop,lamp:noop};
}};
const draw=westBridges(new Group());
draw(boulevard.at(-1));gangchangFurniture(kit);
const rails=obstaclesSince(0);
assert(rails.length>0);
for(let i=0;i<rails.length;i+=8){
  const [x,z,y,X,Z,Y]=rails.subarray(i,i+6);
  assert(obstacleAt((x+X)/2,(z+Z)/2,.04,(y+Y)/2));
  assert(!obstacleAt((x+X)/2,(z+Z)/2,.04,(y+Y)/2+30));
}
gangchangFurniture(kit);
assert.equal(obstacleCount()*8,rails.length);
// Test both transverse roads and the approach to each junction.
for(const id of [14568,14146,13580,13607,14697,14608,13829]){
  const r=roads[id],count=r.lanes.count??(r.width>=8?2:1);
  for(let i=1;i<r.points.length;i++){
    const a=r.points[i-1],b=r.points[i],len=Math.hypot(b.x-a.x,b.z-a.z);
    const u=(b.x-a.x)/len,v=(b.z-a.z)/len,heading=Math.atan2(u,-v)*180/Math.PI;
    for(let j=0;j<count;j++)for(let d=0;d<=len;d+=.25){
      const w=((j+.5)/count-.5)*r.width,x=a.x+d*u-w*v,z=a.z+d*v+w*u;
      assert(!obstacleBox(x,z,heading,1.02,2.55,surfaceAt(x,z)),`blocked approach ${id} at ${x}, ${z}`);
    }
  }
}
let samples=0;
for(const {path,level,runs} of spans){
  let wet=0;
  for(const {start,len,a,dx,dz} of runs)for(let i=0;i<=Math.ceil(len/4);i++){
    const d=len*i/Math.ceil(len/4),x=a.x+d*dx,z=a.z+d*dz;
    const y=level(start+d),heading=Math.atan2(dx,-dz)*180/Math.PI;
    assert.ok(Math.abs(surfaceAt(x,z)-y)<.001,`bridge surface ${x},${z}`);
    assert.ok(daeguWalkable({x,z}),`deck blocked ${x},${z}`);
    if(!path){
      for(let j=0;j<gangchangLanes;j++){
        const offset=((j+.5)/gangchangLanes-.5)*gangchangWidth;
        const lane={x:x-dz*offset,z:z+dx*offset,heading,model:"sedan"};
        assert.ok(carFits(lane),`bridge lane blocked ${lane.x},${lane.z}`);
      }
    }
    if(wetWest(x,z))wet++;
    samples++;
  }
  assert.ok(wet>10,"bridge must cross water");
}
for(const q of westAreas.filter(p=>p.kind==="plaza")){
  assert.ok(clearWest(q.x,q.z));
  const h=surfaceAt(q.x,q.z);
  for(const p of q.points)assert.ok(Math.abs(h-surfaceAt(p.x,p.z))<.1,`parking grade ${p.x},${p.z}`);
}
assert.ok(wetWest(-11200,1600));
assert.equal(bridgeLevel(-11200,1600),undefined);
assert.ok(!daeguWalkable({x:-11200,z:1600}));
for(const p of [...serviceStations,...plaza,...boulevard])assert.ok(daeguWalkable(p),p.name);
// Test the physical dispenser islands after streaming. All three service
// lanes should be clear from the edge of the public road to the rear exit.
for(const p of serviceStations){
  let roadZ=0;
  const labels=[];
  const surface={face(vertices,indices,c,kind){
    for(const [x,y,z] of vertices){
      const rise=y-surfaceAt(x,z);
      assert(rise>0&&rise<.04,p.name+" floating service lane");
      if(kind==="asphalt"&&Math.abs(z-p.z)>Math.abs(roadZ))roadZ=z-p.z;
    }
  }};
  const stationKit={close:surface,far:surface,frame(x,z){
    return {base:surfaceAt(x,z),beam:noop,box:noop,lamp:noop,pole:noop,mass:noop,
      sign:(u,y,v,w,h,text)=>labels.push(text)};
  }};
  const count=obstacleCount();
  fuelForecourt(stationKit,p,roads);
  fuelForecourt(stationKit,p,roads);
  assert.equal(obstacleCount()-count,4,p.name+" duplicated islands");
  assert(Math.abs(roadZ)>12&&Math.abs(roadZ)<45,p.name+" road connection");
  for(const text of ["주유 · 충전","손세차","정비"])assert(labels.includes(text),p.name+" "+text);
  for(const x of [-9,-3,3,9])assert(!carFits({...p,x:p.x+x,heading:0,model:"sedan"}),p.name+" missing post");
  for(const x of [-6,0,6]){
    for(const model of Object.keys(carSpecs))assert(carFits({...p,x:p.x+x,heading:0,model}),p.name+" "+model);
    for(let dz=-10;dz<=Math.abs(roadZ);dz+=.5){
      assert(carFits({x:p.x+x,z:p.z+dz*Math.sign(roadZ),heading:roadZ>0?0:180,model:"trek"}),
        p.name+" blocked lane "+x+" at "+dz);
    }
  }
}
const a=daeguPoint(carRentals.find(p=>p.place==="banwoldang")),b=daeguPoint(westParking);
const lengths=[];
for(const [from,to] of [[a,b],[b,a]]){
  const route=drivingRoute(from,to).map(localDaegu);
  const distance=route.reduce((d,p,i)=>d+(i?Math.hypot(p.x-route[i-1].x,p.z-route[i-1].z):0),0);
  assert.ok(distance>12000&&distance<16000,`western route ${distance} m`);
  assert.ok(route.some(p=>bridgeLevel(p.x,p.z)>-27&&p.z<1800));
  lengths.push(Math.round(distance));
}
console.log({roads:westRoads.length,footprints:westLots.length,samples,lengths});
