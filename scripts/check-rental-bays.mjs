import assert from "node:assert/strict";
import {carRentals,carSpecs} from "../public/daegu-car.js";
import {roads} from "../public/daegu-layout.js";
import {createDaeguRoadClearance} from "../public/daegu-road-clearance.js";
import {westParking} from "../public/daegu-west-service.js";
import {lotAt} from "../public/daegu-city-parks.js";

const map=createDaeguRoadClearance(roads);
const body=Object.values(carSpecs);
const half=Math.max(...body.map(c=>c.width))/2;
const end=Math.max(...body.map(c=>c.length))/2;
const blocked=[];
for(const bay of carRentals){
  if(bay.place==="gangjeong")assert(Math.hypot(bay.x-westParking.x,bay.z-westParking.z)<20);
  else if(bay.parking)assert.equal(lotAt(bay.x,bay.z)?.label,bay.parking,bay.name);
  // Check the longest and widest possible vehicle against all bends
  // and side streets, not only the road the rental office faces.
  for(let j=-5;j<=5;j++){
    const x=bay.x+bay.sin*end*j/5,z=bay.z-bay.cos*end*j/5;
    if(!map.isClear(x,z,half))blocked.push([bay.place,j]);
  }
}
assert.deepEqual(blocked,[]);
console.log(carRentals.length,"rental bays off the carriageway,",body.length,"body styles");
