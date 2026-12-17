import {roads,daeguWalkable} from "./daegu-layout.js";
import {venueFloor} from "./daegu-venue.js";
import {maxCarSpeed,carRentals} from "./daegu-car.js";

const rad=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const outdoor=p=>venueFloor(p)<0&&daeguWalkable(p);
const bin=n=>Math.floor(n/40),key=(u,v)=>u*4096+v;
let lanes;
// Build once, only when somebody actually starts driving. The road network
// used to paint the ground also defines the shoulders and drivable bridges.
function streetIndex(){
  const index=new Map();
  for(const r of roads){
    if(r.kind!=="street"&&r.kind!=="alley")continue;
    const radius=r.width*.5+.72;
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1],b=r.points[i],dx=b.x-a.x,dz=b.z-a.z,d2=dx*dx+dz*dz;
      if(d2<.001)continue;
      const link={a,dx,dz,d2,radius};
      for(let u=bin(Math.min(a.x,b.x)-radius);u<=bin(Math.max(a.x,b.x)+radius);u++){
        for(let v=bin(Math.min(a.z,b.z)-radius);v<=bin(Math.max(a.z,b.z)+radius);v++){
          const k=key(u,v);
          if(!index.has(k))index.set(k,[]);
          index.get(k).push(link);
        }
      }
    }
  }
  return index;
}
function onStreet(x,z){
  lanes??=streetIndex();
  const links=lanes.get(key(bin(x),bin(z)));
  if(links)for(const {a,dx,dz,d2,radius} of links){
    const u=x-a.x,v=z-a.z,t=clamp((u*dx+v*dz)/d2,0,1);
    if((u-dx*t)**2+(v-dz*t)**2<=radius*radius)return true;
  }
  return carRentals.some(l=>(x-l.x)**2+(z-l.z)**2<5.3**2);
}
export function carFits({x,z,heading}){
  if(!onStreet(x,z))return false;
  const c=Math.cos(heading*rad),s=Math.sin(heading*rad);
  for(const v of [-1.71,-.83,0,.83,1.71]){
    for(const u of [-.83,0,.83]){
      if(!outdoor({x:x+c*u+s*v,z:z+s*u-c*v}))return false;
    }
  }
  return true;
}
export function carExit({x,z,heading}){
  const c=Math.cos(heading*rad),s=Math.sin(heading*rad);
  for(const [u,v] of [[-1.52,0],[1.52,0],[-1.5,-1],[1.5,-1],[0,-2.46],[0,2.46]]){
    const p={x:x+c*u+s*v,z:z+s*u-c*v};
    if(outdoor(p)&&outdoor({x:(x+p.x)*.5,z:(z+p.z)*.5}))return p;
  }
  return null;
}
const approach=(n,target,amount)=>n+clamp(target-n,-amount,amount);
export function driveCar(car,dt,pedal,turn,brake){
  const v=car.speed;
  const opposite=pedal*v<0;
  const target=brake||opposite?0:clamp(pedal,-1,1)*(pedal<0?5:maxCarSpeed);
  const force=brake?11.8:opposite?8.8:!pedal?2.6:pedal<0?3.4:5.3;
  car.braking=brake||opposite;
  car.speed=approach(v,target,dt*force);
  const limit=.599/(1+.016*v*v);
  car.steer+=(clamp(turn,-1,1)*limit-car.steer)*(1-Math.exp(-dt*9));
  const distance=(v+car.speed)*dt*.5;
  if(!distance)return;
  // Integrate the wheelbase in short arcs, including reverse steering.
  // Sampling at 22 cm also prevents tunnelling on a dropped frame.
  const steps=Math.ceil(Math.abs(distance)/.22),travel=distance/steps;
  const yaw=Math.tan(car.steer)*travel/2.21;
  for(let i=0;i<steps;i++){
    const mid=car.heading*rad+yaw*.5;
    const next={x:car.x+Math.sin(mid)*travel,z:car.z-Math.cos(mid)*travel,
      heading:(car.heading+yaw/rad+360)%360};
    if(!carFits(next)){
      car.speed=0;car.braking=true;car.hit=true;return;
    }
    Object.assign(car,next);car.hit=false;
  }
}
