import {daeguPoint} from "./region-coordinates.js";
import {railMotion,railTrack} from "./daegu-railway.js";
import {cityPose,dwell} from "./daegu-transit.js";
import {cableClock,cableDoor,cableBounds,cableSeats} from "./daegu-cable.js";
import {busSeatOffset,BUS_SEATS} from "./sejong-bus.js";

const rad=Math.PI/180;
const bench=(n,x,y,v,pitch)=>[-1,1].flatMap(side=>[-1,1].flatMap(end=>
  Array.from({length:n},(_,i)=>({u:side*x,v:end*(v+pitch*i),y,face:side>0?270:90}))));
const seats={
  rail:bench(8,1.15,.497,1.55,.52),metro:bench(6,1.089,.738,1.32,.48),cable:cableSeats,
  bus:Array.from({length:BUS_SEATS},(_,i)=>{
    const {side,forward}=busSeatOffset(i);return {u:side,v:forward,y:.466,face:0};
  })
};
export const seatsFor=kind=>seats[kind];
export function entrance(r){
  if(r.kind==="cable")return cableDoor(r);
  if(r.kind==="bus")return {u:.62,v:3.49};
  return {u:r.kind==="rail"?-1.04:1.04,v:0};
}
export const nearDoor=r=>r.chair==null&&Math.abs(r.v-entrance(r).v)<1.03&&Math.abs(r.u-entrance(r).u)<1.39;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function walkAisle(r,du,dv){
  if(r.kind==="cable"){
    r.u=clamp(r.u+du,...cableBounds.u);r.v=clamp(r.v+dv,...cableBounds.v);return;
  }
  const bus=r.kind==="bus",rail=r.kind==="rail";
  const end=bus?3.7:rail?5.83:3.95;
  r.v=clamp(r.v+dv,bus?-4.04:-end,end);
  const limit=bus?(r.v>2.35?.78:.295):Math.abs(r.v)<.91?1.13:rail?.59:.49;
  r.u=clamp(r.u+du,bus&&r.v>2.35?-.19:-limit,limit);
}
export function vehicle(r,time){
  if(r.kind==="cable"){
    const p=cableClock(r.line,time);return {...p,...daeguPoint(p),standing:!!p.at,current:p.at};
  }
  if(r.kind==="rail"){
    const phase=railMotion(r.from,r.to,time-r.start);if(!phase)return null;
    const p=railTrack(phase.d+phase.sign*r.car*13.46,phase.sign);
    return {...phase,...daeguPoint(p),heading:p.heading,h:p.h,pitch:p.pitch,
      open:phase.doors>=1&&(phase.done||phase.doorAge<7750),ended:phase.sinceArrival>=9200};
  }
  const p=cityPose(r,time);
  return p&&{...p,open:p.standing&&p.elapsed>=700&&p.elapsed<dwell-920};
}
// Offset only in the carriage's own frame. Never integrate a train velocity
// into a walker's world position, even when the browser skips several frames.
export function onFloor(p,r){
  const a=p.heading*rad,c=Math.cos(a),s=Math.sin(a);
  const seat=seats[r.kind]?.[r.chair],{u,v,face}=seat??r;
  return {x:p.x+c*u+s*v,y:p.y+s*u-c*v,h:p.h+v*Math.sin(p.pitch??0),
    heading:(p.heading+face+360)%360,yaw:p.heading,walking:!seat&&!!r.walking,
    offsetU:u,offsetV:v,seatHeight:seat?.y};
}
export function stepVector(dx,dz,yaw){
  const c=Math.cos(yaw*rad),s=Math.sin(yaw*rad);
  return {du:dx*c+dz*s,dv:dx*s-dz*c};
}
