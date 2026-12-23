import assert from "node:assert/strict";
import {buildings,footprints,districtLots,places} from "../public/daegu-layout.js";
import {footprints as core} from "../public/daegu-geography.js";
import {westLots} from "../public/daegu-west-geometry.js";
import {fullPerimeters,additionalLots} from "../public/daegu-rooflines.js";
import {roadsideLots} from "../public/daegu-roadside-lots.js";
import {surfaceAt} from "../public/daegu-art-grid.js";
import {streetFronts} from "../public/daegu-fronts.js";
import {lake} from "../public/daegu-water.js";
import {lakeFootprints} from "../public/daegu-lake-footprints.js";

const original=core.concat(westLots);
const extras=footprints.length+districtLots.length-additionalLots.length-roadsideLots.length;
const promoted=buildings.filter(b=>fullPerimeters.has(b.footprint));
const added=buildings.filter(b=>b.footprint>=extras);
const baseHeights=new Map(lakeFootprints.map(f=>[f.id,f.h]));
const changed=footprints.concat(districtLots).slice(0,extras)
  .filter((lot,i)=>lot.h!==(original[i]?.h??baseHeights.get(lot.id)??9));
assert.ok(changed.length>6500&&promoted.length>3000&&added.length>600);
for(const [i,lot] of original.entries()){
  assert.equal(footprints[i].points,lot.points);
  if(lot.h>=70||streetFronts.has(i)||i===0)assert.equal(footprints[i].h,lot.h);
}
// Monorail platforms and the outdoor music stage have custom models.
// A large roof alone is not evidence of a tall building.
for(const i of [60,2280,2285,2286,2290,2292,4654,9603])assert.equal(footprints[i].h,original[i].h);
for(const b of [...added,...promoted]){
  assert.ok(b.h>0&&b.points.length>=3);
  const roof=surfaceAt(b.x,b.z)+b.h;
  for(const p of b.points)assert.ok(roof>surfaceAt(p.x,p.z),String(b.footprint));
}
for(const b of added)for(const p of b.points)assert.ok(!lake.has(p.x,p.z));
const near=(p,rows,r=400)=>rows.filter(b=>Math.hypot(b.x-p.x,b.z-p.z)<r).length;
assert.ok(near(places.station,promoted)>250);
assert.ok(near(places.banwoldang,promoted)>100);
assert.ok(near(places.suseong,promoted)>40);
assert.ok(near(places.seomun,promoted)>150);
assert.ok(added.some(b=>b.x< -2190)&&added.some(b=>b.x>1450&&b.z>3900));
console.log({updatedHeights:changed.length,fullOutlines:promoted.length,
  infill:added.length,stationOutlines:near(places.station,promoted),
  lakeInfill:added.filter(b=>b.z>3900).length,westInfill:added.filter(b=>b.x<0).length});
