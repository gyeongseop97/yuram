import {carFits} from "./daegu-car-motion.js";
import {lanePlan} from "./daegu-lanes.js";

// Only run the footprint checks for a stopped driver actually considering
// a manoeuvre. Probes include vehicles displaced off their nominal lanes.
export const reverseSpeed=1.25;
export function freeSpace(v,x,z,active,drivers,backing=false){
  const angle=v.heading*Math.PI/180,ux=Math.sin(angle),uz=-Math.cos(angle);
  const near=q=>{
    if(q===v||Math.abs(q.h-v.h)>2.6)return false;
    const dx=q.x+(q.drift?.x??0)-x,dz=q.z+(q.drift?.z??0)-z;
    if(dx*dx+dz*dz>4.6**2||backing&&dx*ux+dz*uz>=0)return false;
    // Leave room for a car's corners when squeezing past at low speed.
    const a=Math.abs(dx*ux+dz*uz),b=Math.abs(dx*uz-dz*ux);
    if(q.pedestrian)return a<v.car.spec.length*.5+.4&&b<v.car.spec.width*.5+.4;
    const theta=(q.heading-v.heading)*Math.PI/180;
    const c=Math.abs(Math.cos(theta)),s=Math.abs(Math.sin(theta));
    return a<2.2+2.1*c+s&&b<1.01+c+2.1*s;
  };
  return !active.some(near)&&!drivers.some(near)&&carFits({x,z,h:v.h,heading:v.heading,model:"sedan",spec:v.car?.spec});
}

export function pass(v,other,active,drivers,gap,time){
  const {width,laneWidth,oneway}=lanePlan(v.edge.road),origin=v.edge.offset-(v.shift??0);
  const back=Math.max(0,7.9-gap);
  if(back>v.at||back>3||!freeSpace(v,v.x-back*v.ux,v.z-back*v.uz,active,drivers))return;
  for(const sign of [1,-1]){
    const offset=sign*Math.min(3.35,Math.max(2.95,laneWidth));
    if(Math.abs(origin-offset)>width*.5-.94||!oneway&&origin-offset<.94)continue;
    // Do not pull out in front of a faster car approaching from behind.
    if(active.some(q=>{
      if(v===q||Math.abs(v.h-q.h)>2.6)return false;
      const dx=q.x-v.x,dz=q.z-v.z,d=dx*v.ux+dz*v.uz;
      if(Math.abs(dx*v.uz-dz*v.ux-offset)>2.6)return false;
      const closing=(v.ux*q.ux+v.uz*q.uz)*q.speed;
      return d>=-6-Math.max(0,closing)*2&&d<=13+Math.max(0,-closing)*2;
    }))continue;
    let clear=true;
    for(let step=1;step<=14;step++){
      const side=offset*Math.min(1,step/5),along=step-back;
      if(!freeSpace(v,v.x+along*v.ux+side*v.uz,v.z+along*v.uz-side*v.ux,active,drivers)){
        clear=false;break;
      }
    }
    if(clear){
      v.reverseUntil=time+back/reverseSpeed*1000;v.yieldUntil=v.reverseUntil+200;
      return {offset:(v.shift??0)+offset,other,remaining:14};
    }
  }
}

// At crossing/merge locks one driver backs off, then holds the gap while
// the other clears it. Stopped queues at lights are never overtaken.
export function unjam(v,active,drivers,time){
  if(v.rolling||v.drift||v.car.impactUntil>time||v.car.kickX!=null){
    v.reverseUntil=v.yieldUntil=0;v.yieldTo=v.pass=null;
    return;
  }
  if(v.yieldTo&&time>=v.reverseUntil){
    // The crossing vehicle can already be clear after our reverse. Do
    // not wait through the open gap and get locked by its follower.
    const q=v.yieldTo;
    if(time>=v.yieldUntil||Math.hypot(q.x-v.x,q.z-v.z)>7){
      v.yieldUntil=time;v.yieldTo=null;
    }
  }
  if(v.wait<1.35||v.waitingForLight||time<v.retryAt||time<v.yieldUntil)return;
  if(v.pass){
    // A new vehicle can enter the gap. Re-evaluate instead of persisting
    // in a manoeuvre that is no longer possible.
    v.pass=null;v.retryAt=time+500;
    return;
  }
  v.retryAt=time+450;
  let other,best=6.7,player=false;
  function consider(q,human){
    if(q===v||q.speed>.42||Math.abs(q.h-v.h)>2.6)return;
    const dx=q.x+(q.drift?.x??0)-v.x,dz=q.z+(q.drift?.z??0)-v.z;
    const ahead=dx*v.ux+dz*v.uz,lateral=Math.abs(dx*v.uz-dz*v.ux);
    if(ahead<-.15||lateral>2.7||ahead>best)return;
    best=ahead;other=q;player=human;
  }
  for(const q of active)consider(q,false);
  for(const q of drivers)consider(q,true);
  if(!other||other.waitingForLight||time<other.yieldUntil)return;
  if(player&&v.wait<6)return;
  if(best<3.85&&!player&&v.at>1.1){
    // Check the rear gap before giving way. The reverse itself is also
    // checked at each simulation step because the gap can close.
    const distance=Math.min(1.85,v.at,Math.max(1,4.2-best));
    if(freeSpace(v,v.x-v.ux*distance,v.z-v.uz*distance,active,drivers,true)){
      v.reverseUntil=time+distance/reverseSpeed*1000;v.yieldUntil=v.reverseUntil+1800;
      v.retryAt=v.yieldUntil+600;v.pass=null;v.yieldTo=other;
      return;
    }
  }
  if(v.wait>2.3)v.pass=pass(v,other,active,drivers,best,time);
}
