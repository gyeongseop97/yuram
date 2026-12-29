import assert from "node:assert/strict";
import {nearbySignals,signalColor} from "../public/daegu-signals.js";
import {walkGreen,crossingPose,crossingRoutes} from "../public/daegu-crosswalks.js";
import {residentStreets} from "../public/daegu-resident-streets.js";
import {footwayLink,onFootway} from "../public/daegu-footpaths.js";
import {localDaegu} from "../public/region-coordinates.js";

const {nodes,portals}=residentStreets;
const station=new Set(portals.map(([a,b])=>a+":"+b));
const points=nodes.map(([x,y])=>localDaegu({x,y}));
let edges=0,walks=0,heads=0;
for(const [i,[,,links]] of nodes.entries()){
 assert(onFootway(points[i]));
 for(const j of links){
   if(i>=j||station.has(i+":"+j))continue;
   assert(footwayLink(points[i],points[j]),i+" -> "+j);
   edges++;
 }
}
assert(edges>4000);
const base=1795724480000;
for(const h of nearbySignals(0,0,20000,[])){
 const routes=crossingRoutes(h);
 if(!routes.length)continue;
 heads++;
 for(const r of routes){
   const start=base-h.phase;
   assert(!crossingPose(h,r,start+19000).stepping);
   let last,crossed=0;
   for(let t=start;t<=start+80200;t+=200){
     const q=crossingPose(h,r,t);
     const dx=q.x-50000-h.zebra.x,dz=q.y-40000-h.zebra.z;
     if(Math.abs(dz*h.ux-dx*h.uz)<h.zebra.half){
       assert(q.stepping&&walkGreen(h,t)&&signalColor(h,t)==="red");
       assert(Math.abs(dx*h.ux+dz*h.uz)<1.48);
       crossed++;
     }
     if(last)assert(Math.hypot(q.x-last.x,q.y-last.y)<.49,"discontinuous path "+q.id);
     last=q;
   }
   assert(crossed>10);walks++;
 }
}
assert(heads>900&&walks>1500);
console.log({edges,heads,walks});
