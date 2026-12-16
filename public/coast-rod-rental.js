import {promenade} from "./pohang-beach-profile.js";

const z=-142;
export const rodKiosk={x:promenade(z),z,halfDepth:1.10,halfWidth:2.10};
export const rodRental={x:rodKiosk.x-2.20,z,heading:90,name:"영일대 낚싯대 대여소"};

export function atRodRental(p){
  const front=rodKiosk.x-rodKiosk.halfDepth;
  return p.x<=front&&p.x>=front-2.35&&Math.abs(p.z-z)<=1.85;
}

export function rodKioskObstacle(p,height){
  return height<4.66&&Math.abs(p.x-rodKiosk.x)<rodKiosk.halfDepth+.16&&
    Math.abs(p.z-z)<rodKiosk.halfWidth+.16;
}

// A diagonal can clip a corner between two walk samples, especially at low FPS.
export function crossesRodKiosk(a,b){
  const {x,z,halfDepth,halfWidth}=rodKiosk;
  const dx=halfDepth+.16,dz=halfWidth+.16;
  if(Math.min(a.z,b.z)>=z+dz||Math.max(a.z,b.z)<=z-dz||
    Math.min(a.x,b.x)>=x+dx||Math.max(a.x,b.x)<=x-dx)return false;
  if(a.x===b.x||a.z===b.z)return true;
  const x1=(x-dx-a.x)/(b.x-a.x),x2=(x+dx-a.x)/(b.x-a.x);
  const z1=(z-dz-a.z)/(b.z-a.z),z2=(z+dz-a.z)/(b.z-a.z);
  return Math.max(Math.min(x1,x2),Math.min(z1,z2))<Math.min(Math.max(x1,x2),Math.max(z1,z2));
}
