import assert from "node:assert/strict";
import {dalguStops} from "../public/daegu-dalgu-stops.js";
import {leveePaths,cycle} from "../public/daegu-levee.js";
import {crestLevel} from "../public/daegu-west-service.js";
import {arc} from "../public/daegu-river.js";
import {surfaceAt} from "../public/daegu-art-grid.js";
import {daeguWalkable,roads} from "../public/daegu-layout.js";
import {wetWest} from "../public/daegu-water.js";
import {carRentals} from "../public/daegu-car.js";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";
import {drivingRoute} from "../public/daegu-navigation.js";

const rental=carRentals.find(r=>r.place==="gangjeong");
const start=daeguPoint(carRentals.find(r=>r.place==="banwoldang"));
const dest=daeguPoint(rental);
for(const [a,b] of [[start,dest],[dest,start]]){
  const from=localDaegu(a),to=localDaegu(b);
  const route=drivingRoute(a,b).map(localDaegu);
  assert.ok(route.length>60);
  assert.ok(route.some(p=>p.z>1600&&p.z<1850&&p.x< -11000));
  assert.ok(Math.hypot(from.x-route[0].x,from.z-route[0].z)<28);
  assert.ok(Math.hypot(to.x-route.at(-1).x,to.z-route.at(-1).z)<28);
}
let samples=0;
const connectors=new Set(leveePaths.slice(2,10));
for(const path of [...leveePaths,{points:cycle.points.slice(0,34)}]){
  if(path.finish)assert(roads.includes(path));
  const maxRise=connectors.has(path) ? .71 : path.finish ? .34 : .07;
  let last;
  for(let i=1;i<path.points.length;i++){
    const a=path.points[i-1],b=path.points[i],n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z));
    for(let j=0;j<=n;j++){
      const x=a.x+(b.x-a.x)*j/n,z=a.z+(b.z-a.z)*j/n;
      const h=surfaceAt(x,z);
      assert(!wetWest(x,z)&&daeguWalkable({x,z}),"blocked path "+x+","+z);
      if(last!=null)assert(Math.abs(h-last)<maxRise,"grade at "+x+","+z);
      last=h;samples++;
    }
  }
}
const sections=leveePaths.slice(2,10);
for(const path of sections){
  const [crest]=path.points,toe=path.points[path===sections[0]?4:2];
  const drop=surfaceAt(crest.x,crest.z)-surfaceAt(toe.x,toe.z);
  assert(drop>(path===sections[0]?6.5:7.65)&&drop<8.3,"levee section "+JSON.stringify({crest,toe,drop}));
}
const approach=roads.find(r=>r.cafeDriveway).points;
let checked=0;
for(let i=1;i<approach.length;i++){
  const a=approach[i-1],b=approach[i];
  const n=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z));
  for(let j=0;j<=n;j++){
    const x=a.x+(b.x-a.x)*j/n,z=a.z+(b.z-a.z)*j/n;
    if(x< -12028||x> -11730||z<2850)continue;
    assert(Math.abs(surfaceAt(x+1,z)-surfaceAt(x,z))<.10,"shop frontage grade "+x+","+z);
    checked++;
  }
}
assert(checked>250);
for(let i=0;i<120;i++){
  const a=i*Math.PI/60;
  assert(Math.abs(surfaceAt(arc.x+41*Math.cos(a),arc.z+55*Math.sin(a))-crestLevel)<.05,"Arc perimeter");
}
for(const p of dalguStops){
  const dx=Math.cos(p.yaw),dz=-Math.sin(p.yaw);
  const h=p.exit?4:3,w=p.exit?1.41:1.01;
  for(const a of [-h,0,h])for(const b of [-w,0,w]){
    assert(daeguWalkable({x:p.x+a*dx-b*dz,z:p.z+a*dz+b*dx}),"obstructed platform "+p.id);
  }
}
console.log(samples,"walk samples,",sections.length,"bank links,",dalguStops.length,"street fixtures and both drive directions passed.");
