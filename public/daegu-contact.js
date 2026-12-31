import {trafficLink} from "./traffic-link.js";
import {localDaegu} from "./region-coordinates.js";
import {carSpec,carSpecs} from "./daegu-car.js";
import {rollDirection,rollDuration,startRoll} from "./daegu-roll.js";
// Local vehicle contact manifold. Keep the same objects that were drawn
// last frame, including stationary rentals. Never move a remote player.
export const roadUsers=[];
const rad=Math.PI/180;
// Two long cars can touch at their corners more than five metres apart.
const maxContactSquared=Math.max(...Object.values(carSpecs).map(s=>s.width**2+s.length**2));
export function overlap(p,a,q,b,slack=0){
  const dx=q.x-p.x,dz=q.z-p.z;
  const ac=Math.cos(p.heading*rad),as=Math.sin(p.heading*rad);
  const bc=Math.cos(q.heading*rad),bs=Math.sin(q.heading*rad);
  let depth=Infinity,x=0,z=0;
  for(const [nx,nz] of [[ac,as],[as,-ac],[bc,bs],[bs,-bc]]){
    const ra=Math.abs(ac*nx+as*nz)*a.width+Math.abs(as*nx-ac*nz)*a.length;
    const rb=Math.abs(bc*nx+bs*nz)*b.width+Math.abs(bs*nx-bc*nz)*b.length;
    const d=nx*dx+nz*dz,margin=(ra+rb)*.5-Math.abs(d)+slack;
    if(margin<=0)return null;
    if(margin<depth){depth=margin;x=d<0?-nx:nx;z=d<0?-nz:nz;}
  }
  return {x,z,depth};
}

