// Local vehicle contact manifold. Keep the same objects that were drawn
// last frame, including stationary rentals. Never move a remote player.
export const roadUsers=[];
const rad=Math.PI/180;
function overlap(p,a,q,b){
  const dx=q.x-p.x,dz=q.z-p.z;
  const ac=Math.cos(p.heading*rad),as=Math.sin(p.heading*rad);
  const bc=Math.cos(q.heading*rad),bs=Math.sin(q.heading*rad);
  let depth=Infinity,x=0,z=0;
  for(const [nx,nz] of [[ac,as],[as,-ac],[bc,bs],[bs,-bc]]){
    const ra=Math.abs(ac*nx+as*nz)*a.width+Math.abs(as*nx-ac*nz)*a.length;
    const rb=Math.abs(bc*nx+bs*nz)*b.width+Math.abs(bs*nx-bc*nz)*b.length;
    const d=nx*dx+nz*dz,margin=(ra+rb)*.5-Math.abs(d);
    if(margin<=0)return null;
    if(margin<depth){depth=margin;x=d<0?-nx:nx;z=d<0?-nz:nz;}
  }
  return {x,z,depth};
}

const sedan={width:1.76,length:4.12};
export function contact(car,next,spec,others,time){
  for(const q of others){
    if((q.x-next.x)**2+(q.z-next.z)**2>25||Math.abs(q.h-car.h)>2.25)continue;
    const size=q.spec??sedan,hit=overlap(next,spec,q,size);
    if(!hit)continue;
    // Two network snapshots may already overlap. Always let either car
    // steer or back out when that reduces penetration.
    const prior=overlap(car,spec,q,size);
    if(prior&&hit.depth<prior.depth-1e-6)continue;
    const nx=hit.x,nz=hit.z;
    const normal=nx*Math.sin(next.heading*rad)-nz*Math.cos(next.heading*rad);
    const otherNormal=nx*Math.sin(q.heading*rad)-nz*Math.cos(q.heading*rad);
    const approach=Math.max(0,car.speed*normal-(q.speed||0)*otherNormal);
    const strength=Math.min(1,approach/22);
    const direct=Math.abs(normal)>.58;
    if(approach>1.1&&time-(car.bumpAt??-Infinity)>380){
      car.bumpAt=time;car.force=strength;
      if(q.ambient)q.impactUntil=time+750+strength*750;
    }
    if(direct){
      car.speed=approach>3?-Math.sign(car.speed)*Math.min(3.1,approach*.115):0;
      car.braking=true;
    }else{
      // Slide along the tangent on a sideswipe instead of sticking to it.
      const gap=Math.max(0,hit.depth-(prior?.depth??0))+.012;
      next.x-=nx*gap;next.z-=nz*gap;
      car.speed*=1-Math.min(.38,.012+.58*normal*normal);
    }
    car.hit=false;
    return direct;
  }
  return false;
}
