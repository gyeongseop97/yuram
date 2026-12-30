import {safeStep} from "./daegu-footpaths.js";
import {localDaegu} from "./region-coordinates.js";
import {worldJumpFeet} from "./activities.js";
import {roadUsers} from "./daegu-contact.js";

const radius=.34,personSize={width:radius*2,length:radius*2},rad=Math.PI/180;

// Sweep the whole step in the vehicle's right/forward frame. A long
// navigation or bicycle step must not skip a narrow, rotated vehicle.
function obstruction(p,dx,dz,feet,bodies){
  let first=null;
  for(const car of bodies){
    if(car.pedestrian||!car.spec||feet>=car.h+(car.spec.top??1.65)||feet+1.5<=car.h)continue;
    const x=p.x-car.x,z=p.z-car.z;
    if(Math.abs(x)>4+Math.abs(dx)||Math.abs(z)>4+Math.abs(dz))continue;
    const a=(car.heading??0)*rad,c=Math.cos(a),s=Math.sin(a);
    const u=x*c+z*s,v=x*s-z*c,du=dx*c+dz*s,dv=dx*s-dz*c;
    const w=car.spec.width*.5+radius,l=car.spec.length*.5+radius;
    const side=w-Math.abs(u),end=l-Math.abs(v);
    if(side>0&&end>0){
      // A newly received vehicle can already overlap us. Let us leave it.
      if(Math.min(w-Math.abs(u+du),l-Math.abs(v+dv))<Math.min(side,end)-1e-7&&
        (u*(u+du)>=0&&v*(v+dv)>=0||Math.hypot(dx,dz)<.65))continue;
      return {c,s,u,v,w,l,side:side<=end,inside:true};
    }
    if(Math.abs(du)<1e-9&&side<=0||Math.abs(dv)<1e-9&&end<=0)continue;
    const tx=Math.abs(du)<1e-9?-Infinity:(-Math.sign(du)*w-u)/du;
    const tz=Math.abs(dv)<1e-9?-Infinity:(-Math.sign(dv)*l-v)/dv;
    const enter=Math.max(tx,tz,0),leave=Math.min(tx===-Infinity?Infinity:tx+2*w/Math.abs(du),tz===-Infinity?Infinity:tz+2*l/Math.abs(dv));
    if(enter<1&&enter<leave&&(!first||enter<first.enter))first={enter,c,s,side:tx>=tz};
  }
  return first;
}

export function clearCars(from,to,feet,bodies=roadUsers){
  return !obstruction(localDaegu(from),to.x-from.x,to.y-from.y,feet,bodies);
}
export function clearLanding(p,feet){
  return !obstruction(p,0,0,feet,roadUsers);
}
export function slideByCar(person,dx,dy,feet,move){
  const hit=obstruction(localDaegu(person),dx,dy,feet,roadUsers);
  if(!hit||hit.inside)return false;
  const {c,s,side}=hit,x=side?s:c,y=side?-c:s,d=dx*x+dy*y;
  return Math.abs(d)>.0001&&move(person.x+d*x,person.y+d*y);
}
export function separateFromCars(person,feet,move){
  const hit=obstruction(localDaegu(person),0,0,feet,roadUsers);
  if(!hit)return false;
  const {c,s,u,v,w,l}=hit;
  const exits=[[w+.04-u,0],[-w-.04-u,0],[0,l+.04-v],[0,-l-.04-v]];
  exits.sort(([a,b],[x,y])=>Math.abs(a+b)-Math.abs(x+y));
  for(const [du,dv] of exits){
    if(Math.abs(du+dv)>2.1)continue;
    const x=person.x+du*c+dv*s,y=person.y+du*s-dv*c;
    if(clearLanding(localDaegu({x,y}),feet)&&move(x,y))return true;
  }
  return false;
}

// Offset the resident's sampled walking path only, preserving the shared
// itinerary. Ramp into the detour before the nose and return after the tail.
export function steerResident(p,floor,walkable){
  if(p.daeguRide||p.bus||p.seat!=null||p.crossing)return;
  const here=localDaegu(p),a=p.heading*rad,c=Math.cos(a),s=Math.sin(a);
  let feet;
  for(const q of roadUsers){
    if(q.pedestrian||!q.spec)continue;
    const dx=here.x-q.x,dz=here.z-q.z;
    if(dx*dx+dz*dz>49)continue;
    feet??=floor(p);
    if(!p.stepping||Math.abs(q.speed)>.8)continue;
    if(feet>=q.h+(q.spec.top??1.65)||feet+1.5<=q.h)continue;
    const turn=(p.heading-q.heading)*rad,u=Math.abs(Math.cos(turn)),v=Math.abs(Math.sin(turn));
    const w=q.spec.width*.5+radius+.06,l=q.spec.length*.5+radius+.06;
    const along=Math.abs(dx*s-dz*c)-l*u-w*v,across=dx*c+dz*s,edge=w*u+l*v;
    if(along>=2.8||Math.abs(across)>=edge)continue;
    const t=Math.max(0,along/2.8),blend=1-t*t*(3-2*t);
    for(const side of [across<0?-1:1,across<0?1:-1]){
      const shift=(side*edge-across)*blend;
      const x=p.x+c*shift,y=p.y+s*shift;
      if(!safeStep(p,x-50000,y-40000)||!walkable(localDaegu({x,y}))||!clearLanding(localDaegu({x,y}),feet))continue;
      p.x=x;p.y=y;return;
    }
  }
  if(feet==null)return;
  separateFromCars(p,feet,(x,y)=>{
    if(!safeStep(p,x-50000,y-40000)||!walkable(localDaegu({x,y})))return false;
    p.x=x;p.y=y;return true;
  });
}

export function walkingBody({x,z},h){
  return {x,z,h,pedestrian:true,heading:0,speed:0,spec:personSize};
}
export function addWalkers(walkers,state,occupied,floor,bumps){
  // Keep real people on the original braking path, even when the
  // render roster contains interpolated copies of their poses.
  const players=new Set([state.me.id,...(state.peers??[]).map(p=>p.id)]);
  for(const p of walkers){
    if(p.evading||p.daeguRide||p.bus||p.seat!=null||(p.x-state.me.x)**2+(p.y-state.me.y)**2>65**2)continue;
    const feet=worldJumpFeet(p,state.clock)??floor(p);
    if(!Number.isFinite(feet))continue;
    const body=walkingBody(localDaegu(p),feet);
    if(bumps&&p.id!=null&&!players.has(p.id)){
      body.onBump=(car,spec,v,time)=>bumps.strike(p,car,spec,v,time);
    }
    if(p.crossing&&p.stepping)body.crossing=true;
    occupied.push(body);
    if(p!==state.me&&(p.id==null||p.id!==state.me.id))roadUsers.push(body);
  }
}
