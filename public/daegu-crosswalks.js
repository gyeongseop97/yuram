import {nearbySignals} from "./daegu-signals.js";
import {onFootway,footwayLink,clearStripe} from "./daegu-footpaths.js";
import {residentAppearance} from "./resident-appearance.js";
import {daeguPoint} from "./region-coordinates.js";

// Same phase as the vehicle lamps. Two seconds of clearance after amber,
// and two more after the last crossing before conflicting traffic moves.
export function walkGreen(h,time){
 const t=(time+h.phase)%40000;
 return t>=20000&&t<38000;
}
const paths=new WeakMap();
function route(h,side){
 const {x,z,half,serial}=h.zebra;
 const point=(d,t)=>({x:x-h.uz*d+h.ux*t,z:z+h.ux*d+h.uz*t});
 const reach=half+.87,lane=side*.54;
 const ends=[-1,1].map(s=>point(s*reach,lane));
 if(!ends.every(onFootway)||!clearStripe(ends[0],ends[1],h.road))return;
 const seconds=Math.max(5,Math.min(15.9,reach*2/(1.31+(serial%5)*.05)));
 if(reach*2>seconds*2.35)return;
 const walks=ends.map((p,i)=>{
   for(const d of [9,6,3,1.6])for(const dir of [-1,1]){
     const q=point((i?1:-1)*reach,lane+dir*d);
     if(footwayLink(p,q))return {q,seconds:d/1.27};
   }
   return {q:p,seconds:0};
 });
 const n=serial*2+Number(side>0);
 return {ends,walks,seconds,side,person:{id:"crosswalk-"+n,...residentAppearance(631+n),crossing:true}};
}
export function crossingRoutes(h){
 if(!h.zebra)return [];
 if(!paths.has(h))paths.set(h,[-1,1].map(s=>route(h,s)).filter(Boolean));
 return paths.get(h);
}
function pose(person,a,b,u,stepping,running=false){
 return {...person,...daeguPoint({x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u}),
   heading:Math.atan2(b.x-a.x,a.z-b.z)*180/Math.PI,stepping,running};
}
// A continuous 80 s round trip. Both the walk to the kerb and the wait
// are analytical, so opening the map mid-cycle cannot start a second trip.
export function crossingPose(h,r,time){
 const {ends,walks,seconds,person,side}=r;
 const clock=(time+h.phase)*.001;
 const start=20.26+(side>0?.69:0),t=clock%40-start;
 const i=(Math.floor(clock/40)+Number(side>0))%2;
 const a=ends[i],b=ends[1-i];
 if(t>=0&&t<seconds)return pose(person,a,b,t/seconds,true,2*h.zebra.half>seconds*1.8);
 if(t>=seconds){
   const walk=walks[1-i],elapsed=t-seconds;
   if(walk.seconds)return pose(person,b,walk.q,Math.min(1,elapsed/walk.seconds),elapsed<walk.seconds);
   return pose(person,b,a,0,false);
 }
 const {q,seconds:leg}=walks[i];
 const remaining=-t-3.7-(h.zebra.serial%4);
 if(leg&&remaining>0){
   const elapsed=t+40-seconds;
   if(elapsed<leg)return pose(person,a,q,elapsed/leg,true);
   return pose(person,q,a,Math.max(0,1-remaining/leg),remaining<leg);
 }
 return pose(person,a,b,0,false);
}
const scratch=[];
export function crossingPeople(p,time,radius,limit){
 const list=[];
 for(const h of nearbySignals(p.x,p.z,radius+24,scratch)){
   for(const r of crossingRoutes(h)){
     const q=crossingPose(h,r,time),d=(q.x-50000-p.x)**2+(q.y-40000-p.z)**2;
     if(d<=radius*radius)list.push({q,d});
   }
 }
 list.sort((a,b)=>a.d-b.d);
 return list.slice(0,limit).map(o=>o.q);
}
