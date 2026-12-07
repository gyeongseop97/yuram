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
