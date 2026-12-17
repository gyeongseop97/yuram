import assert from "node:assert/strict";
import {bounds,buildings,roads,places,daeguWalkable} from "../public/daegu-layout.js";
import {footprints} from "../public/daegu-geography.js";
import {carFits} from "../public/daegu-car-motion.js";
import {lineOpen} from "../public/daegu-path.js";
import {carRentals} from "../public/daegu-car.js";
import {localDaegu} from "../public/region-coordinates.js";

const terminal=buildings.find(b=>b.kind==="station");
assert.equal(terminal.points,footprints[0].points);
const [a,b]=terminal.points.slice(3,5);
const entrance={x:(a.x+b.x)/2-1.4,z:(a.z+b.z)/2+1.4};
assert.ok(Math.hypot(entrance.x-places.station.x,entrance.z-places.station.z)<24);
assert.ok(daeguWalkable(entrance)&&lineOpen(places.station,entrance));
const rental=carRentals.find(p=>p.place==="station");
assert.ok(lineOpen(places.station,localDaegu(rental.access)));

let samples=0,bridges=0;
for(const [index,{kind,points,name,bridge}] of roads.entries()){
  if(kind!=="street")continue;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z;
    const len=Math.hypot(dx,dz),heading=Math.atan2(dx,-dz)*180/Math.PI;
    if(len<.01)continue;
    for(let d=0;d<len;d+=1){
      const x=a.x+dx*d/len,z=a.z+dz*d/len;
      if(x<bounds.minX+3||z<bounds.minZ+3||x>bounds.maxX-3||z>bounds.maxZ-3)continue;
      // The convertible has the widest body. Include intersections,
      // both bridge abutments and bends, not just the original nodes.
      if(!carFits({x,z,heading,model:"sport"}))assert.fail(
        (name||"street")+" #"+index+" blocked at "+x.toFixed(2)+", "+z.toFixed(2));
      samples++;
      if(bridge)bridges++;
    }
  }
}
assert.ok(samples>500000&&bridges>1000);
console.log("Daegu driving:",samples,"centreline points including",bridges,"bridge samples, KTX doors and rental approach passed.");
