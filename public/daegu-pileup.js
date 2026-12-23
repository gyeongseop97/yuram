import {overlap} from "./daegu-contact.js";
import {carFits} from "./daegu-car-motion.js";
import {rollDirection,startRoll,rollDuration} from "./daegu-roll.js";

// A lane advances independently until a real bumper impact takes over.
// Resolve the whole set from one pose snapshot, even if the first car
// was drawn last. Only run this pass while traffic is displaced.
function motion(v,time){
  const p=v.car;
  if(p.kickX!=null){
    v.drift={x:v.drift?.x??0,z:v.drift?.z??0,vx:p.kickX,vz:p.kickZ};
    delete p.kickX;delete p.kickZ;
  }
  const d=v.drift;
  if(!d)return {v,p,vx:0,vz:0};
  const recovery=!v.rolling&&time>p.impactUntil;
  // A sideways shunt can strand a car a lane away with no forward
  // clearance. Allow it to ease back only after the impact has settled.
  const correction=d.rejoin?1.5:Math.max(.58*v.speed,v.wait>.9 ? .85 : 0);
  const rate=recovery?Math.min(.91,correction/Math.max(.1,Math.hypot(d.x,d.z))):0;
  return {v,p,vx:d.vx-d.x*rate,vz:d.vz-d.z*rate,rx:d.x*rate,rz:d.z*rate,recovery};
}

function wake(b,a,nx,nz,closing,kick,time){
  const {p,v}=b;
  if(!v.drift||b.recovery){
    const side=rollDirection(p,a.p,nx,nz,a.vx*nx+a.vz*nz,closing-a.vx*nx-a.vz*nz,kick);
    if(side){startRoll(p,time,side);v.rolling=time-p.rollAt<rollDuration;}
    v.drift??={x:0,z:0,vx:0,vz:0};
    v.speed=p.speed=p.vx=p.vz=0;
    v.braking=p.braking=true;
    b.rx=b.rz=0;b.recovery=false;
  }
  p.impactUntil=Math.max(p.impactUntil??0,time+480+Math.min(850,closing*30),(p.rollAt??-Infinity)+rollDuration);
  if(time<a.p.pressUntil)p.pressUntil=time+120;
}

// Resolve only the normal component. A sideways scrape retains its
// tangential speed. Split the excess by mass so a longer queue offers
// resistance without losing half the remaining impulse per bumper.
function transfer(a,b,nx,nz,free,time){
  if(a.fixed||!a.v.drift)return false;
  const into=a.vx*nx+a.vz*nz;
  if(into<=0)return false;
  const closing=into-b.vx*nx-b.vz*nz;
  const excess=closing-free;
  if(excess<.00001)return false;
  if(b.fixed||a.recovery){
    a.vx-=nx*excess;a.vz-=nz*excess;
    return true;
  }
  const share=a.p.spec.mass/(a.p.spec.mass+b.p.spec.mass);
  const kick=excess*share;
  wake(b,a,nx,nz,closing,kick,time);
  a.vx-=nx*(excess-kick);a.vz-=nz*(excess-kick);
  b.vx+=nx*kick;b.vz+=nz*kick;
  return true;
}

function clear(m,dt,drivers){
  const p=m.p,x=p.x+m.vx*dt,z=p.z+m.vz*dt;
  const probe={x,z,h:p.h,heading:p.heading,model:"sedan",spec:p.spec};
  for(const q of drivers){
    const dist=(q.x-x)**2+(q.z-z)**2;
    if(dist>25||Math.abs(q.h-p.h)>=2.4)continue;
    // Leave room for a rolling roof to swing past an occupied vehicle.
    if((m.v.rolling||!q.spec)&&dist<2.75**2&&dist<(q.x-p.x)**2+(q.z-p.z)**2)return false;
    if(q.spec){
      const hit=overlap(probe,p.spec,q,q.spec);
      if(hit&&hit.x*m.vx+hit.z*m.vz>1e-6)return false;
    }
  }
  return carFits(probe);
}

function step(bodies,drivers,time,dt){
  // Swept constraints cap closing speed to the remaining free gap.
  // Contacts ahead of the impact are included even if initially at rest.
  const contacts=[];
  for(let i=0;i<bodies.length;i++){
    const a=bodies[i],p=a.p;
    a.fixed=false;
    for(let j=i+1;j<bodies.length;j++){
      const b=bodies[j],q=b.p;
      if((p.x-q.x)**2+(p.z-q.z)**2>27||Math.abs(p.h-q.h)>=2.4)continue;
      const hit=overlap(p,p.spec,q,q.spec,.5);
      if(hit)contacts.push({a,b,nx:hit.x,nz:hit.z,free:Math.max(0,.5-hit.depth)/dt});
    }
  }
  // A wall or an occupied rental also constrains the cars behind it.
  // A body can only be pinned once per substep.
  // Long bumper-to-bumper chains take more sweeps to share a kick.
  // Stop when normal speeds agree, including on a blocked chain.
  const passes=8+2*Math.min(contacts.length,bodies.length)**2;
  let pinned;
  do{
    pinned=false;
    for(let pass=0;pass<passes;pass++){
      let change=false;
      for(let i=0;i<contacts.length;i++){
        const {a,b,nx,nz,free}=contacts[pass%2?contacts.length-1-i:i];
        if(transfer(a,b,nx,nz,free,time)||transfer(b,a,-nx,-nz,free,time))change=true;
      }
      if(!change)break;
    }
    for(const b of bodies)if((b.vx||b.vz)&&!clear(b,dt,drivers)){
      b.vx=b.vz=b.rx=b.rz=0;b.fixed=pinned=true;
    }
  }while(pinned);
  for(const b of bodies)if(b.v.drift){
    const {p,v}=b;
    const decay=v.rolling?Math.max(0,1-dt*(.45+7.5/Math.max(.01,Math.hypot(b.vx,b.vz)))):
      Math.exp(-dt*(time<p.pressUntil ? .14 : 3.3));
    const delta=v.rolling?dt*(1+decay)*.5:dt;
    p.x+=b.vx*delta;p.z+=b.vz*delta;
    const d=v.drift;
    d.vx=(b.vx+b.rx)*decay;d.vz=(b.vz+b.rz)*decay;
    b.vx=d.vx-b.rx;b.vz=d.vz-b.rz;
  }
}

export function slideQueue(active,drivers,time,seconds){
  const bodies=active.map(v=>motion(v,time));
  let speed=0;
  for(const b of bodies)speed=Math.max(speed,Math.hypot(b.vx,b.vz));
  const steps=Math.max(1,Math.ceil(speed*seconds/.2));
  if(seconds>0)for(let i=0;i<steps;i++)step(bodies,drivers,time,seconds/steps);
  for(const b of bodies)if(b.v.drift){
    b.p.vx+=b.vx;b.p.vz+=b.vz;
  }
}
