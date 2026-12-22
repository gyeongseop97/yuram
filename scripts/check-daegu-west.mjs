import assert from "node:assert/strict";
import {westRoads,westLots} from "../public/daegu-west-geometry.js";
import {spans,bridgeLevel} from "../public/daegu-west-bridges.js";
import {surfaceAt} from "../public/daegu-art-grid.js";
import {clearWest,wetWest,westAreas} from "../public/daegu-water.js";
import {daeguWalkable} from "../public/daegu-layout.js";
import {drivingRoute} from "../public/daegu-navigation.js";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";
import {carFits} from "../public/daegu-car-motion.js";
import {carRentals} from "../public/daegu-car.js";
import {plaza,boulevard} from "../public/daegu-river.js";
import {serviceStations,westParking} from "../public/daegu-west-service.js";

assert.ok(westRoads.length>1500&&westLots.length>4000);
assert.equal(spans.length,3);
let samples=0;
for(const {path,level,runs} of spans){
  let wet=0;
  for(const {start,len,a,dx,dz} of runs)for(let i=0;i<=Math.ceil(len/4);i++){
    const d=len*i/Math.ceil(len/4),x=a.x+d*dx,z=a.z+d*dz;
    const y=level(start+d),heading=Math.atan2(dx,-dz)*180/Math.PI;
    assert.ok(Math.abs(surfaceAt(x,z)-y)<.001,`bridge surface ${x},${z}`);
    assert.ok(daeguWalkable({x,z}),`deck blocked ${x},${z}`);
    if(!path){
      for(const offset of [-4.8,-1.6,1.6,4.8]){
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
for(const p of serviceStations)assert.ok(carFits({...p,heading:0,model:"sedan"}),p.name);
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
