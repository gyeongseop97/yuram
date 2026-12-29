import {roads,daeguWalkable} from "./daegu-layout.js";
import {lanePlan} from "./daegu-lanes.js";
import {createDaeguRoadClearance} from "./daegu-road-clearance.js";
import {lineOpen} from "./daegu-path.js";

// Only ground-level carriageways carry AI traffic. Retain market walks,
// paths under flyovers and pedestrian alleys in the walking network.
const asphalt=createDaeguRoadClearance(roads.filter(r=>lanePlan(r)?.layer===0));
export function onFootway(p){
 return asphalt.isClear(p.x,p.z,.34)&&daeguWalkable(p);
}
export function footwayLink(a,b){
 const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.8);
 for(let i=0;i<=n;i++){
   const u=n?i/n:0;
   if(!asphalt.isClear(a.x+(b.x-a.x)*u,a.z+(b.z-a.z)*u,.39))return false;
 }
 return lineOpen(a,b);
}
export function footwayAt(p){
 if(asphalt.isClear(p.x,p.z,.45))return p;
 return asphalt.moveToVerge(p.x,p.z,.85,{maxMove:22,fits:(x,z)=>daeguWalkable({x,z})});
}
export function clearStripe(a,b,road){
 const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.6);
 const opts={ignore:r=>r===road};
 for(let i=0;i<=n;i++){
   const u=i/n;
   if(!asphalt.isClear(a.x+(b.x-a.x)*u,a.z+(b.z-a.z)*u,.12,opts))return false;
 }
 return lineOpen(a,b);
}
export function safeStep(p,x,z){
 return asphalt.isClear(x,z,.34)&&asphalt.isClear((x+p.x-50000)/2,(z+p.y-40000)/2,.34);
}
