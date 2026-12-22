import assert from "node:assert/strict";
import {roads} from "../public/daegu-layout.js";
import {grade} from "../public/daegu-grade.js";
import {surfaceAt} from "../public/daegu-art-grid.js";
import {boulevardGrade} from "../public/daegu-boulevard-grade.js";

// Cross sections taken independently from both OSM carriageways.
const ways=roads.filter(r=>r.name==="달구벌대로"&&r.kind==="street"&&r.points.some(p=>p.x< -2500&&p.x> -11200));
function centre(x){
  const rows=[];
  for(const {points} of ways)for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    if((a.x<=x)!==(b.x<=x))rows.push(a.z+(b.z-a.z)*(x-a.x)/(b.x-a.x));
  }
  assert.equal(rows.length,2);
  return (rows[0]+rows[1])/2;
}
let along=0,across=0,last,high=-Infinity,low=Infinity,samples=0;
for(let x=-11015;x<=-2800;x++){
  const z=centre(x),h=grade(x,z),slope=(centre(x+4)-centre(x-4))/8;
  const dz=17/Math.hypot(1,slope),dx=-dz*slope;
  if(last)along=Math.max(along,Math.abs(h-last.h)/Math.hypot(1,z-last.z));
  across=Math.max(across,Math.abs(grade(x+dx,z+dz)-grade(x-dx,z-dz))/34);
  high=Math.max(high,h);low=Math.min(low,h);
  assert.ok(Math.abs(surfaceAt(x,z)-h)<.05,"road mesh follows grade");
  last={z,h};samples++;
}
assert.ok(along<.062&&across<.01,"continuous longitudinal and lateral profiles");
assert.ok(high-low>18,"retain surveyed relief");
assert.ok(Math.abs(grade(-11010,centre(-11010))+15.5)<.02,"bridge and apron meet");
assert.equal(boulevardGrade(-4200,2500,22),22);
assert.equal(boulevardGrade(-7150,1670,33),33);
console.log(samples,"boulevard sections, max grade",along,"max crossfall",across,"height span",high-low);
