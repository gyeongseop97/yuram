import {roads,daeguWalkable} from "./daegu-layout.js";
import {lanePlan} from "./daegu-lanes.js";
import {createDaeguRoadClearance} from "./daegu-road-clearance.js";
import {lineOpen} from "./daegu-path.js";

// Only ground-level carriageways carry AI traffic. Retain market walks,
// paths under flyovers and pedestrian alleys in the walking network.
const asphalt=createDaeguRoadClearance(roads.filter(r=>lanePlan(r)?.layer===0));
// Between two opposing one-way carriageways the grass or concrete gap
// is not a sidewalk. Check the direction of both ways, not their names:
// often only one half of a boulevard carries the name in the survey.
const divided=createDaeguRoadClearance(roads.filter(r=>{
 const l=lanePlan(r);
 return l?.oneway&&l.layer===0&&!r.tunnel;
}));
function inner(x,z,r,s){
 const dx=x-s.a.x,dz=z-s.a.z,along=dx*s.ux+dz*s.uz;
 return along>=-.45&&along<=s.len+.45&&
   (dx*s.uz-dz*s.ux)*lanePlan(r).oneway>=s.half-.4;
}
export function onMedian(x,z){
 const a=divided.nearest(x,z,0,{range:5,accept:(r,s)=>inner(x,z,r,s)});
 if(!a)return false;
 const sign=lanePlan(a.road).oneway;
 return !divided.isClear(x,z,9-a.clearance,{
   accept:(r,s)=>r!==a.road&&(s.ux*a.ux+s.uz*a.uz)*sign*lanePlan(r).oneway<-.91&&inner(x,z,r,s)
 });
}
const clear=(x,z,pad)=>asphalt.isClear(x,z,pad)&&!onMedian(x,z);
export function onFootway(p){
 return clear(p.x,p.z,.34)&&daeguWalkable(p);
}
export function footwayLink(a,b){
 const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.8);
 for(let i=0;i<=n;i++){
   const u=n?i/n:0;
   if(!clear(a.x+(b.x-a.x)*u,a.z+(b.z-a.z)*u,.39))return false;
 }
 return lineOpen(a,b);
}
export function footwayAt(p){
 if(clear(p.x,p.z,.45))return p;
 return asphalt.moveToVerge(p.x,p.z,.85,{maxMove:22,fits:(x,z)=>!onMedian(x,z)&&daeguWalkable({x,z})});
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
 const a=p.x-50000,b=p.y-40000,n=Math.max(1,Math.ceil(Math.hypot(x-a,z-b)/.55));
 for(let i=1;i<=n;i++)if(!clear(a+(x-a)*i/n,b+(z-b)*i/n,.34))return false;
 return true;
}
