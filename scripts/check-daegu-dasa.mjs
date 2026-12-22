import assert from "node:assert/strict";
import {surfaceAt} from "../public/daegu-art-grid.js";
import {drivingRoute} from "../public/daegu-navigation.js";
import {daeguPoint,localDaegu} from "../public/region-coordinates.js";
import {carRentals} from "../public/daegu-car.js";
import {westParking} from "../public/daegu-west-service.js";
import {dasaGrade} from "../public/daegu-dasa.js";

const a=daeguPoint(carRentals.find(p=>p.place==="banwoldang")),b=daeguPoint(westParking);
for(const [start,end] of [[a,b],[b,a]]){
  const route=drivingRoute(start,end).map(localDaegu);
  let samples=0,grade=0,crossfall=0;
  for(let i=1;i<route.length;i++){
    const p=route[i-1],q=route[i];
    if(p.x> -11300||q.x> -11300)continue;
    const dx=q.x-p.x,dz=q.z-p.z,length=Math.hypot(dx,dz),steps=Math.ceil(length);
    if(length<.01)continue;
    let last=surfaceAt(p.x,p.z);
    for(let j=1;j<=steps;j++){
      const x=p.x+dx*j/steps,z=p.z+dz*j/steps,h=surfaceAt(x,z);
      const rise=Math.abs(h-last)*steps/length;
      last=h;
      if(z<1592||z>2910||x< -11730)continue;
      const sx=dz*2/length,sz=-dx*2/length;
      const bank=Math.abs(surfaceAt(x+sx,z+sz)-surfaceAt(x-sx,z-sz))*.25;
      grade=Math.max(grade,rise);crossfall=Math.max(crossfall,bank);samples++;
    }
  }
  assert(samples>970&&grade<.06&&crossfall<.057);
  console.log("Dasa approach",{samples,grade,crossfall});
}
assert.equal(dasaGrade(-11730,2920,-27),-27);
assert(Math.abs(surfaceAt(-11361,1630)+17.5)<.1);