const sedan={width:1.76,length:4.12,mass:1490};
export function velocity(car){
  const a=car.heading*rad,c=Math.cos(a),s=Math.sin(a),side=car.slide||0;
  return {x:s*car.speed+c*side,z:-c*car.speed+s*side};
}
export function impulse(car,dx,dz){
  const a=car.heading*rad,c=Math.cos(a),s=Math.sin(a);
  car.speed+=s*dx-c*dz;car.slide=(car.slide||0)+c*dx+s*dz;
  const cap=(car.spec?.kph??carSpec(car.model).kph)/3.6;
  const speed=Math.hypot(car.speed,car.slide);
  if(speed>cap){car.speed*=cap/speed;car.slide*=cap/speed;}
}
export function bump(car,time,strength){
  if(strength<1.1||time-(car.bumpAt??-Infinity)<260)return false;
  car.bumpAt=time;car.force=Math.min(1,strength/22);
  delete car.push;
  return true;
}
// Ongoing bumper pressure is an acceleration, not another impact. Check
// the position at send time because our end can be several frames ahead.
function pressing(q,time){
  // Allow two 420 ms room updates plus jitter.
  const age=time-q.pressAt;
  return !q.braking&&!(time-q.rollAt<rollDuration)&&age>=-80&&age<980&&
    Number.isFinite(q.pressX)&&Number.isFinite(q.pressZ)&&Math.hypot(q.pressX,q.pressZ)<=5.001;
}
function pressureFrom(car,peer,person,q,time){
  // If a newer motion frame arrived after release, check the bumpers there instead.
  const age=time-q.pressAt,x=q.pressX,z=q.pressZ;
  const live=person.live?.frames.at(-1);
  const newer=live?.car===q.model&&live?.at>q.pressAt;
  const p=newer?live:person.avatar;
  const pos=localDaegu(p),v=velocity(car),t=Math.max(0,newer?time-live.at:age)*.001;
  const then={x:car.x-v.x*t,z:car.z-v.z*t,heading:car.heading};
  const near=overlap({...pos,heading:p.heading},carSpec(q.model),then,carSpec(car.model),.55);
  if(!near||near.x*x+near.z*z<.8*Math.hypot(x,z))return;
  // Keep the strongest pressing car only. Multiple stale packets cannot
  // build up unbounded acceleration or move a different rental.
  if(x*x+z*z>car.pressX**2+car.pressZ**2){car.pressX=x;car.pressZ=z;car.pusher=peer;}
}
// Each client owns only its car. Estimate the mass already pushing this
// bumper from the active links in the room. This spreads the same thrust
// over N cars instead of halving it again at every bumper. Extra links
// cannot start a push, for which direct contact above is always required.
function coupledMass(car,people,time){
  const upstream=new Map();
  for(const [peer,{avatar:p}] of people){
    const q=p?.daeguRide;
    if(peer===car.pusher||q?.kind!=="car"||q.driver||!q.pressTarget||!pressing(q,time))continue;
    const target=people.get(q.pressTarget)?.avatar,r=target?.daeguRide;
    if(r?.kind!=="car"||r.driver||r.start!==q.pressStart||Math.abs(q.h-r.h)>=2.4)continue;
    if((target.x-p.x)**2+(target.y-p.y)**2>6**2||q.pressX*car.pressX+q.pressZ*car.pressZ<=0)continue;
    upstream.set(q.pressTarget,peer);
  }
  let mass=carSpec(car.model).mass,peer=car.pusher;
  for(let remaining=upstream.size+1;peer&&remaining>0;remaining--){
    mass+=carSpec(people.get(peer).avatar.daeguRide.model).mass;
    peer=upstream.get(peer);
  }
  return mass;
}
// A delayed room report can arrive after two cars have already separated.
// Only accept the specific driver/ride pair near us, at most once. Local
// contact takes precedence if we already observed the same collision.
export function receiveImpact(car,ride,id,people,time){
  car.pressX=car.pressZ=0;car.pusher=null;
  if(!id)return;
  for(const [peer,p] of people){
    const q=p.avatar?.daeguRide;
    if(peer===id||q?.kind!=="car"||q.driver||!(Math.abs(q.h-car.h)<2.4))continue;
    if(q.pressTarget===id&&q.pressStart===ride.start&&pressing(q,time))pressureFrom(car,peer,p,q,time);
    if(q.impactTarget!==id||q.impactStart!==ride.start)continue;
    const age=time-q.impactAt,dx=q.impactX,dz=q.impactZ;
    if(!(age>=-80&&age<880&&Number.isFinite(dx)&&Number.isFinite(dz)))continue;
    const pos=localDaegu(p.avatar);
    if(!(Math.hypot(pos.x-car.x,pos.z-car.z)<14))continue;
    const seen=car.received??=new Map();
    if((seen.get(peer)??-Infinity)>=q.impactAt)continue;
    seen.set(peer,q.impactAt);
    const magnitude=Math.hypot(dx,dz),scale=Math.min(1,16/Math.max(.01,magnitude));
    // Interpolation can show the sender already slowing down. Accept a
    // missing tip marker, but never echo our own strike or kick twice.
    const striker=car.push?.impactTarget===peer&&car.push.impactRoll&&Math.abs(q.impactAt-car.bumpAt)<980;
    if(!striker&&magnitude>=12&&q.impactRoll)startRoll(car,time,q.impactRoll);
    if(Math.abs(q.impactAt-(car.lastContact?.get(peer)??-Infinity))<=480)continue;
    impulse(car,dx*scale,dz*scale);bump(car,time,magnitude);
    (car.lastContact??=new Map()).set(peer,time);
  }
  if(car.pusher)car.coupledMass=coupledMass(car,people,time);
}
export function contact(car,next,spec,others,time){
  for(const q of others){
    if(q.ownVehicle||q.pedestrian&&(q.h>=car.h+(spec.top??1.65)||q.h+1.5<=car.h))continue;
    if((q.x-next.x)**2+(q.z-next.z)**2>maxContactSquared||Math.abs(q.h-car.h)>2.25)continue;
    const size=q.spec??sedan,hit=overlap(next,spec,q,size);
    if(!hit)continue;
    const prior=overlap(car,spec,q,size);
    if(prior&&hit.depth<prior.depth-1e-6)continue;
    if(q.pedestrian||q.mounted){
      if(q.onBump){
        q.onBump(car,spec,velocity(car),time);
        continue;
      }
      car.speed=car.slide=0;car.braking=true;
      return true;
    }
    const nx=hit.x,nz=hit.z,v=velocity(car);
    const vx=q.vx??Math.sin(q.heading*rad)*(q.speed||0);
    const vz=q.vz??-Math.cos(q.heading*rad)*(q.speed||0);
    const into=v.x*nx+v.z*nz,opposing=-vx*nx-vz*nz;
    const closing=into+opposing;

    // Resolve only the closing component. A sideswipe keeps tangential
    // momentum. Anchored display cars and parked cars have zero inverse mass.
    const mobile=q.ambient||q.driver;
    const massRatio=mobile?spec.mass/(size.mass??sedan.mass):0;
    const key=q.driver??q.id,previous=car.lastContact?.get(key);
    const held=previous!=null&&time-previous<300;
    if(q.driver&&!car.braking&&(car.driveAccel||car.pusher)&&closing>-.25&&(held||closing<1.1)){
      const a=car.heading*rad,thrust=(car.driveAccel||0)*(Math.sin(a)*nx-Math.cos(a)*nz);
      const relay=car.pusher&&q.driver!==car.pusher?Math.max(0,car.pressX*nx+car.pressZ*nz):0;
      if(thrust+relay>.05){
        const mass=relay?car.coupledMass:spec.mass;
        const accel=Math.min(5,(thrust*spec.mass+relay*mass)/(mass+(size.mass??sedan.mass)));
        const push=car.press??={};
        push.pressTarget=q.driver;push.pressStart=q.start;push.pressAt=time;
        push.pressX=nx*accel;push.pressZ=nz*accel;
      }
    }
    if(closing<=0)continue;
    const bounce=held?0:Math.min(.19,.06+closing*.004);
    const amount=closing*(1+bounce)/(1+massRatio);
    const transfer=Math.min(q.ambient?32:16,amount*massRatio);
    if(key)(car.lastContact??=new Map()).set(key,time);
    // Determine the striker from the pre-impact normal velocities. Both
    // clients can see the same hit; at most one side may be the recipient.
    const roll=mobile&&!held?rollDirection(q,car,nx,nz,into,opposing,transfer):0;
    if(mobile&&!held&&opposing>into){
      const side=rollDirection(car,q,-nx,-nz,opposing,into,Math.min(16,amount));
      if(side)startRoll(car,time,side);
    }
    impulse(car,-nx*amount,-nz*amount);
    const fresh=!held&&bump(car,time,closing);
    if(q.ambient){
      if(roll)startRoll(q,time,roll);
      q.impactUntil=Math.max(time+480+Math.min(850,closing*30),(q.rollAt??-Infinity)+rollDuration);
      if(held)q.pressUntil=time+120;
      q.kickX=vx+nx*transfer;q.kickZ=vz+nz*transfer;
      if(q.source)trafficLink.impact(q,time,held,roll);
    }else if(q.driver&&fresh){
      car.push={impactTarget:q.driver,impactStart:q.start,impactX:nx*transfer,impactZ:nz*transfer};
      if(roll)car.push.impactRoll=roll;
    }
    if(!held&&closing>3)car.braking=true;
    car.hit=false;
    if(!held&&Math.abs(v.x*nx+v.z*nz)>.55*Math.hypot(v.x,v.z))return true;
    // Remove only movement into the obstacle. Avoid pushing a stationary
    // driver backwards a millimetre every frame or locking side movement.
    const gap=Math.max(0,hit.depth-(prior?.depth??0));
    next.x-=nx*gap;next.z-=nz*gap;
  }
  return false;
}
